import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, getAuthToken, setAuthToken } from '../api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const cached = localStorage.getItem('seyal_user_cache');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(getAuthToken());
  const [loading, setLoading] = useState(() => {
    const storedToken = getAuthToken();
    try {
      const cached = localStorage.getItem('seyal_user_cache');
      return !(storedToken && cached);
    } catch {
      return true;
    }
  });

  // Check existing token on mount
  useEffect(() => {
    const fetchCurrentUser = async () => {
      const storedToken = getAuthToken();
      if (!storedToken) {
        setUser(null);
        setLoading(false);
        try {
          localStorage.removeItem('seyal_user_cache');
        } catch (e) {}
        return;
      }

      try {
        const res = await api.getMe();
        if (res.success && res.user) {
          setUser(res.user);
          try {
            localStorage.setItem('seyal_user_cache', JSON.stringify(res.user));
          } catch (e) {}
        } else {
          setAuthToken(null);
          setToken(null);
          setUser(null);
          try {
            localStorage.removeItem('seyal_user_cache');
          } catch (e) {}
        }
      } catch (err) {
        console.warn('Failed to restore session:', err.message);
        setAuthToken(null);
        setToken(null);
        setUser(null);
        try {
          localStorage.removeItem('seyal_user_cache');
        } catch (e) {}
      } finally {
        setLoading(false);
      }
    };

    fetchCurrentUser();
  }, []);

  const login = async (email, password) => {
    const res = await api.login({ email, password });
    if (res.success && res.token) {
      setAuthToken(res.token);
      setToken(res.token);
      setUser(res.user);
      try {
        localStorage.setItem('seyal_user_cache', JSON.stringify(res.user));
      } catch (e) {}
    }
    return res;
  };

  const register = async (name, email, password, plan = 'individual') => {
    const res = await api.register({ name, email, password, plan });
    if (res.success && res.token) {
      setAuthToken(res.token);
      setToken(res.token);
      setUser(res.user);
      try {
        localStorage.setItem('seyal_user_cache', JSON.stringify(res.user));
      } catch (e) {}
    }
    return res;
  };

  const logout = () => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
    try {
      localStorage.removeItem('seyal_user_cache');
      localStorage.removeItem('seyal_teams_cache');
      localStorage.removeItem('seyal_orgs_cache');
      localStorage.removeItem('seyal_active_team_id');
      localStorage.removeItem('seyal_active_org_id');
      localStorage.removeItem('seyal_workspace_type');
    } catch (e) {}
  };

  const updateProfile = async (updates) => {
    const res = await api.updateProfile(updates);
    if (res.success && res.user) {
      setUser(res.user);
      try {
        localStorage.setItem('seyal_user_cache', JSON.stringify(res.user));
      } catch (e) {}
    }
    return res;
  };

  const updatePlan = async (plan, options = {}) => {
    const res = await api.updatePlan(plan, options);
    if (res.success && res.user) {
      setUser(res.user);
      try {
        localStorage.setItem('seyal_user_cache', JSON.stringify(res.user));
      } catch (e) {}
    }
    return res;
  };

  const changePassword = async (currentPassword, newPassword) => {
    return await api.changePassword({ currentPassword, newPassword });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: !!token && !!user,
        login,
        register,
        logout,
        setUser,
        updateProfile,
        updatePlan,
        changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
