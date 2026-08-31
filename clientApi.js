import axios from 'axios'
import { API_CONFIG, STORAGE_KEYS } from './config.js'

const http = axios.create({
  baseURL: API_CONFIG.BASE_URL,
  timeout: API_CONFIG.TIMEOUT,
  headers: { 'Content-Type': 'application/json; charset=utf-8' }
})

export const authStore = {
  getToken: () => { try { return localStorage.getItem(STORAGE_KEYS.TOKEN) } catch { return null } },
  setToken: t => { try { localStorage.setItem(STORAGE_KEYS.TOKEN, t) } catch {} },
  clearToken: () => { try { localStorage.removeItem(STORAGE_KEYS.TOKEN) } catch {} },
  getUser: () => {
    try {
      const r = localStorage.getItem(STORAGE_KEYS.USER)
      return r ? JSON.parse(r) : null
    } catch { return null }
  },
  setUser: u => {
    try { localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(u)) } catch {}
  },
  logout: () => { authStore.clearToken(); authStore.setUser(null) }
}

http.interceptors.request.use(cfg => {
  const t = authStore.getToken()
  if (t) cfg.headers.Authorization = 'Bearer ' + t
  return cfg
})

http.interceptors.response.use(r => r, err => {
  if (err.response?.status === 401) authStore.logout()
  return Promise.reject(err)
})

const wrap = r => r.data

export const api = {
  getStats: () => http.get('/stats').then(wrap),
  getHealth: () => http.get('/health').then(wrap),
  getLeaderboard: () => http.get('/leaderboard').then(wrap),
  getDailyQuestion: () => http.get('/daily-question').then(wrap),
  getHotTags: () => http.get('/hot-tags').then(wrap),
  getCategories: () => http.get('/categories').then(wrap),
  getCategory: slug => http.get('/categories/' + slug).then(wrap),
  getQuestions: params => http.get('/questions', { params }).then(wrap),
  getHotQuestions: () => http.get('/questions/hot').then(wrap),
  getQuestion: id => http.get('/questions/' + id).then(wrap),
  getRelated: id => http.get('/questions/' + id + '/related').then(wrap),
  createQuestion: data => http.post('/questions', data).then(wrap),
  upvoteQuestion: id => http.post('/questions/' + id + '/upvote').then(wrap),
  favoriteQuestion: id => http.post('/questions/' + id + '/favorite').then(wrap),
  unfavoriteQuestion: id => http.delete('/questions/' + id + '/favorite').then(wrap),
  reportQuestion: (id, reason) => http.post('/questions/' + id + '/report', { reason }).then(wrap),
  deleteQuestion: id => http.delete('/questions/' + id).then(wrap),
  getAnswers: qid => http.get('/answers/by-question/' + qid).then(wrap),
  createAnswer: data => http.post('/answers', data).then(wrap),
  upvoteAnswer: id => http.post('/answers/' + id + '/upvote').then(wrap),
  reportAnswer: (id, reason) => http.post('/answers/' + id + '/report', { reason }).then(wrap),
  deleteAnswer: id => http.delete('/answers/' + id).then(wrap),
  getComments: answerId => http.get('/comments/by-answer/' + answerId).then(wrap),
  createComment: data => http.post('/comments', data).then(wrap),
  deleteComment: id => http.delete('/comments/' + id).then(wrap),
  quickLogin: name => http.post('/users/quick-login', { username: name }).then(wrap),
  register: (name, pwd) => http.post('/users/register', { username: name, password: pwd }).then(wrap),
  login: (name, pwd) => http.post('/users/login', { username: name, password: pwd }).then(wrap),
  getCurrentUser: () => http.get('/users/me').then(wrap),
  getUser: id => http.get('/users/' + id).then(wrap),
  getNotifications: params => http.get('/notifications', { params }).then(wrap),
  getUnreadCount: () => http.get('/notifications/unread').then(wrap),
  readAllNotifications: () => http.post('/notifications/read-all').then(wrap),
  createNotification: data => http.post('/notifications', data).then(wrap),
  getAdminOverview: () => http.get('/admin/overview').then(wrap),
  getAdminUsers: params => http.get('/admin/users', { params }).then(wrap),
  updateAdminUserRole: (id, data) => http.patch(`/admin/users/${id}/role`, data).then(wrap),
  getAdminReports: params => http.get('/admin/reports', { params }).then(wrap),
  getAdminDeletedContent: params => http.get('/admin/deleted-content', { params }).then(wrap),
  getAdminAuditLog: params => http.get('/admin/audit-log', { params }).then(wrap),
  exportAdminAuditLog: params => http.get('/admin/audit-log/export', {
    params,
    responseType: 'blob',
  }).then(response => ({
    blob: response.data,
    total: Number(response.headers['x-audit-total'] || 0),
    exported: Number(response.headers['x-audit-exported'] || 0),
    truncated: response.headers['x-audit-truncated'] === 'true',
    sha256: response.headers['x-audit-export-sha256'] || '',
    exportEventId: response.headers['x-audit-export-event-id'] || '',
  })),
  resolveAdminReport: (id, data) => http.patch(`/admin/reports/${id}`, data).then(wrap),
  restoreAdminContent: (targetType, id) => http.post(`/admin/deleted-content/${targetType}/${id}/restore`).then(wrap),
  getAdminContent: (targetType, id) => http.get(`/admin/content/${targetType}/${id}`).then(wrap),
  updateAdminContent: (targetType, id, data) => http.patch(`/admin/content/${targetType}/${id}`, data).then(wrap),
}

export default http
