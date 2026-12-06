import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  Volume2,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import { useNavigationDrawer } from '../context/NavigationDrawerContext';
import { Topbar } from '../components/Topbar';

const HUB_ITEMS = [
  { id: 'Reminders', title: 'Reminders & Alerts', subtitle: 'Device alerts & quick snooze', icon: Bell, color: '#818cf8', bgColor: 'rgba(99, 102, 241, 0.14)' },
  { id: 'Notes', title: 'Notes & Documents', subtitle: 'Rich formatted notes & checklists', icon: FileText, color: '#06b6d4', bgColor: 'rgba(6, 182, 212, 0.14)' },
  { id: 'Teams', title: 'Team Workspaces', subtitle: 'Projects, tasks & milestones', icon: Users, color: '#a855f7', bgColor: 'rgba(168, 85, 247, 0.14)' },
  { id: 'Focus', title: 'Deep Work Focus Engine', subtitle: 'Pomodoro timer & focus logs', icon: Timer, color: '#10b981', bgColor: 'rgba(16, 185, 129, 0.14)' },
  { id: 'Calendar', title: 'Calendar & Schedule', subtitle: 'Events & schedule planner', icon: Calendar, color: '#0ea5e9', bgColor: 'rgba(14, 165, 233, 0.14)' },
  { id: 'Alarms', title: 'Alarms', subtitle: 'Wake up alarms & triggers', icon: Clock, color: '#f59e0b', bgColor: 'rgba(245, 158, 11, 0.14)' },
  { id: 'Analytics', title: 'Productivity Analytics', subtitle: 'Velocity reports & stats', icon: ChartBar, color: '#6366f1', bgColor: 'rgba(99, 102, 241, 0.14)' },
  { id: 'Notifications', title: 'Notifications Inbox', subtitle: 'Updates, mentions & alerts', icon: Bell, color: '#ec4899', bgColor: 'rgba(236, 72, 153, 0.14)' },
  { id: 'Profile', title: 'Profile & Preferences', subtitle: 'Theme, account & logout', icon: User, color: '#94a3b8', bgColor: 'rgba(148, 163, 184, 0.14)' },
];

export default function MoreScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { palette } = useTheme();
  const { triggerTestAlert, permissionGranted } = useNotification();
  const { navigateTo } = useNavigationDrawer();

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <Topbar
        title="Modules"
        showBack={navigation?.canGoBack?.()}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom, 20) + 28 },
        ]}
      >
        <View style={styles.header}>
          <View>
            <Text style={[styles.headerSub, { color: palette.primary }]}>
              SEYAL PRODUCTIVITY SUITE
            </Text>
            <Text style={[styles.headerTitle, { color: palette.text }]}>All Modules</Text>
          </View>
          <View style={styles.tierPill}>
            <ShieldCheck size={14} color="#10b981" />
            <Text style={styles.tierText}>{user?.plan?.toUpperCase() || 'FREE'}</Text>
          </View>
        </View>

        <TouchableOpacity
          style={[
            styles.alertTestBanner,
            { backgroundColor: palette.card, borderColor: 'rgba(16, 185, 129, 0.35)' },
          ]}
          onPress={() => triggerTestAlert(0)}
        >
          <View style={styles.alertTestIcon}>
            <Volume2 size={18} color="#10b981" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.alertTestTitle, { color: palette.text }]}>
              Test Device Notifications
            </Text>
            <Text style={[styles.alertTestSub, { color: palette.textMuted }]}>
              {permissionGranted
                ? 'Device alerts active. Tap to verify vibration & tone.'
                : 'Tap to allow notification permissions.'}
            </Text>
          </View>
          <ChevronRight size={16} color={palette.textMuted} />
        </TouchableOpacity>

        <View
          style={[
            styles.itemsWrapper,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          {HUB_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.hubRow,
                  idx !== HUB_ITEMS.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: palette.border,
                  },
                ]}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  navigateTo(item.id);
                }}
              >
                <View style={[styles.iconWrap, { backgroundColor: item.bgColor }]}>
                  <Icon size={19} color={item.color} />
                </View>

                <View style={styles.textWrap}>
                  <Text style={[styles.rowTitle, { color: palette.text }]}>{item.title}</Text>
                  <Text style={[styles.rowSubtitle, { color: palette.textMuted }]}>
                    {item.subtitle}
                  </Text>
                </View>

                <ChevronRight size={16} color={palette.textSubtle} />
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingTop: 12 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerSub: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  headerTitle: { fontSize: 22, fontWeight: '900', letterSpacing: -0.4 },
  tierPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tierText: { fontSize: 10, fontWeight: '800', color: '#10b981' },
  alertTestBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 14,
  },
  alertTestIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertTestTitle: { fontSize: 13, fontWeight: '800' },
  alertTestSub: { fontSize: 11, marginTop: 1 },
  itemsWrapper: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  hubRow: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 14 },
  iconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  textWrap: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: '700' },
  rowSubtitle: { fontSize: 11, marginTop: 2 },
});
