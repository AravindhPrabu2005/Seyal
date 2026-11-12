import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, getStoredToken, setStoredToken, getStoredUser, setStoredUser } from '../api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAuth();
  }, []);

  const loadAuth = async () => {
    try {
      const savedToken = await getStoredToken();
      const savedUser = await getStoredUser();
      if (savedToken && savedUser) {
        setToken(savedToken);
        setUser(savedUser);
        // Refresh me in background
        api.getMe().then((res) => {
          if (res?.user) {
            setUser(res.user);
            setStoredUser(res.user);
          }
        }).catch(() => {});
      }
    } catch (e) {
      console.warn('Failed to restore auth', e);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    const res = await api.login({ email, password });
    if (res?.token && res?.user) {
      setToken(res.token);
      setUser(res.user);
      await setStoredToken(res.token);
      await setStoredUser(res.user);
    }
    return res;
  };

  const register = async (name, email, password) => {
    const res = await api.register({ name, email, password });
    if (res?.token && res?.user) {
      setToken(res.token);
      setUser(res.user);
      await setStoredToken(res.token);
      await setStoredUser(res.user);
    }
    return res;
  };

  const logout = async () => {
    setToken(null);
    setUser(null);
    await setStoredToken(null);
    await setStoredUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token,
        loading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
