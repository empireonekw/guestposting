import axios from 'axios';

const api = axios.create({
  // Use a relative path so it automatically uses guestposting.live/api
  baseURL: '/api', 
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const userInfo = localStorage.getItem('userInfo');
  if (userInfo) {
    const { token } = JSON.parse(userInfo);
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// A suspended account is signed out as soon as any request is refused.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const data = error.response?.data;
    if ((error.response?.status === 403 && data?.suspended) || (error.response?.status === 401 && data?.sessionEnded)) {
      localStorage.removeItem('userInfo');
      window.location.href = '/login';
    }
    // Module 11: a team member who must set up two-step login first.
    if (error.response?.status === 403 && data?.needsTwoFactor && !window.location.pathname.startsWith('/profile/security')) {
      window.location.href = '/profile/security?required=1';
    }
    return Promise.reject(error);
  }
);

export default api;