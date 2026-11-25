import React from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  LayoutDashboard,
  SquareCheck,
  Users,
  FileText,
  LayoutGrid,
} from 'lucide-react-native';

import { AuthProvider, useAuth } from './src/context/AuthContext';
import { colors } from './src/theme/colors';

// Screens
import AuthScreen from './src/screens/AuthScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import TodosScreen from './src/screens/TodosScreen';
import TeamsScreen from './src/screens/TeamsScreen';
import NotesScreen from './src/screens/NotesScreen';
import MoreScreen from './src/screens/MoreScreen';
import HabitsScreen from './src/screens/HabitsScreen';
import FocusScreen from './src/screens/FocusScreen';
import CalendarScreen from './src/screens/CalendarScreen';
import AlarmsScreen from './src/screens/AlarmsScreen';
import AnalyticsScreen from './src/screens/AnalyticsScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import ProfileScreen from './src/screens/ProfileScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const SeyalNavigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.bg,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    primary: colors.primaryLight,
  },
};

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primaryLight,
        tabBarInactiveTintColor: colors.textSubtle,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        tabBarIcon: ({ color, size, focused }) => {
          const iconSize = 20;
          if (route.name === 'Home') {
            return <LayoutDashboard size={iconSize} color={color} strokeWidth={focused ? 2.4 : 1.8} />;
          }
          if (route.name === 'Tasks') {
            return <SquareCheck size={iconSize} color={color} strokeWidth={focused ? 2.4 : 1.8} />;
          }
          if (route.name === 'Teams') {
            return <Users size={iconSize} color={color} strokeWidth={focused ? 2.4 : 1.8} />;
          }
          if (route.name === 'Docs') {
            return <FileText size={iconSize} color={color} strokeWidth={focused ? 2.4 : 1.8} />;
          }
          if (route.name === 'More') {
            return <LayoutGrid size={iconSize} color={color} strokeWidth={focused ? 2.4 : 1.8} />;
          }
          return null;
        },
      })}
    >
      <Tab.Screen name="Home" component={DashboardScreen} />
      <Tab.Screen name="Tasks" component={TodosScreen} />
      <Tab.Screen name="Teams" component={TeamsScreen} />
      <Tab.Screen name="Docs" component={NotesScreen} />
      <Tab.Screen name="More" component={MoreScreen} />
    </Tab.Navigator>
  );
}

function AppNavigator() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primaryLight} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={SeyalNavigationTheme}>
      <StatusBar style="light" />
      {isAuthenticated ? (
        <Stack.Navigator
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="MainTabs" component={MainTabs} />
          <Stack.Screen name="Habits" component={HabitsScreen} />
          <Stack.Screen name="Focus" component={FocusScreen} />
          <Stack.Screen name="Calendar" component={CalendarScreen} />
          <Stack.Screen name="Alarms" component={AlarmsScreen} />
          <Stack.Screen name="Analytics" component={AnalyticsScreen} />
          <Stack.Screen name="Notifications" component={NotificationsScreen} />
          <Stack.Screen name="Profile" component={ProfileScreen} />
        </Stack.Navigator>
      ) : (
        <AuthScreen />
      )}
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AppNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
