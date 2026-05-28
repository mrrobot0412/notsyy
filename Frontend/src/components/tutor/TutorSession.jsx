import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  getTutorSession,
  pauseTutorSession,
  resumeTutorSession,
  skipTutorTopic,
  sendTutorMessage,
  getTeachingContent,
  generateQuiz,
  evaluateTutorQuiz,
} from "../../services/tutorService";
import ReactMarkdown from "react-markdown";
import { ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon, AcademicCapIcon, PlayIcon, PauseIcon, ForwardIcon } from "@heroicons/react/24/outline";
import { assets } from "../../assets/assets";
import { motion, AnimatePresence } from "framer-motion";

const PHASE_LABELS = {
  setup: "Setting up",
  planning: "Planning",
  teaching: "Teaching",
  quiz: "Quiz Time",
  evaluating: "Evaluating",
  paused: "Paused",
  completed: "Completed",
};

const TutorSession = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState("");
  const [chatHistory, setChatHistory] = useState([]);
  const [quiz, setQuiz] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState([]);
  const [evaluation, setEvaluation] = useState(null);
  const [showQuiz, setShowQuiz] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [hasTaught, setHasTaught] = useState(false);

  const loadSession = async () => {
    try {
      setLoading(true);
      const response = await getTutorSession(sessionId);
      setSession(response.session);
      setChatHistory(response.session.chatHistory || []);

      // Check if already taught something
      const taughtMessages = response.session.chatHistory?.filter(m => m.phase === "teach" && m.role === "assistant") || [];
      if (taughtMessages.length > 0) {
        setHasTaught(true);
      }

      if (response.session.currentQuiz?.questions?.length > 0) {
        setQuiz(response.session.currentQuiz);
        setShowQuiz(true);
      }
    } catch (error) {
      console.error("Failed to load session:", error);
      toast.error("Failed to load session");
      navigate("/dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (sessionId) {
      loadSession();
    }
  }, [sessionId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, showQuiz]);

  const handleTeach = async (userMessage = null) => {
    try {
      setProcessing(true);
      const topicName = session?.plan?.[session?.currentTopicIndex]?.topicName || "the topic";
      const msg = userMessage || `Teach me about ${topicName}`;

      // Optimistically add user message
      setChatHistory((prev) => [
        ...prev,
        { role: "user", content: msg, phase: "teach" },
      ]);

      const response = await getTeachingContent(sessionId, userMessage);

      // Add assistant response
      setChatHistory((prev) => [
        ...prev,
        { role: "assistant", content: response.message, phase: "teach" },
      ]);

      setHasTaught(true);

      // Refresh session
      const sessionResponse = await getTutorSession(sessionId);
      setSession(sessionResponse.session);
    } catch (error) {
      console.error("Teach error:", error);
      toast.error("Failed to get teaching content");
    } finally {
      setProcessing(false);
    }
  };

  const handleStartQuiz = async () => {
    try {
      setProcessing(true);
      const response = await generateQuiz(sessionId);
      setQuiz(response.quiz);
      setCurrentQuestion(0);
      setQuizAnswers([]);
      setShowQuiz(true);
    } catch (error) {
      console.error("Quiz error:", error);
      toast.error("Failed to generate quiz");
    } finally {
      setProcessing(false);
    }
  };

  const handleSubmitAnswer = (answer) => {
    const newAnswers = [
      ...quizAnswers,
      { questionIndex: currentQuestion, answer },
    ];
    setQuizAnswers(newAnswers);

    if (currentQuestion < quiz.questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
    } else {
      handleEvaluateQuiz(newAnswers);
    }
  };

  const handleEvaluateQuiz = async (answers) => {
    try {
      setProcessing(true);
      const response = await evaluateTutorQuiz(
        sessionId,
        answers.map((a, i) => ({
          ...a,
          question: quiz.questions[a.questionIndex]?.question,
        }))
      );

      setEvaluation(response.evaluation);
      setSession((prev) => ({
        ...prev,
        currentPhase: response.nextPhase,
        currentTopicIndex: response.nextTopicIndex,
      }));

      if (response.evaluation.action === "end_session") {
        toast.success("Session completed!");
      }
    } catch (error) {
      console.error("Evaluate error:", error);
      toast.error("Failed to evaluate quiz");
    } finally {
      setProcessing(false);
    }
  };

  const handleSendMessage = async () => {
    if (!message.trim()) return;

    try {
      setProcessing(true);
      const response = await sendTutorMessage(sessionId, message.trim());

      setChatHistory((prev) => [
        ...prev,
        { role: "user", content: message.trim(), phase: "free" },
        { role: "assistant", content: response.message, phase: "free" },
      ]);
      setMessage("");
    } catch (error) {
      console.error("Message error:", error);
      toast.error("Failed to send message");
    } finally {
      setProcessing(false);
    }
  };

  const handlePause = async () => {
    try {
      await pauseTutorSession(sessionId);
      setSession((prev) => ({ ...prev, currentPhase: "paused" }));
      toast.success("Session paused");
    } catch (error) {
      toast.error("Failed to pause session");
    }
  };

  const handleResume = async () => {
    try {
      const response = await resumeTutorSession(sessionId);
      setSession((prev) => ({ ...prev, currentPhase: response.session.currentPhase }));
      toast.success("Session resumed");
    } catch (error) {
      toast.error("Failed to resume session");
    }
  };

  const handleSkip = async () => {
    try {
      const response = await skipTutorTopic(sessionId);
      setSession((prev) => ({
        ...prev,
        currentPhase: response.session.currentPhase,
        currentTopicIndex: response.session.currentTopicIndex,
        plan: response.session.plan,
      }));
      setShowQuiz(false);
      setQuiz(null);
      setEvaluation(null);
      setHasTaught(false);
      toast.success("Topic skipped");
    } catch (error) {
      toast.error("Failed to skip topic");
    }
  };

  const currentTopic = session?.plan?.[session?.currentTopicIndex];

  if (loading) {
    return (
      <div className="h-screen w-screen overflow-hidden">
        <div
          className="w-full h-full bg-cover bg-center"
          style={{ backgroundImage: `url(${assets.dashboardbg})` }}
        >
          <div className="flex h-full">
            <div className="w-64 backdrop-blur-sm" />
            <div className="flex-1 p-5">
              <div className="backdrop-blur-sm bg-base-white/95 p-7 h-full rounded-xl shadow-sm flex items-center justify-center">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
                  <p className="text-gray-500">Loading session...</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="h-screen w-screen overflow-hidden">
        <div
          className="w-full h-full bg-cover bg-center"
          style={{ backgroundImage: `url(${assets.dashboardbg})` }}
        >
          <div className="flex h-full">
            <div className="w-64 backdrop-blur-sm" />
            <div className="flex-1 p-5">
              <div className="backdrop-blur-sm bg-base-white/95 p-7 h-full rounded-xl shadow-sm flex items-center justify-center">
                <div className="text-center">
                  <div className="text-6xl mb-4">😕</div>
                  <h3 className="text-xl font-bold text-gray-800 mb-2">Session not found</h3>
                  <button
                    className="px-6 py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary-hover transition-colors"
                    onClick={() => navigate("/tutor/setup")}
                  >
                    Start New Session
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (session.currentPhase === "completed") {
    return (
      <div className="h-screen w-screen overflow-hidden">
        <div
          className="w-full h-full bg-cover bg-center"
          style={{ backgroundImage: `url(${assets.dashboardbg})` }}
        >
          <div className="flex h-full">
            <div className="w-64 backdrop-blur-sm" />
            <div className="flex-1 p-5">
              <div className="backdrop-blur-sm bg-base-white/95 p-7 h-full rounded-xl shadow-sm flex items-center justify-center">
                <div className="text-center max-w-md">
                  <div className="text-8xl mb-6">🎉</div>
                  <h2 className="text-3xl font-bold text-gray-800 mb-3">Session Complete!</h2>
                  <p className="text-gray-500 mb-8">
                    You completed {session.plan.filter((p) => p.status === "completed").length} topics in {session.totalStudyTimeMinutes || 0} minutes
                  </p>
                  <button
                    className="px-8 py-4 bg-gradient-to-r from-primary to-primary/80 text-white rounded-xl font-medium hover:from-primary-hover hover:to-primary/80 transition-all shadow-lg shadow-primary/30"
                    onClick={() => navigate("/dashboard")}
                  >
                    Back to Dashboard
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Glassmorphism UI Layout - matching VideoResourceViewer style
  return (
    <div className="h-screen w-screen overflow-hidden">
      <div
        className="w-full h-full bg-cover bg-center"
        style={{ backgroundImage: `url(${assets.dashboardbg})` }}
      >
        <div className="flex h-full">
          {/* Sidebar - Fixed left navigation */}
          <div className="w-64 backdrop-blur-sm">
            <div className="h-full flex flex-col p-6">
              {/* Header */}
              <div className="flex items-center gap-2 mb-8">
                <img className="w-6 h-6" src={assets.logo} alt="Logo" />
                <h1 className="text-3xl font-bold">Tutor</h1>
              </div>

              {/* Study Plan Navigation */}
              <nav className="flex-1 overflow-y-auto">
                <div className="text-sm font-bold text-gray-400 mb-3 uppercase tracking-wide">
                  Study Plan
                </div>
                {session.plan.map((topic, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      // Could implement topic navigation here
                    }}
                    className={`flex items-center gap-2 w-full p-3 text-left text-sm font-medium rounded-xl transition-all mb-2
                      ${idx === session.currentTopicIndex
                        ? "bg-primary text-white shadow-md"
                        : topic.status === "completed"
                        ? "bg-success/20 text-success hover:bg-success/30"
                        : topic.status === "skipped"
                        ? "bg-gray-100/50 text-gray-400"
                        : "hover:bg-primary/20 text-gray-700"
                      }`}
                  >
                    <span className="text-lg">
                      {topic.status === "completed" ? "✓" : topic.status === "skipped" ? "⊝" : "○"}
                    </span>
                    <span className="flex-1 truncate">{topic.topicName}</span>
                    <span className="text-xs opacity-70">{topic.estimatedMinutes}m</span>
                  </button>
                ))}
              </nav>

              {/* Progress at bottom */}
              <div className="pt-4 border-t border-gray-200/30">
                <div className="flex justify-between text-xs text-gray-500 mb-2">
                  <span>Progress</span>
                  <span>{session.currentTopicIndex + 1} / {session.plan.length}</span>
                </div>
                <div className="h-2 bg-gray-200/50 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-primary to-primary/70 rounded-full transition-all duration-500"
                    style={{ width: `${((session.currentTopicIndex + 1) / session.plan.length) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Main Content Area - Glassmorphism rounded panel */}
          <div className="flex-1 p-5">
            <div className="backdrop-blur-sm bg-base-white/95 p-7 h-full rounded-xl shadow-sm flex flex-col">
              {/* Header with Phase and Controls */}
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => navigate("/tutor/setup")}
                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    <ArrowLeftIcon className="w-5 h-5 text-gray-600" />
                  </button>
                  <div>
                    <h2 className="text-xl font-bold text-gray-800">
                      {currentTopic?.topicName}
                    </h2>
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium
                      ${session.currentPhase === "paused" ? "bg-yellow-100 text-yellow-700" :
                        session.currentPhase === "completed" ? "bg-green-100 text-green-700" :
                        "bg-primary/10 text-primary"
                      }`}
                    >
                      {PHASE_LABELS[session.currentPhase] || session.currentPhase}
                    </span>
                  </div>
                </div>

                {/* Control Buttons */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSkip}
                    disabled={processing}
                    className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-xl text-sm font-medium transition-colors"
                  >
                    <ForwardIcon className="w-4 h-4" />
                    Skip
                  </button>
                  {session.currentPhase === "paused" ? (
                    <button
                      onClick={handleResume}
                      className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl text-sm font-medium hover:bg-primary-hover transition-colors"
                    >
                      <PlayIcon className="w-4 h-4" />
                      Resume
                    </button>
                  ) : (
                    <button
                      onClick={handlePause}
                      className="flex items-center gap-2 px-4 py-2 bg-yellow-100 hover:bg-yellow-200 text-yellow-700 rounded-xl text-sm font-medium transition-colors"
                    >
                      <PauseIcon className="w-4 h-4" />
                      Pause
                    </button>
                  )}
                </div>
              </div>

              {/* Content Area - Chat or Quiz */}
              <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                {/* Quiz Mode */}
                {showQuiz && quiz?.questions?.length > 0 ? (
                  <div className="flex-1 flex items-center justify-center">
                    <div className="max-w-2xl w-full">
                      {evaluation ? (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="text-center py-8"
                        >
                          <div className="text-7xl mb-6">
                            {evaluation.percentage >= 70 ? "🎉" : "📚"}
                          </div>
                          <h3 className="text-3xl font-bold mb-3 text-gray-800">
                            Score: {evaluation.score}/{evaluation.totalPossible} ({Math.round(evaluation.percentage)}%)
                          </h3>
                          <p className="text-gray-600 mb-8 max-w-md mx-auto">{evaluation.feedback}</p>
                          <div className="flex gap-4 justify-center">
                            {evaluation.action === "reteach" && (
                              <>
                                <button
                                  className="px-6 py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary-hover transition-colors shadow-md"
                                  onClick={() => {
                                    setShowQuiz(false);
                                    setEvaluation(null);
                                    setHasTaught(false);
                                  }}
                                >
                                  Re-teach Topic
                                </button>
                                <button
                                  className="px-6 py-3 bg-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-300 transition-colors"
                                  onClick={async () => {
                                    // Skip to next topic
                                    setShowQuiz(false);
                                    setEvaluation(null);
                                    setHasTaught(false);
                                  }}
                                >
                                  Skip Anyway
                                </button>
                              </>
                            )}
                            {(evaluation.action === "next_topic" || evaluation.action === "end_session") && (
                              <button
                                className="px-6 py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary-hover transition-colors shadow-md"
                                onClick={() => {
                                  setShowQuiz(false);
                                  setEvaluation(null);
                                  setHasTaught(false);
                                }}
                              >
                                {evaluation.action === "end_session" ? "Finish Session" : "Continue"}
                              </button>
                            )}
                          </div>
                        </motion.div>
                      ) : (
                        <motion.div
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="bg-gray-50 rounded-2xl p-8 shadow-sm"
                        >
                          <div className="flex justify-between items-center mb-6">
                            <h3 className="font-bold text-xl text-gray-800">
                              Question {currentQuestion + 1} of {quiz.questions.length}
                            </h3>
                            <span className={`px-3 py-1 rounded-full text-xs font-medium
                              ${quiz.questions[currentQuestion]?.color === "red" ? "bg-red-100 text-red-700" :
                                quiz.questions[currentQuestion]?.color === "yellow" ? "bg-yellow-100 text-yellow-700" :
                                "bg-green-100 text-green-700"
                              }`}
                            >
                              {quiz.questions[currentQuestion]?.type}
                            </span>
                          </div>

                          <div className="bg-white p-6 rounded-xl mb-6 shadow-sm">
                            <p className="text-lg text-gray-800">
                              {quiz.questions[currentQuestion]?.question}
                            </p>
                          </div>

                          {quiz.questions[currentQuestion]?.type === "mcq" &&
                            quiz.questions[currentQuestion]?.options && (
                              <div className="space-y-3">
                                {quiz.questions[currentQuestion].options.map((option, idx) => (
                                  <button
                                    key={idx}
                                    className="w-full p-4 text-left bg-white hover:bg-primary/10 hover:text-primary rounded-xl transition-all font-medium shadow-sm border border-gray-100"
                                    onClick={() => handleSubmitAnswer(option)}
                                  >
                                    {option}
                                  </button>
                                ))}
                              </div>
                            )}

                          {(quiz.questions[currentQuestion]?.type === "short_answer" ||
                            quiz.questions[currentQuestion]?.type === "conceptual") && (
                            <div>
                              <textarea
                                className="w-full p-4 rounded-xl bg-white border border-gray-200 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all resize-none"
                                placeholder="Type your answer..."
                                id="quiz-answer"
                                rows={4}
                              />
                              <button
                                className="mt-4 px-6 py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary-hover transition-colors shadow-md"
                                onClick={() => {
                                  const answer = document.getElementById("quiz-answer").value;
                                  if (answer.trim()) {
                                    handleSubmitAnswer(answer);
                                  }
                                }}
                              >
                                Submit Answer
                              </button>
                            </div>
                          )}
                        </motion.div>
                      )}
                    </div>
                  </div>
                ) : (
                  /* Chat Messages */
                  <div className="flex-1 overflow-y-auto">
                    <div className="max-w-3xl mx-auto space-y-6">
                      {chatHistory.length === 0 ? (
                        <div className="text-center py-16">
                          <div className="text-7xl mb-6">📚</div>
                          <h3 className="text-2xl font-bold mb-3 text-gray-800">Let's Learn!</h3>
                          <p className="text-gray-500 mb-8">
                            I'll teach you about <strong className="text-primary">{currentTopic?.topicName}</strong>
                          </p>
                          <button
                            className="px-8 py-4 bg-gradient-to-r from-primary to-primary/80 text-white rounded-xl font-medium hover:from-primary-hover hover:to-primary/90 transition-all shadow-lg shadow-primary/30 hover:shadow-xl hover:scale-105"
                            onClick={() => handleTeach()}
                            disabled={processing}
                          >
                            {processing ? (
                              <span className="loading loading-spinner"></span>
                            ) : (
                              "Start Teaching"
                            )}
                          </button>
                        </div>
                      ) : (
                        <AnimatePresence>
                          {chatHistory.map((msg, idx) => (
                            <motion.div
                              key={idx}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                            >
                              {msg.role === "user" ? (
                                <div className="bg-gradient-to-r from-primary to-primary/80 text-white rounded-2xl px-5 py-3 max-w-[80%] shadow-md">
                                  <p>{msg.content}</p>
                                </div>
                              ) : (
                                <div className="prose max-w-[80%] prose-sm bg-gray-50 rounded-2xl px-5 py-3 shadow-sm">
                                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                                </div>
                              )}
                            </motion.div>
                          ))}
                        </AnimatePresence>
                      )}
                      {processing && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="flex items-center gap-3 text-primary/80 pl-2 bg-primary/5 py-3 px-4 rounded-xl w-fit"
                        >
                          <div className="w-5 h-5 relative">
                            <div className="absolute inset-0 bg-primary/20 rounded-full animate-ping"></div>
                            <div className="absolute inset-0 bg-primary rounded-full animate-pulse"></div>
                          </div>
                          <span className="font-medium">Tutor is thinking...</span>
                        </motion.div>
                      )}
                      <div ref={messagesEndRef} />
                    </div>
                  </div>
                )}
              </div>

              {/* Input Area - Modern iOS-style */}
              <div className="pt-4 border-t border-gray-100">
                <div className="max-w-3xl mx-auto">
                  {/* Take Quiz Button - Show after teaching */}
                  {hasTaught && !showQuiz && (
                    <div className="flex justify-center mb-4">
                      <button
                        className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-secondary to-secondary/80 text-white rounded-xl font-medium hover:from-secondary/90 hover:to-secondary/80 transition-all shadow-lg shadow-secondary/30 hover:shadow-xl hover:scale-105"
                        onClick={handleStartQuiz}
                        disabled={processing}
                      >
                        <AcademicCapIcon className="w-5 h-5" />
                        Take Quiz
                      </button>
                    </div>
                  )}

                  {/* Message Input */}
                  <div className="relative">
                    <div className="absolute inset-0 bg-gray-100/80 backdrop-blur-sm rounded-2xl -z-10" />
                    <input
                      ref={inputRef}
                      type="text"
                      className="w-full px-5 py-4 rounded-2xl bg-transparent border-none focus:ring-0 focus:outline-none placeholder-gray-500 text-gray-800"
                      placeholder="Ask a question or type a message..."
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSendMessage();
                        }
                      }}
                    />
                    <button
                      className="absolute right-2 top-1/2 -translate-y-1/2 px-5 py-2.5 bg-gradient-to-r from-primary to-primary/80 text-white rounded-xl hover:from-primary-hover hover:to-primary/80 transition-all shadow-md hover:shadow-lg disabled:opacity-50"
                      onClick={handleSendMessage}
                      disabled={processing || !message.trim()}
                    >
                      {processing ? "..." : "Send"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TutorSession;