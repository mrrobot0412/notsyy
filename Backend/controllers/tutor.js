const axios = require('axios');
const { StatusCodes } = require('http-status-codes');
const { BadRequestError, NotFoundError, CustomAPIError } = require('../errors');
const TutorSession = require('../models/tutor/session');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000';
const PASS_THRESHOLD = 0.5; // 50% threshold to move to next topic

const startSession = async (req, res) => {
  try {
    const { weakTopics, availableMinutes } = req.body;
    const userId = req.user.userId;

    if (!weakTopics || !Array.isArray(weakTopics) || weakTopics.length === 0) {
      throw new BadRequestError('Please provide an array of weak topics');
    }
    if (!availableMinutes || availableMinutes < 5) {
      throw new BadRequestError('Please provide available time (minimum 5 minutes)');
    }

    // If single topic, let the planner divide it into subtopics
    // If multiple topics, each becomes a main topic
    const plannerResponse = await axios.post(`${AI_SERVICE_URL}/planner/`, {
      weak_topics: weakTopics,
      available_minutes: availableMinutes
    }, { timeout: 60000 });

    const rawPlan = plannerResponse.data.plan || [];

    // Transform plan items - handle both subtopic format and main topic format
    const plan = rawPlan.map((item, index) => ({
      topicName: item.topic,
      parentTopic: item.parent_topic || (weakTopics.length === 1 ? weakTopics[0] : null),
      estimatedMinutes: item.estimated_minutes,
      order: index + 1,
      status: index === 0 ? 'in_progress' : 'pending',
      learningObjectives: item.learning_objectives || []
    }));

    // Set initial status
    if (plan.length > 0) {
      plan[0].status = 'in_progress';
    }

    const session = await TutorSession.create({
      userId,
      weakTopics,
      availableMinutes,
      plan,
      currentPhase: 'teaching',
      currentTopicIndex: 0,
      chatHistory: []
    });

    session.startedAt = new Date();
    session.lastUpdatedAt = new Date();
    await session.save();

    return res.status(StatusCodes.CREATED).json({
      message: 'Session created successfully',
      session: {
        id: session._id,
        weakTopics: session.weakTopics,
        availableMinutes: session.availableMinutes,
        plan: session.plan,
        currentPhase: session.currentPhase,
        currentTopicIndex: session.currentTopicIndex
      }
    });
  } catch (error) {
    console.error('Start Session Error:', error);
    const upstreamError = error.response?.data?.error || error.message;
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      message: 'Failed to start session',
      error: upstreamError
    });
  }
};

const getSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.userId;

    const session = await TutorSession.findOne({
      _id: sessionId,
      userId
    });

    if (!session) {
      throw new NotFoundError('Session not found');
    }

    return res.status(StatusCodes.OK).json({
      message: 'Session retrieved successfully',
      session: {
        id: session._id,
        weakTopics: session.weakTopics,
        availableMinutes: session.availableMinutes,
        plan: session.plan,
        currentPhase: session.currentPhase,
        currentTopicIndex: session.currentTopicIndex,
        currentQuiz: session.currentQuiz,
        chatHistory: session.chatHistory,
        conversationMode: session.conversationMode,
        totalStudyTimeMinutes: session.totalStudyTimeMinutes,
        startedAt: session.startedAt,
        lastUpdatedAt: session.lastUpdatedAt,
        completedAt: session.completedAt,
        createdAt: session.createdAt
      }
    });
  } catch (error) {
    if (error instanceof CustomAPIError) {
      return res.status(error.statusCode).json({ msg: error.message });
    }
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      message: 'Failed to get session',
      error: error.message
    });
  }
};

const pauseSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.userId;

    const session = await TutorSession.findOne({
      _id: sessionId,
      userId
    });

    if (!session) {
      throw new NotFoundError('Session not found');
    }

    if (session.currentPhase === 'completed') {
      throw new BadRequestError('Cannot pause a completed session');
    }

    session.currentPhase = 'paused';
    session.lastUpdatedAt = new Date();
    await session.save();

    return res.status(StatusCodes.OK).json({
      message: 'Session paused',
      session: {
        id: session._id,
        currentPhase: session.currentPhase
      }
    });
  } catch (error) {
    if (error instanceof CustomAPIError) {
      return res.status(error.statusCode).json({ msg: error.message });
    }
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      message: 'Failed to pause session',
      error: error.message
    });
  }
};

const resumeSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.userId;

    const session = await TutorSession.findOne({
      _id: sessionId,
      userId
    });

    if (!session) {
      throw new NotFoundError('Session not found');
    }

    if (session.currentPhase !== 'paused') {
      throw new BadRequestError('Session is not paused');
    }

    const previousPhase = session.chatHistory.length > 0 ? 'teaching' : 'teaching';
    session.currentPhase = previousPhase;
    session.lastUpdatedAt = new Date();
    await session.save();

    return res.status(StatusCodes.OK).json({
      message: 'Session resumed',
      session: {
        id: session._id,
        currentPhase: session.currentPhase
      }
    });
  } catch (error) {
    if (error instanceof CustomAPIError) {
      return res.status(error.statusCode).json({ msg: error.message });
    }
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      message: 'Failed to resume session',
      error: error.message
    });
  }
};

const skipTopic = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.userId;

    const session = await TutorSession.findOne({
      _id: sessionId,
      userId
    });

    if (!session) {
      throw new NotFoundError('Session not found');
    }

    session.plan[session.currentTopicIndex].status = 'skipped';

    const nextIndex = session.currentTopicIndex + 1;
    if (nextIndex >= session.plan.length) {
      session.currentPhase = 'completed';
      session.completedAt = new Date();
    } else {
      session.currentTopicIndex = nextIndex;
      session.currentPhase = 'teaching';
      session.plan[nextIndex].status = 'in_progress';
    }

    session.lastUpdatedAt = new Date();
    await session.save();

    return res.status(StatusCodes.OK).json({
      message: 'Topic skipped',
      session: {
        id: session._id,
        currentPhase: session.currentPhase,
        currentTopicIndex: session.currentTopicIndex,
        plan: session.plan
      }
    });
  } catch (error) {
    if (error instanceof CustomAPIError) {
      return res.status(error.statusCode).json({ msg: error.message });
    }
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      message: 'Failed to skip topic',
      error: error.message
    });
  }
};

const getTeachingContent = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { message } = req.body;
    const userId = req.user.userId;

    const session = await TutorSession.findOne({
      _id: sessionId,
      userId
    });

    if (!session) {
      throw new NotFoundError('Session not found');
    }

    if (session.currentPhase === 'completed' || session.currentPhase === 'paused') {
      throw new BadRequestError('Session is not active');
    }

    const currentTopic = session.plan[session.currentTopicIndex];
    if (!currentTopic) {
      throw new BadRequestError('No topic available');
    }

    const messages = session.chatHistory
      .filter(m => m.phase === 'teach' || m.phase === 'free')
      .map(m => ({ role: m.role, content: m.content }));

    const apiResponse = await axios.post(`${AI_SERVICE_URL}/respond/`, {
      user_query: message || `Teach me about ${currentTopic.topicName}`,
      messages: messages,
      summary: [],
      topicId: currentTopic.topicId?.toString() || null,
      resourceId: null,
      userId: userId,
      modeId: "5"
    }, { timeout: 60000 });

    const assistantResponse = apiResponse.data?.message;
    if (!assistantResponse?.trim()) {
      throw new Error('Invalid response from AI service');
    }

    session.chatHistory.push({
      role: 'user',
      content: message || `Teach me about ${currentTopic.topicName}`,
      phase: 'teach'
    });
    session.chatHistory.push({
      role: 'assistant',
      content: assistantResponse,
      phase: 'teach'
    });

    session.lastUpdatedAt = new Date();
    await session.save();

    return res.status(StatusCodes.OK).json({
      message: assistantResponse,
      currentTopic: currentTopic,
      sources: apiResponse.data?.metadata?.sources || []
    });
  } catch (error) {
    console.error('Teach Error:', error);
    const upstreamError = error.response?.data?.error || error.message;
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      message: 'Failed to get teaching content',
      error: upstreamError
    });
  }
};

