const express = require("express");
const router = express.Router();
const tutorController = require('../controllers/tutor');
const authenticateUser = require('../middlewares/authenticate');

router.post('/session/start', authenticateUser, tutorController.startSession);
router.get('/session/:sessionId', authenticateUser, tutorController.getSession);
router.put('/session/:sessionId/pause', authenticateUser, tutorController.pauseSession);
router.put('/session/:sessionId/resume', authenticateUser, tutorController.resumeSession);
router.put('/session/:sessionId/skip-topic', authenticateUser, tutorController.skipTopic);
router.post('/session/:sessionId/message', authenticateUser, tutorController.sendMessage);
router.post('/session/:sessionId/teach', authenticateUser, tutorController.getTeachingContent);
router.post('/session/:sessionId/quiz', authenticateUser, tutorController.generateQuiz);
router.post('/session/:sessionId/evaluate', authenticateUser, tutorController.evaluateQuiz);
router.get('/sessions', authenticateUser, tutorController.getUserSessions);

module.exports = router;