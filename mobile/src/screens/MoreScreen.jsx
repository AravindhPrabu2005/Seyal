import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import {
  Bell,
  FileText,
  Users,
  Timer,
  Calendar,
  Clock,
  ChartBar,
  User,
  ChevronRight,
  ShieldCheck,
  Flame,
  Volume2,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/colors';
import { useNotification } from '../context/NotificationContext';

const HUB_ITEMS = [
  {
    id: 'Reminders',
    title: 'Reminders & Alerts',
    subtitle: 'Device alerts, scheduled times & quick snooze',
    icon: Bell,
    color: '#818cf8',
    bgColor: 'rgba(99, 102, 241, 0.15)',
  },
  {
    id: 'Docs',
    title: 'Notes & Documents',
    subtitle: 'Markdown notes, ideas & knowledge base',
    icon: FileText,
    color: '#06b6d4',
    bgColor: 'rgba(6, 182, 212, 0.15)',
  },
  {
    id: 'Teams',
    title: 'Team Workspaces',
    subtitle: 'Collaborative projects, tasks & milestones',
    icon: Users,
    color: '#a855f7',
    bgColor: 'rgba(168, 85, 247, 0.15)',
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
    title: 'Alarms',
    subtitle: 'Wake up alarms and routine triggers',
    icon: Clock,
    color: '#f59e0b',
    bgColor: 'rgba(245, 158, 11, 0.15)',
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
  const { triggerTestAlert, permissionGranted } = useNotification();

  const handleNavigate = (routeId) => {
    Haptics.selectionAsync().catch(() => {});
    navigation.navigate(routeId);
  };

  return (
    <View style={styles.container}>
      {/* 1. Header */}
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

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Device Alert Quick Test Pill */}
        <TouchableOpacity
          style={styles.alertTestBanner}
          onPress={() => triggerTestAlert()}
        >
          <View style={styles.alertTestIcon}>
            <Volume2 size={18} color="#10b981" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.alertTestTitle}>Test Device Notifications</Text>
            <Text style={styles.alertTestSub}>
              {permissionGranted
                ? 'Device alerts active. Tap to test vibration & tone.'
                : 'Tap to configure notification permissions.'}
            </Text>
          </View>
          <ChevronRight size={16} color={colors.textMuted} />
        </TouchableOpacity>

        {/* Modules Grid / List */}
        <View style={styles.itemsWrapper}>
          {HUB_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.hubRow,
                  idx !== HUB_ITEMS.length - 1 && styles.hubRowBorder,
                ]}
                onPress={() => handleNavigate(item.id)}
              >
                <View style={[styles.iconWrap, { backgroundColor: item.bgColor }]}>
                  <Icon size={20} color={item.color} />
                </View>

                <View style={styles.textWrap}>
                  <Text style={styles.rowTitle}>{item.title}</Text>
                  <Text style={styles.rowSubtitle}>{item.subtitle}</Text>
                </View>

                <ChevronRight size={16} color={colors.textSubtle} />
              </TouchableOpacity>
            );
          })}
        </View>

        {/* App Info Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerVersion}>Seyal Mobile v1.0.0</Text>
          <Text style={styles.footerSub}>Fully Synchronized with Seyal Cloud</Text>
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
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSub: {
    fontSize: 10,
    fontWeight: '800',
    color: '#818cf8',
    letterSpacing: 0.8,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.5,
  },
  tierPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tierText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#10b981',
  },
  scroll: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  alertTestBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    marginBottom: 14,
  },
  alertTestIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertTestTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  alertTestSub: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 1,
  },
  itemsWrapper: {
    backgroundColor: '#18181b',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#27272a',
    overflow: 'hidden',
  },
  hubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 14,
  },
  hubRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#222226',
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  rowSubtitle: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  footer: {
    alignItems: 'center',
    marginTop: 24,
    gap: 4,
  },
  footerVersion: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSubtle,
  },
  footerSub: {
    fontSize: 10,
    color: colors.textSubtle,
  },
});