const generateQuiz = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.userId;

    const session = await TutorSession.findOne({
      _id: sessionId,
      userId
    });

    if (!session) {
      throw new NotFoundError('Session not found');
    }

    const currentTopic = session.plan[session.currentTopicIndex];
    if (!currentTopic) {
      throw new BadRequestError('No topic available');
    }

    session.currentPhase = 'quiz';
    session.currentQuiz = {
      questions: [],
      responses: [],
      quizScore: 0,
      totalPossible: 0
    };
    session.lastUpdatedAt = new Date();
    await session.save();

    const messages = session.chatHistory
      .filter(m => m.phase === 'teach')
      .map(m => ({ role: m.role, content: m.content }));

    // Use the topic name (could be a subtopic like "Arrays - Fundamentals")
    const topicToQuiz = currentTopic.topicName;

    // Use /quiz-gen/ for study session flow (no topicId needed)
    const quizResponse = await axios.post(`${AI_SERVICE_URL}/quiz-gen/`, {
      topic: topicToQuiz
    }, { timeout: 60000 });

    // /quiz-gen/ returns { topic, questions, total_questions, difficulty_breakdown }
    const questions = quizResponse.data.questions || [];

    session.currentQuiz = {
      questions: questions,
      responses: [],
      quizScore: 0,
      totalPossible: questions.length
    };
    session.lastUpdatedAt = new Date();
    await session.save();

    return res.status(StatusCodes.OK).json({
      message: 'Quiz generated',
      quiz: {
        questions: session.currentQuiz.questions,
        totalQuestions: questions.length
      },
      currentTopic: currentTopic,
      parentTopic: currentTopic.parentTopic
    });
  } catch (error) {
    console.error('Quiz Generation Error:', error);
    const upstreamError = error.response?.data?.error || error.message;
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      message: 'Failed to generate quiz',
      error: upstreamError
    });
  }
};

const sendMessage = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { message } = req.body;
    const userId = req.user.userId;

    if (!message) {
      throw new BadRequestError('Please provide a message');
    }

    const session = await TutorSession.findOne({
      _id: sessionId,
      userId
    });

    if (!session) {
      throw new NotFoundError('Session not found');
    }

    if (session.currentPhase === 'completed' || session.currentPhase === 'paused') {
      throw new BadRequestError('Session is not active');
    }

    const messages = session.chatHistory.map(m => ({ role: m.role, content: m.content }));

    const apiResponse = await axios.post(`${AI_SERVICE_URL}/respond/`, {
      user_query: message,
      messages: messages,
      summary: [],
      topicId: null,
      resourceId: null,
      userId: userId,
      modeId: "5"
    }, { timeout: 60000 });

    const assistantResponse = apiResponse.data?.message;
    if (!assistantResponse?.trim()) {
      throw new Error('Invalid response from AI service');
    }

    session.conversationMode = 'free';
    session.chatHistory.push({ role: 'user', content: message, phase: 'free' });
    session.chatHistory.push({ role: 'assistant', content: assistantResponse, phase: 'free' });
    session.lastUpdatedAt = new Date();
    await session.save();

    return res.status(StatusCodes.OK).json({
      message: assistantResponse,
      conversationMode: session.conversationMode
    });
  } catch (error) {
    console.error('Send Message Error:', error);
    const upstreamError = error.response?.data?.error || error.message;
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      message: 'Failed to send message',
      error: upstreamError
    });
  }
};

