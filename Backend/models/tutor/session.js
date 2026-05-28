const mongoose = require('mongoose');

const planItemSchema = new mongoose.Schema({
  topicId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Topic',
    default: null
  },
  topicName: {
    type: String,
    required: true
  },
  parentTopic: {
    type: String,
    default: null
  },
  estimatedMinutes: {
    type: Number,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'in_progress', 'completed', 'skipped'],
    default: 'pending'
  },
  order: {
    type: Number,
    required: true
  },
  learningObjectives: [{
    type: String
  }]
}, { _id: false });

const quizResponseSchema = new mongoose.Schema({
  questionIndex: {
    type: Number,
    required: true
  },
  userAnswer: {
    type: String,
    default: ''
  },
  isCorrect: {
    type: Boolean,
    default: false
  },
  score: {
    type: Number,
    default: 0
  },
  feedback: {
    type: String,
    default: ''
  }
}, { _id: false });

const questionSchema = new mongoose.Schema({
  question: {
    type: String,
    required: true
  },
  answer: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: ['mcq', 'short_answer', 'conceptual'],
    required: true
  },
  options: [{
    type: String
  }],
  color: {
    type: String,
    enum: ['green', 'yellow', 'red'],
    default: 'green'
  }
}, { _id: false });

const chatMessageSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ['user', 'assistant'],
    required: true
  },
  content: {
    type: String,
    required: true
  },
  phase: {
    type: String,
    enum: ['teach', 'quiz', 'free'],
    default: 'free'
  }
}, { _id: false });

const sessionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  weakTopics: [{
    type: String
  }],
  availableMinutes: {
    type: Number,
    required: true
  },
  plan: [planItemSchema],
  currentPhase: {
    type: String,
    enum: ['setup', 'planning', 'teaching', 'quiz', 'evaluating', 'paused', 'completed'],
    default: 'setup'
  },
  currentTopicIndex: {
    type: Number,
    default: 0
  },
  currentQuiz: {
    questions: [questionSchema],
    responses: [quizResponseSchema],
    quizScore: {
      type: Number,
      default: 0
    },
    totalPossible: {
      type: Number,
      default: 0
    }
  },
  chatHistory: [chatMessageSchema],
  conversationMode: {
    type: String,
    enum: ['guided', 'free'],
    default: 'guided'
  },
  totalStudyTimeMinutes: {
    type: Number,
    default: 0
  },
  startedAt: {
    type: Date,
    default: null
  },
  lastUpdatedAt: {
    type: Date,
    default: null
  },
  completedAt: {
    type: Date,
    default: null
  }
}, { timestamps: true, versionKey: false });

module.exports = mongoose.model('TutorSession', sessionSchema);