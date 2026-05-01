// mobile/services/api.js
import axios from 'axios';
import { API_BASE } from '../config';

const client = axios.create({ baseURL: API_BASE, timeout: 60000 });

function authHeader(token) {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// ── Auth ──────────────────────────────────────────────────────────────────────
export const checkUsername = (username) =>
  client.post('/auth/check-username', { username }).then(r => r.data);

export const signup = (data) =>
  client.post('/auth/signup', data).then(r => r.data);

export const login = (username, password) =>
  client.post('/auth/login', { username, password }).then(r => r.data);

export const verifyIdentity = (username, dateOfBirth, city) =>
  client.post('/auth/verify-identity', { username, dateOfBirth, city }).then(r => r.data);

export const resetPassword = (resetToken, newPassword) =>
  client.post('/auth/reset-password', { resetToken, newPassword }).then(r => r.data);

// ── Profile ───────────────────────────────────────────────────────────────────
export const getProfile = (token) =>
  client.get('/profile', { headers: authHeader(token) }).then(r => r.data);

export const updateCity = (city, token) =>
  client.put('/profile', { city }, { headers: authHeader(token) }).then(r => r.data);

export const changePassword = (currentPassword, newPassword, token) =>
  client.put('/profile/password', { currentPassword, newPassword }, { headers: authHeader(token) }).then(r => r.data);

export const getHistory = (token) =>
  client.get('/profile/history', { headers: authHeader(token) }).then(r => r.data);

export const clearHistory = (token) =>
  client.delete('/profile/history', { headers: authHeader(token) }).then(r => r.data);

// ── OCR (image) + PDF extraction ─────────────────────────────────────────────
export async function extractBloodReport(fileUri, token) {
  const formData = new FormData();
  const filename = fileUri.split('/').pop() || 'report.jpg';
  const ext      = filename.split('.').pop()?.toLowerCase() || 'jpg';
  const isPdf    = ext === 'pdf';
  const mimeType = isPdf ? 'application/pdf'
                 : ext === 'png' ? 'image/png'
                 : 'image/jpeg';

  formData.append('file', { uri: fileUri, name: filename, type: mimeType });

  const response = await client.post('/extract_universal', formData, {
    headers: { 'Content-Type': 'multipart/form-data', ...authHeader(token) },
    timeout: 120000,   // PDFs can be slower
  });
  if (!response.data.success) throw new Error(response.data.message || 'Extraction failed');
  return response.data;
}

export async function mlPredict(disease, features, token) {
  const response = await client.post('/mlpredict', { disease, features }, {
    headers: authHeader(token),
  });
  if (!response.data.success) throw new Error(response.data.message || 'ML prediction failed');
  return response.data;
}

// diseases: string[] (may be empty = general analysis)
export async function getRecommendations(bloodValues, diseases, token) {
  const diseaseList = Array.isArray(diseases) ? diseases : (diseases ? [diseases] : []);
  const response = await client.post('/recommend', { bloodValues, diseases: diseaseList }, {
    headers: authHeader(token),
    timeout: 90000,
  });
  if (!response.data.success) throw new Error(response.data.message || 'Recommendation failed');
  return response.data.recommendation;
}
