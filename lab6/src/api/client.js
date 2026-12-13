import axios from 'axios';

const api = axios.create({ baseURL: '/api', timeout: 15000 });

api.interceptors.response.use(undefined, error => {
  if (error.response?.status === 401) {
    window.dispatchEvent(new Event('lab6:unauthorized'));
    throw new Error('Войдите в приложение ещё раз.', { cause: error });
  }
  if (error.response?.data?.error) throw new Error(error.response.data.error, { cause: error });
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    throw new Error('Сервер не ответил. Попробуйте ещё раз.', { cause: error });
  }
  if (error.code === 'ERR_NETWORK') {
    throw new Error('Не удалось связаться с сервером. Проверьте подключение.', { cause: error });
  }
  throw error;
});

export default api;
