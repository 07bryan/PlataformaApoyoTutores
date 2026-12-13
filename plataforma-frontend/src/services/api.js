import axios from 'axios';

const api = axios.create({
  // Vite exige el prefijo VITE_ y el uso de import.meta.env
  baseURL: import.meta.env.VITE_APP_API_URL || 'https://plataformaapoyotutores.onrender.com'
});

export default api;
api.interceptors.request.use(config => {
  const token = sessionStorage.getItem('adminToken');
  if (token && config.url !== '/api/auth/login') {
    config.headers.Authorization = 'Bearer ' + token;
  }
  return config;
});

api.interceptors.response.use(response => response, error => {
  const token = sessionStorage.getItem('adminToken');
  if (token && error.response?.status === 401 &&
      error.config?.headers?.Authorization === 'Bearer ' + token) {
    sessionStorage.removeItem('adminToken');
    window.dispatchEvent(new Event('sesion-expirada'));
  }
  return Promise.reject(error);
});
