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
  // Auth
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  getMe: () => request('/auth/me'),
  updateProfile: (body) => request('/auth/profile', { method: 'PUT', body: JSON.stringify(body) }),

  // Todos & Smart Lists
  getTodos: () => request('/todos'),
  createTodo: (body) => request('/todos', { method: 'POST', body: JSON.stringify(body) }),
  updateTodo: (id, body) => request(`/todos/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  toggleTodo: (id) => request(`/todos/${id}/toggle`, { method: 'PATCH' }),
  toggleTodoStar: (id) => request(`/todos/${id}/star`, { method: 'PATCH' }),
  toggleTodoMyDay: (id) => request(`/todos/${id}/my-day`, { method: 'PATCH' }),
  deleteTodo: (id) => request(`/todos/${id}`, { method: 'DELETE' }),

  // Notes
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
  checkinHabit: (id, dateStr) => request(`/habits/${id}/checkin`, { method: 'POST', body: JSON.stringify({ date: dateStr }) }),
  deleteHabit: (id) => request(`/habits/${id}`, { method: 'DELETE' }),

  // Reminders
  getReminders: () => request('/reminders'),
  createReminder: (body) => request('/reminders', { method: 'POST', body: JSON.stringify(body) }),
  toggleReminder: (id) => request(`/reminders/${id}/toggle`, { method: 'PATCH' }),
  deleteReminder: (id) => request(`/reminders/${id}`, { method: 'DELETE' }),

  // Alarms
  getAlarms: () => request('/alarms'),
  createAlarm: (body) => request('/alarms', { method: 'POST', body: JSON.stringify(body) }),
  toggleAlarm: (id) => request(`/alarms/${id}/toggle`, { method: 'PATCH' }),
  deleteAlarm: (id) => request(`/alarms/${id}`, { method: 'DELETE' }),

  // Focus Sessions
  getFocusSessions: () => request('/focus'),
  logFocusSession: (body) => request('/focus', { method: 'POST', body: JSON.stringify(body) }),

  // Teams & Organization
  getTeams: () => request('/teams'),
};
