import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { createNavigationContainerRef } from '@react-navigation/native';
import { api, unpack } from '../api';

export const navigationRef = createNavigationContainerRef();

const NavigationDrawerContext = createContext(null);

export function NavigationDrawerProvider({ children }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [currentRoute, setCurrentRoute] = useState('Home');
  const [counts, setCounts] = useState({ todos: 0, habits: 0, unreadNotifs: 0 });

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const toggleDrawer = useCallback(() => setDrawerOpen((p) => !p), []);

  const refreshCounts = useCallback(async () => {
    try {
      const [todosRes, habitsRes, notifsRes] = await Promise.all([
        api.getTodos().catch(() => null),
        api.getHabits().catch(() => null),
        api.getNotifications().catch(() => null),
      ]);

      const next = { ...counts };
      if (todosRes) {
        const list = unpack(todosRes);
        next.todos = list.filter((t) => !t.completed).length;
      }
      if (habitsRes) {
        const hList = unpack(habitsRes);
        const now = new Date();
        const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        next.habits = hList.filter((h) => !(h.completedDates || []).includes(todayStr)).length;
      }
      if (notifsRes) {
        const nList = unpack(notifsRes);
        next.unreadNotifs = nList.filter((n) => !n.read).length;
      }
      setCounts(next);
    } catch {}
  }, []);

  useEffect(() => {
    refreshCounts();
  }, []);

  const navigateTo = useCallback((routeName) => {
    setDrawerOpen(false);
    if (!navigationRef.isReady()) return;

    const TAB_ROUTES = ['Home', 'To-Do', 'Notes', 'Habits'];
    if (TAB_ROUTES.includes(routeName)) {
      navigationRef.navigate('MainTabs', { screen: routeName });
    } else {
      navigationRef.navigate(routeName);
    }
    setCurrentRoute(routeName);
  }, []);

  return (
    <NavigationDrawerContext.Provider
      value={{
        drawerOpen,
        openDrawer,
        closeDrawer,
        toggleDrawer,
        currentRoute,
        setCurrentRoute,
        counts,
        refreshCounts,
        navigateTo,
      }}
    >
      {children}
    </NavigationDrawerContext.Provider>
  );
}

export function useNavigationDrawer() {
  return useContext(NavigationDrawerContext);
}
