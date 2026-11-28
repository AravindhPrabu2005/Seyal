import AsyncStorage from '@react-native-async-storage/async-storage';

// Production AWS Lambda backend URL
export const API_BASE = 'https://0ghmafww24.execute-api.eu-north-1.amazonaws.com/default/Seyal_Server/api';

const TOKEN_KEY = 'seyal_auth_token';
const USER_KEY = 'seyal_auth_user';

export const getStoredToken = async () => {
  try {
    return await AsyncStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setStoredToken = async (token) => {
  try {
    if (token) {
      await AsyncStorage.setItem(TOKEN_KEY, token);
    } else {
      await AsyncStorage.removeItem(TOKEN_KEY);
    }
  } catch {}
};

export const getStoredUser = async () => {
  try {
    const raw = await AsyncStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const setStoredUser = async (user) => {
  try {
    if (user) {
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
    } else {
      await AsyncStorage.removeItem(USER_KEY);
    }
  } catch {}
};

/**
 * Universal safe data unpacker for Seyal API responses ({ success: true, data: [...] })
 */
export const unpack = (res, fallback = []) => {
  if (res?.data !== undefined) return res.data;
  if (Array.isArray(res)) return res;
  return fallback;
};

export async function request(endpoint, options = {}) {
  const token = await getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const url = `${API_BASE}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || `Request failed with status ${response.status}`);
  }

  return data;
}

export const api = {
  // Auth & Identity
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  getMe: () => request('/auth/me'),
  updateProfile: (body) => request('/auth/profile', { method: 'PUT', body: JSON.stringify(body) }),

  // Dashboard Overview & Personal Analytics
  getAnalytics: () => request('/analytics/overview'),

  // Todos & Smart Lists
  getTodos: () => request('/todos'),
  createTodo: (body) => request('/todos', { method: 'POST', body: JSON.stringify(body) }),
  updateTodo: (id, body) => request(`/todos/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  toggleTodo: (id) => request(`/todos/${id}/toggle`, { method: 'PATCH' }),
  toggleTodoStar: (id) => request(`/todos/${id}/star`, { method: 'PATCH' }),
  toggleTodoMyDay: (id) => request(`/todos/${id}/my-day`, { method: 'PATCH' }),
  deleteTodo: (id) => request(`/todos/${id}`, { method: 'DELETE' }),

  // Team Workspaces, Tasks & Kanban
  getTeams: () => request('/teams'),
  createTeam: (body) => request('/teams', { method: 'POST', body: JSON.stringify(body) }),
  getTeam: (teamId) => request(`/teams/${teamId}`),
  getTeamTasks: (teamId, params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/teams/${teamId}/tasks${query ? '?' + query : ''}`);
  },
  createTeamTask: (teamId, body) => request(`/teams/${teamId}/tasks`, { method: 'POST', body: JSON.stringify(body) }),
  updateTeamTask: (teamId, taskId, body) => request(`/teams/${teamId}/tasks/${taskId}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteTeamTask: (teamId, taskId) => request(`/teams/${teamId}/tasks/${taskId}`, { method: 'DELETE' }),
  getTeamAnalytics: (teamId) => request(`/teams/${teamId}/analytics`),
  getMilestones: (teamId) => request(`/teams/${teamId}/milestones`),

  // Notes & Docs
  getNotes: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/notes${query ? '?' + query : ''}`);
  },
  createNote: (body) => request('/notes', { method: 'POST', body: JSON.stringify(body) }),
  updateNote: (id, body) => request(`/notes/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  togglePinNote: (id) => request(`/notes/${id}/pin`, { method: 'PATCH' }),
  deleteNote: (id) => request(`/notes/${id}`, { method: 'DELETE' }),

  // Habits
  getHabits: () => request('/habits'),
  createHabit: (body) => request('/habits', { method: 'POST', body: JSON.stringify(body) }),
  updateHabit: (id, body) => request(`/habits/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  toggleHabitDate: (id, dateStr) => request(`/habits/${id}/toggle-date`, { method: 'PATCH', body: JSON.stringify({ date: dateStr }) }),
  checkinHabit: (id, dateStr) => request(`/habits/${id}/checkin`, { method: 'POST', body: JSON.stringify({ date: dateStr }) }),
  deleteHabit: (id) => request(`/habits/${id}`, { method: 'DELETE' }),

  // Calendar & Events
  getEvents: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/events${query ? '?' + query : ''}`);
  },
  createEvent: (body) => request('/events', { method: 'POST', body: JSON.stringify(body) }),
  deleteEvent: (id) => request(`/events/${id}`, { method: 'DELETE' }),

  // Reminders & Notifications
  getReminders: () => request('/reminders'),
  createReminder: (body) => request('/reminders', { method: 'POST', body: JSON.stringify(body) }),
  updateReminder: (id, body) => request(`/reminders/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  toggleReminder: (id) => request(`/reminders/${id}/toggle`, { method: 'PATCH' }),
  deleteReminder: (id) => request(`/reminders/${id}`, { method: 'DELETE' }),

  getNotifications: () => request('/notifications'),
  markNotificationAsRead: (id) => request(`/notifications/${id}/read`, { method: 'PUT' }),
  markAllNotificationsAsRead: () => request('/notifications/read-all', { method: 'PUT' }),
  deleteNotification: (id) => request(`/notifications/${id}`, { method: 'DELETE' }),

  // Alarms
  getAlarms: () => request('/alarms'),
  createAlarm: (body) => request('/alarms', { method: 'POST', body: JSON.stringify(body) }),
  toggleAlarm: (id) => request(`/alarms/${id}/toggle`, { method: 'PATCH' }),
  deleteAlarm: (id) => request(`/alarms/${id}`, { method: 'DELETE' }),

  // Focus Deep Work Engine
  getFocusSessions: () => request('/focus'),
  logFocusSession: (body) => request('/focus', { method: 'POST', body: JSON.stringify(body) }),

  // Global Search Snapshot
  getSearchSnapshot: () => request('/search/snapshot'),
};
