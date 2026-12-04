import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message =
      error.response?.data?.error?.message ||
      error.message ||
      'An unexpected network error occurred.';
    return Promise.reject(new Error(message));
  }
);

export async function fetchHealth() {
  return api.get('/health');
}

export async function fetchDatabaseStatus() {
  return api.get('/database/status');
}

export async function connectDatabase(uri, databaseName) {
  return api.post('/database/connect', { uri, databaseName });
}

export async function disconnectDatabase() {
  return api.post('/database/disconnect');
}

export async function fetchCollections() {
  return api.get('/database/collections');
}

export async function fetchCollectionSchema(collectionName) {
  return api.get(`/database/schema/${encodeURIComponent(collectionName)}`);
}

export async function generateQuery(prompt, collections = null) {
  return api.post(
    '/query/generate',
    {
      prompt,
      ...(Array.isArray(collections) && collections.length > 0 ? { collections } : {}),
    },
    { timeout: 90000 }
  );
}

export async function validateQueryApi(query) {
  return api.post('/query/validate', { query });
}

export async function executeQueryApi(
  query,
  { page = 1, pageSize = 20, prompt = '', explanation = '', skipHistory = false } = {}
) {
  return api.post('/query/execute', {
    query,
    page,
    pageSize,
    prompt,
    explanation,
    skipHistory,
  });
}

export async function fetchQueryHistory(limit = 50) {
  return api.get('/query/history', { params: { limit } });
}

export async function fetchQueryHistoryItem(id) {
  return api.get(`/query/history/${encodeURIComponent(id)}`);
}

export default api;
