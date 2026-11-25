import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import {
  Flame,
  Timer,
  Calendar,
  Clock,
  ChartBar,
  Bell,
  User,
  ChevronRight,
  ShieldCheck,
  Zap,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/colors';

const HUB_ITEMS = [
  {
    id: 'Habits',
    title: 'Daily Habit Routines',
    subtitle: 'Track consistency, streaks & routines',
    icon: Flame,
    color: '#f59e0b',
    bgColor: 'rgba(245, 158, 11, 0.15)',
  },
  {
    id: 'Focus',
    title: 'Deep Work Focus Engine',
    subtitle: 'Pomodoro timer, intervals & focus logs',
    icon: Timer,
    color: '#10b981',
    bgColor: 'rgba(16, 185, 129, 0.15)',
  },
  {
    id: 'Calendar',
    title: 'Calendar & Schedule',
    subtitle: 'Events, deadlines & schedule planner',
    icon: Calendar,
    color: '#0ea5e9',
    bgColor: 'rgba(14, 165, 233, 0.15)',
  },
  {
    id: 'Alarms',
    title: 'Alarms & Reminders',
    subtitle: 'Scheduled alarms and push reminders',
    icon: Clock,
    color: '#8b5cf6',
    bgColor: 'rgba(139, 92, 246, 0.15)',
  },
  {
    id: 'Analytics',
    title: 'Productivity Analytics',
    subtitle: 'Velocity reports, milestone completions',
    icon: ChartBar,
    color: '#6366f1',
    bgColor: 'rgba(99, 102, 241, 0.15)',
  },
  {
    id: 'Notifications',
    title: 'Notifications Inbox',
    subtitle: 'Team task updates, mentions & alerts',
    icon: Bell,
    color: '#ec4899',
    bgColor: 'rgba(236, 72, 153, 0.15)',
  },
  {
    id: 'Profile',
    title: 'Profile & Preferences',
    subtitle: 'Account details, workspace tier & logout',
    icon: User,
    color: '#94a3b8',
    bgColor: 'rgba(148, 163, 184, 0.15)',
  },
];

export default function MoreScreen({ navigation }) {
  const { user } = useAuth();

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerSub}>SEYAL PRODUCTIVITY SUITE</Text>
          <Text style={styles.headerTitle}>All Modules</Text>
        </View>

        <View style={styles.tierPill}>
          <ShieldCheck size={14} color="#10b981" />
          <Text style={styles.tierText}>{user?.plan?.toUpperCase() || 'PRO'}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollBody}>
        {/* User Card */}
        <TouchableOpacity
          style={styles.userCard}
          onPress={() => navigation.navigate('Profile')}
        >
          <View style={styles.userAvatar}>
            <Text style={styles.userAvatarText}>
              {(user?.name || user?.email || 'U').charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{user?.name || 'Workspace User'}</Text>
            <Text style={styles.userEmail}>{user?.email}</Text>
          </View>
          <ChevronRight size={18} color={colors.textSubtle} />
        </TouchableOpacity>

        {/* Modules List */}
        <View style={styles.modulesSection}>
          {HUB_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <TouchableOpacity
                key={item.id}
                style={styles.moduleCard}
                onPress={() => navigation.navigate(item.id)}
                activeOpacity={0.7}
              >
                <View style={[styles.moduleIconBox, { backgroundColor: item.bgColor }]}>
                  <Icon size={22} color={item.color} />
                </View>

                <View style={styles.moduleText}>
                  <Text style={styles.moduleTitle}>{item.title}</Text>
                  <Text style={styles.moduleSub}>{item.subtitle}</Text>
                </View>

                <ChevronRight size={18} color={colors.textSubtle} />
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 54,
    paddingBottom: 16,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerSub: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primaryLight,
    letterSpacing: 0.8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -0.5,
  },
  tierPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  tierText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#10b981',
  },
  scrollBody: {
    padding: 18,
    paddingBottom: 40,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
  },
  userAvatar: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  userAvatarText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 2,
  },
  userEmail: {
    fontSize: 12,
    color: colors.textMuted,
  },
  modulesSection: {
    gap: 12,
  },
  moduleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  moduleIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  moduleText: {
    flex: 1,
  },
  moduleTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 2,
  },
  moduleSub: {
    fontSize: 11,
    color: colors.textSubtle,
  },
});
