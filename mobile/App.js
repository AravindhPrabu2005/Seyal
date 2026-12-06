import React, { useEffect } from 'react';
import { View, StyleSheet, ActivityIndicator, TouchableOpacity, Text } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import * as Haptics from 'expo-haptics';
import {
  LayoutDashboard,
  CheckSquare,
  FileText,
  Flame,
  Menu,
} from 'lucide-react-native';

import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { NotificationProvider } from './src/context/NotificationContext';
import {
  NavigationDrawerProvider,
  useNavigationDrawer,
  navigationRef,
} from './src/context/NavigationDrawerContext';
import { SidebarDrawer } from './src/components/SidebarDrawer';

// Screens
import AuthScreen from './src/screens/AuthScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import TodosScreen from './src/screens/TodosScreen';
import NotesScreen from './src/screens/NotesScreen';
import HabitsScreen from './src/screens/HabitsScreen';
import RemindersScreen from './src/screens/RemindersScreen';
import MoreScreen from './src/screens/MoreScreen';
import TeamsScreen from './src/screens/TeamsScreen';
import FocusScreen from './src/screens/FocusScreen';
import CalendarScreen from './src/screens/CalendarScreen';
import AlarmsScreen from './src/screens/AlarmsScreen';
import AnalyticsScreen from './src/screens/AnalyticsScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import ProfileScreen from './src/screens/ProfileScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function EmptyMenuPlaceholder() {
  return null;
}

function MainTabs() {
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useTheme();
  const { openDrawer } = useNavigationDrawer();

  // Leave generous room above system Home/Back/Recents bar on Android phones
  const bottomInset = Math.max(insets.bottom, 14) + 10;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.textMuted,
        tabBarStyle: {
          backgroundColor: palette.surface,
          borderTopWidth: 1,
          borderTopColor: palette.border,
          height: 60 + bottomInset,
          paddingBottom: bottomInset,
          paddingTop: 8,
          elevation: 12,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '700',
          marginTop: 2,
        },
        tabBarIcon: ({ color, focused }) => {
          const iconSize = 19;
          let IconComponent = LayoutDashboard;
          if (route.name === 'Home') IconComponent = LayoutDashboard;
          else if (route.name === 'To-Do') IconComponent = CheckSquare;
          else if (route.name === 'Notes') IconComponent = FileText;
          else if (route.name === 'Habits') IconComponent = Flame;
          else if (route.name === 'Menu') IconComponent = Menu;

          return (
            <View
              style={[
                styles.tabIconWrap,
                focused && {
                  backgroundColor: isDark
                    ? 'rgba(139, 92, 246, 0.22)'
                    : 'rgba(124, 58, 237, 0.12)',
                },
              ]}
            >
              <IconComponent
                size={iconSize}
                color={focused ? palette.primary : color}
                strokeWidth={focused ? 2.4 : 1.8}
              />
            </View>
          );
        },
      })}
    >
      <Tab.Screen name="Home" component={DashboardScreen} />
      <Tab.Screen name="To-Do" component={TodosScreen} />
      <Tab.Screen name="Notes" component={NotesScreen} />
      <Tab.Screen name="Habits" component={HabitsScreen} />
      <Tab.Screen
        name="Menu"
        component={EmptyMenuPlaceholder}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            Haptics.selectionAsync().catch(() => {});
            openDrawer();
          },
        }}
      />
    </Tab.Navigator>
  );
}

function AppNavigator() {
  const { isAuthenticated, loading } = useAuth();
  const { palette, isDark } = useTheme();
  const { setCurrentRoute, navigateTo } = useNavigationDrawer();

  // Navigate to Reminders or Alarms when user taps a delivered notification
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const target = response?.notification?.request?.content?.data?.url;
      if (target && isAuthenticated) {
        setTimeout(() => navigateTo(target), 150);
      }
    });
    return () => sub?.remove?.();
  }, [isAuthenticated, navigateTo]);

  const navTheme = isDark
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          background: palette.bg,
          card: palette.surface,
          text: palette.text,
          border: palette.border,
          primary: palette.primary,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          background: palette.bg,
          card: palette.surface,
          text: palette.text,
          border: palette.border,
          primary: palette.primary,
        },
      };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={palette.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={navTheme}
      onStateChange={() => {
        const route = navigationRef.getCurrentRoute();
        if (route?.name) setCurrentRoute(route.name);
      }}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {isAuthenticated ? (
        <>
          <Stack.Navigator
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: palette.bg },
              animation: 'slide_from_right',
            }}
          >
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="Reminders" component={RemindersScreen} />
            <Stack.Screen name="Alarms" component={AlarmsScreen} />
            <Stack.Screen name="Teams" component={TeamsScreen} />
            <Stack.Screen name="Focus" component={FocusScreen} />
            <Stack.Screen name="Calendar" component={CalendarScreen} />
            <Stack.Screen name="Analytics" component={AnalyticsScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="Profile" component={ProfileScreen} />
            <Stack.Screen name="More" component={MoreScreen} />
          </Stack.Navigator>
          <SidebarDrawer />
        </>
      ) : (
        <AuthScreen />
      )}
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <NotificationProvider>
            <NavigationDrawerProvider>
              <AppNavigator />
            </NavigationDrawerProvider>
          </NotificationProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabIconWrap: {
    width: 46,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