const evaluateQuiz = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { responses } = req.body;
    const userId = req.user.userId;

    let session = await TutorSession.findOne({
      _id: sessionId,
      userId
    });

    if (!session) {
      throw new NotFoundError('Session not found');
    }

    if (!session.currentQuiz || !session.currentQuiz.questions || session.currentQuiz.questions.length === 0) {
      throw new BadRequestError('No quiz available to evaluate');
    }

    const currentTopic = session.plan[session.currentTopicIndex];
    const evaluatorResponse = await axios.post(`${AI_SERVICE_URL}/evaluator/`, {
      responses: responses,
      questions: session.currentQuiz.questions,
      current_topic: currentTopic?.topicName
    }, { timeout: 60000 });

    const evalResult = evaluatorResponse.data;
    const score = evalResult.score || 0;
    const totalPossible = evalResult.total_possible || session.currentQuiz.questions.length;
    const percentage = totalPossible > 0 ? score / totalPossible : 0;
    const action = evalResult.action || 'next_topic';

    const quizResponses = responses.map((r, i) => ({
      questionIndex: i,
      userAnswer: r.answer,
      isCorrect: r.isCorrect || false,
      score: r.score || 0,
      feedback: evalResult.areas_to_review?.[i] || ''
    }));

    let nextAction;
    let nextTopic = null;
    let newTopicIndex = session.currentTopicIndex;
    let newPhase = 'evaluating';
    let newStatus = session.plan[session.currentTopicIndex]?.status || 'pending';
    let completedAt = session.completedAt;

    // Check if should reteach (low score)
    if (action === 'reteach' || percentage < PASS_THRESHOLD) {
      nextAction = 'reteach';
      newStatus = 'pending';
    }
    // Check if session is complete
    else if (action === 'end_session' || session.currentTopicIndex >= session.plan.length - 1) {
      newStatus = 'completed';
      newPhase = 'completed';
      completedAt = new Date();
      nextAction = 'end_session';
    }
    // Move to next subtopic
    else {
      newStatus = 'completed';
      newTopicIndex = session.currentTopicIndex + 1;
      newPhase = 'teaching';
      nextAction = 'next_topic';
    }

    // Use findOneAndUpdate to avoid version conflicts
    const updateResult = await TutorSession.findOneAndUpdate(
      { _id: sessionId, userId },
      {
        $set: {
          'currentQuiz.responses': quizResponses,
          'currentQuiz.quizScore': score,
          'currentQuiz.totalPossible': totalPossible,
          currentPhase: newPhase,
          conversationMode: 'guided',
          lastUpdatedAt: new Date(),
          completedAt: completedAt,
          [`plan.${session.currentTopicIndex}.status`]: newStatus,
          currentTopicIndex: newTopicIndex,
          [`plan.${newTopicIndex}.status`]: nextAction === 'next_topic' ? 'in_progress' : session.plan[newTopicIndex]?.status
        }
      },
      { new: true }
    );

    if (!updateResult) {
      throw new NotFoundError('Session not found during update');
    }

    if (nextAction === 'next_topic') {
      nextTopic = updateResult.plan[newTopicIndex];
    }

    return res.status(StatusCodes.OK).json({
      message: 'Quiz evaluated',
      evaluation: {
        score: score,
        totalPossible: totalPossible,
        percentage: percentage * 100,
        action: nextAction,
        feedback: evalResult.feedback,
        areasToReview: evalResult.areas_to_review || []
      },
      currentTopic: currentTopic,
      nextTopic: nextTopic,
      nextPhase: updateResult.currentPhase,
      nextTopicIndex: updateResult.currentTopicIndex,
      topicsRemaining: updateResult.plan.length - updateResult.currentTopicIndex - 1,
      parentTopic: currentTopic?.parentTopic
    });
  } catch (error) {
    console.error('Evaluate Quiz Error:', error);
    const upstreamError = error.response?.data?.error || error.message;
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      message: 'Failed to evaluate quiz',
      error: upstreamError
    });
  }
};

const getUserSessions = async (req, res) => {
  try {
    const userId = req.user.userId;

    const sessions = await TutorSession.find({ userId })
      .sort({ createdAt: -1 })
      .select('weakTopics availableMinutes currentPhase currentTopicIndex plan startedAt completedAt createdAt');

    return res.status(StatusCodes.OK).json({
      message: 'Sessions retrieved successfully',
      sessions: sessions.map(s => ({
        id: s._id,
        weakTopics: s.weakTopics,
        availableMinutes: s.availableMinutes,
        currentPhase: s.currentPhase,
        currentTopicIndex: s.currentTopicIndex,
        plan: s.plan,
        topicsCompleted: s.plan.filter(p => p.status === 'completed').length,
        totalTopics: s.plan.length,
        startedAt: s.startedAt,
        completedAt: s.completedAt,
        createdAt: s.createdAt
      }))
    });
  } catch (error) {
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      message: 'Failed to get sessions',
      error: error.message
    });
  }
};

module.exports = {
  startSession,
  getSession,
  pauseSession,
  resumeSession,
  skipTopic,
  sendMessage,
  getTeachingContent,
  generateQuiz,
  evaluateQuiz,
  getUserSessions
};