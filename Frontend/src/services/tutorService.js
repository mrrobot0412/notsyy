import axios from '../utils/axios';

export const startTutorSession = async (weakTopics, availableMinutes) => {
  try {
    const response = await axios.post('/tutor/session/start', {
      weakTopics,
      availableMinutes
    });
    return response.data;
  } catch (error) {
    console.error('Start session error:', {
      status: error.response?.status,
      message: error.response?.data?.msg || error.message,
      endpoint: '/tutor/session/start'
    });
    throw error;
  }
};

export const getTutorSession = async (sessionId) => {
  try {
    const response = await axios.get(`/tutor/session/${sessionId}`);
    return response.data;
  } catch (error) {
    console.error('Get session error:', {
      status: error.response?.status,
      message: error.response?.data?.msg || error.message,
      endpoint: `/tutor/session/${sessionId}`
    });
    throw error;
  }
};

export const pauseTutorSession = async (sessionId) => {
  try {
    const response = await axios.put(`/tutor/session/${sessionId}/pause`);
    return response.data;
  } catch (error) {
    console.error('Pause session error:', error);
    throw error;
  }
};

export const resumeTutorSession = async (sessionId) => {
  try {
    const response = await axios.put(`/tutor/session/${sessionId}/resume`);
    return response.data;
  } catch (error) {
    console.error('Resume session error:', error);
    throw error;
  }
};

export const skipTutorTopic = async (sessionId) => {
  try {
    const response = await axios.put(`/tutor/session/${sessionId}/skip-topic`);
    return response.data;
  } catch (error) {
    console.error('Skip topic error:', error);
    throw error;
  }
};

export const sendTutorMessage = async (sessionId, message) => {
  try {
    const response = await axios.post(`/tutor/session/${sessionId}/message`, {
      message
    });
    return response.data;
  } catch (error) {
    console.error('Send message error:', error);
    throw error;
  }
};

export const getTeachingContent = async (sessionId, message) => {
  try {
    const response = await axios.post(`/tutor/session/${sessionId}/teach`, {
      message
    });
    return response.data;
  } catch (error) {
    console.error('Get teaching content error:', error);
    throw error;
  }
};

export const generateQuiz = async (sessionId) => {
  try {
    const response = await axios.post(`/tutor/session/${sessionId}/quiz`);
    return response.data;
  } catch (error) {
    console.error('Generate quiz error:', error);
    throw error;
  }
};

export const evaluateTutorQuiz = async (sessionId, responses) => {
  try {
    const response = await axios.post(`/tutor/session/${sessionId}/evaluate`, {
      responses
    });
    return response.data;
  } catch (error) {
    console.error('Evaluate quiz error:', error);
    throw error;
  }
};

export const getUserTutorSessions = async () => {
  try {
    const response = await axios.get('/tutor/sessions');
    return response.data;
  } catch (error) {
    console.error('Get user sessions error:', error);
    throw error;
  }
};