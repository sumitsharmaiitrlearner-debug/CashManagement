import axios from 'axios';

// All requests go to same-origin paths (/api, /health) which Vite proxies
// locally and Caddy reverse-proxies in every deployed environment. No
// hard-coded hostnames — this keeps the frontend portable with the backend.
export const api = axios.create({
  baseURL: '/',
});

export default api;
