import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  SquareCheck,
  Flame,
  Plus,
  Clock,
  Bell,
  ArrowRight,
  Circle,
  Timer,
  Zap,
  Volume2,
  Check,
  X,
  ShieldAlert,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { api, unpack } from '../api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import { useNavigationDrawer } from '../context/NavigationDrawerContext';
import { Topbar } from '../components/Topbar';

export default function DashboardScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { palette, isDark } = useTheme();
  const {
    triggerTestAlert,
    permissionGranted,
    requestPermissions,
    syncActiveReminders,
  } = useNotification();
  const { navigateTo, refreshCounts } = useNavigationDrawer();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [todos, setTodos] = useState([]);
  const [habits, setHabits] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [analytics, setAnalytics] = useState(null);

  // Quick Task Modal
  const [quickTaskModal, setQuickTaskModal] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [creatingTask, setCreatingTask] = useState(false);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const [todosRes, habitsRes, remindersRes, analyticsRes] = await Promise.all([
        api.getTodos().catch(() => ({ data: [] })),
        api.getHabits().catch(() => ({ data: [] })),
        api.getReminders().catch(() => ({ data: [] })),
        api.getAnalytics().catch(() => ({ data: null })),
      ]);

      const remList = unpack(remindersRes);
      setTodos(unpack(todosRes));
      setHabits(unpack(habitsRes));
      setReminders(remList);
      setAnalytics(unpack(analyticsRes, null));
      syncActiveReminders(remList);
      refreshCounts();
    } catch (e) {
      console.warn('Dashboard fetch error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboardData();
  };

  const handleToggleTodo = async (todo) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const updated = todos.map((t) =>
      t._id === todo._id ? { ...t, completed: !t.completed } : t
    );
    setTodos(updated);
    try {
      await api.toggleTodo(todo._id);
      refreshCounts();
    } catch {
      setTodos(todos);
    }
  };

  const handleToggleHabit = async (habit) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const completedDates = habit.completedDates || [];
    const isDone = completedDates.includes(todayStr);

    const nextDates = isDone
      ? completedDates.filter((d) => d !== todayStr)
      : [...completedDates, todayStr];

    const currentStreak = habit.streak || 0;
    const nextStreak = isDone ? Math.max(0, currentStreak - 1) : currentStreak + 1;

    setHabits(
      habits.map((h) =>
        h._id === habit._id ? { ...h, completedDates: nextDates, streak: nextStreak } : h
      )
    );

    try {
      await api.toggleHabitDate(habit._id, todayStr);
      refreshCounts();
    } catch {
      loadDashboardData();
    }
  };

  const handleCreateQuickTask = async () => {
    if (!taskTitle.trim()) return;
    setCreatingTask(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    try {
      const res = await api.createTodo({
        title: taskTitle.trim(),
        priority: 'medium',
        myDay: true,
      });
      const created = unpack(res, res);
      setTodos([created, ...todos]);
      setTaskTitle('');
      setQuickTaskModal(false);
      refreshCounts();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to create task');
    } finally {
      setCreatingTask(false);
    }
  };

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const upcomingReminders = reminders
    .filter((r) => !r.isCompleted && new Date(r.datetime) >= now)
    .sort((a, b) => new Date(a.datetime) - new Date(b.datetime));
  const nextReminder = upcomingReminders[0];

  const pendingTodos = todos.filter((t) => !t.completed).slice(0, 4);
  const completedTodayCount = todos.filter((t) => t.completed).length;
  const score = analytics?.score || 85;

  const formattedDate = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  if (loading && !refreshing) {
    return (
      <View style={[styles.container, { backgroundColor: palette.bg }]}>
        <Topbar title="Dashboard" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <Topbar title="Dashboard" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 28 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={palette.primary}
          />
        }
      >
        {/* GREETING */}
        <View style={styles.greetingBlock}>
          <Text style={[styles.dateLabel, { color: palette.primary }]}>
            {formattedDate.toUpperCase()}
          </Text>
          <Text style={[styles.welcomeTitle, { color: palette.text }]}>
            Hello, {user?.name ? user.name.split(' ')[0] : 'Leader'} 👋
          </Text>
        </View>

        {/* PERMISSION PROMPT BANNER IF DENIED / NOT GRANTED */}
        {!permissionGranted && (
          <TouchableOpacity
            style={[
              styles.permBanner,
              {
                backgroundColor: isDark ? 'rgba(245, 158, 11, 0.14)' : '#fffbeb',
                borderColor: isDark ? 'rgba(245, 158, 11, 0.35)' : '#fde68a',
              },
            ]}
            onPress={() => requestPermissions({ interactiveAlert: true })}
          >
            <View style={styles.permIconWrap}>
              <ShieldAlert size={18} color="#d97706" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.permTitle, { color: isDark ? '#fcd34d' : '#92400e' }]}>
                Allow Device Notifications
              </Text>
              <Text style={[styles.permSub, { color: isDark ? '#fbbf24' : '#b45309' }]}>
                Tap here so your reminders and alarms ring on this phone.
              </Text>
            </View>
            <View style={styles.permBtn}>
              <Text style={styles.permBtnText}>Allow</Text>
            </View>
          </TouchableOpacity>
        )}

        {/* QUICK ACTION PILLS */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickActionsScroll}
        >
          <TouchableOpacity
            style={[styles.quickPill, { backgroundColor: palette.primary, borderColor: palette.primary }]}
            onPress={() => setQuickTaskModal(true)}
          >
            <Plus size={14} color="#ffffff" strokeWidth={2.4} />
            <Text style={styles.quickPillPrimaryText}>New Task</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickPill, { backgroundColor: palette.surface, borderColor: palette.border }]}
            onPress={() => navigateTo('Reminders')}
          >
            <Bell size={14} color={palette.primary} />
            <Text style={[styles.quickPillText, { color: palette.text }]}>Reminders</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickPill, { backgroundColor: palette.surface, borderColor: palette.border }]}
            onPress={() => navigateTo('Habits')}
          >
            <Flame size={14} color="#f59e0b" />
            <Text style={[styles.quickPillText, { color: palette.text }]}>Habits</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickPill, { backgroundColor: palette.surface, borderColor: palette.border }]}
            onPress={() => navigateTo('Focus')}
          >
            <Timer size={14} color="#10b981" />
            <Text style={[styles.quickPillText, { color: palette.text }]}>Focus</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.quickPill,
              { backgroundColor: palette.surface, borderColor: 'rgba(16, 185, 129, 0.4)' },
            ]}
            onPress={() => triggerTestAlert(0)}
          >
            <Volume2 size={14} color="#10b981" />
            <Text style={[styles.quickPillText, { color: '#10b981' }]}>Test Alert</Text>
          </TouchableOpacity>
        </ScrollView>

        {/* PRODUCTIVITY SUMMARY CARD (PWA PARITY) */}
        <View
          style={[
            styles.velocityCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.velocityHeader}>
            <View>
              <Text style={[styles.velocitySub, { color: palette.textMuted }]}>
                PRODUCTIVITY SUMMARY
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                <Text style={[styles.velocityScore, { color: palette.text }]}>{score}%</Text>
                <Text style={styles.velocityGrade}>Optimal Flow</Text>
              </View>
            </View>

            <View style={styles.velocityIconBox}>
              <Zap size={22} color="#f59e0b" fill="#f59e0b" />
            </View>
          </View>

          <View style={[styles.velocityMetricsRow, { borderTopColor: palette.border }]}>
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, { color: palette.text }]}>{completedTodayCount}</Text>
              <Text style={[styles.metricLbl, { color: palette.textMuted }]}>Tasks Done</Text>
            </View>
            <View style={[styles.metricDivider, { backgroundColor: palette.border }]} />
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, { color: '#f59e0b' }]}>
                {habits.filter((h) => (h.completedDates || []).includes(todayStr)).length}
              </Text>
              <Text style={[styles.metricLbl, { color: palette.textMuted }]}>Habits Logged</Text>
            </View>
            <View style={[styles.metricDivider, { backgroundColor: palette.border }]} />
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, { color: palette.primary }]}>
                {upcomingReminders.length}
              </Text>
              <Text style={[styles.metricLbl, { color: palette.textMuted }]}>Due Alerts</Text>
            </View>
          </View>
        </View>

        {/* NEXT UPCOMING REMINDER */}
        {nextReminder ? (
          <TouchableOpacity
            style={[
              styles.nextReminderCard,
              { backgroundColor: palette.card, borderColor: palette.primaryBorder },
            ]}
            onPress={() => navigateTo('Reminders')}
          >
            <View style={[styles.nextReminderIcon, { backgroundColor: palette.primaryMuted }]}>
              <Clock size={18} color={palette.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={[styles.nextReminderSub, { color: palette.primary }]}>
                  NEXT DEVICE ALERT
                </Text>
                <View style={styles.livePulse} />
              </View>
              <Text style={[styles.nextReminderTitle, { color: palette.text }]} numberOfLines={1}>
                {nextReminder.title}
              </Text>
              <Text style={[styles.nextReminderTime, { color: palette.textMuted }]}>
                Scheduled for{' '}
                {new Date(nextReminder.datetime).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
            </View>
            <ArrowRight size={16} color={palette.textMuted} />
          </TouchableOpacity>
        ) : null}

        {/* HABIT CONSISTENCY */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Flame size={17} color="#f59e0b" fill="#f59e0b" />
              <Text style={[styles.sectionTitle, { color: palette.text }]}>Habit Consistency</Text>
            </View>
            <TouchableOpacity onPress={() => navigateTo('Habits')}>
              <Text style={[styles.sectionLink, { color: palette.primary }]}>
                View All ({habits.length})
              </Text>
            </TouchableOpacity>
          </View>

          {habits.length === 0 ? (
            <View
              style={[
                styles.cardEmpty,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.cardEmptyText, { color: palette.textMuted }]}>
                No habit routines configured yet.
              </Text>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.habitsStrip}
            >
              {habits.map((h) => {
                const isDone = (h.completedDates || []).includes(todayStr);
                const habitColor = h.color || '#10b981';
                return (
                  <TouchableOpacity
                    key={h._id}
                    style={[
                      styles.habitCard,
                      { backgroundColor: palette.card, borderColor: palette.border },
                      isDone && { borderColor: habitColor, backgroundColor: `${habitColor}14` },
                    ]}
                    onPress={() => handleToggleHabit(h)}
                  >
                    <View style={styles.habitTop}>
                      <View
                        style={[
                          styles.flamePill,
                          { backgroundColor: 'rgba(245, 158, 11, 0.14)' },
                        ]}
                      >
                        <Flame size={12} color="#f59e0b" fill="#f59e0b" />
                        <Text style={styles.flameText}>{h.streak || 0}</Text>
                      </View>

                      <View
                        style={[
                          styles.habitCheckbox,
                          { borderColor: palette.borderLight },
                          isDone && { backgroundColor: habitColor, borderColor: habitColor },
                        ]}
                      >
                        {isDone ? <Check size={14} color="#ffffff" strokeWidth={3} /> : null}
                      </View>
                    </View>

                    <Text
                      style={[
                        styles.habitTitle,
                        { color: isDone ? habitColor : palette.text },
                      ]}
                      numberOfLines={2}
                    >
                      {h.name}
                    </Text>
                    <Text style={[styles.habitCat, { color: palette.textMuted }]}>
                      {h.category || 'Focus'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* ACTIONABLE TASKS */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <SquareCheck size={17} color={palette.primary} />
              <Text style={[styles.sectionTitle, { color: palette.text }]}>Actionable Tasks</Text>
            </View>
            <TouchableOpacity onPress={() => navigateTo('To-Do')}>
              <Text style={[styles.sectionLink, { color: palette.primary }]}>
                View All ({todos.length})
              </Text>
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.taskListCard,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            {pendingTodos.length === 0 ? (
              <View style={styles.cardEmptyInner}>
                <Text style={[styles.cardEmptyText, { color: palette.textMuted }]}>
                  No pending tasks. You are all caught up!
                </Text>
              </View>
            ) : (
              pendingTodos.map((todo, idx) => (
                <View
                  key={todo._id}
                  style={[
                    styles.taskRow,
                    idx !== pendingTodos.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: palette.border,
                    },
                  ]}
                >
                  <TouchableOpacity
                    style={styles.taskCheckBtn}
                    onPress={() => handleToggleTodo(todo)}
                  >
                    <Circle size={20} color={palette.textSubtle} strokeWidth={1.8} />
                  </TouchableOpacity>

                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.taskRowTitle, { color: palette.text }]}
                      numberOfLines={1}
                    >
                      {todo.title}
                    </Text>
                    {todo.isMyDay && <Text style={styles.myDayRowTag}>☀️ My Day</Text>}
                  </View>
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>

      {/* QUICK TASK MODAL */}
      <Modal
        visible={quickTaskModal}
        animationType="slide"
        transparent
        onRequestClose={() => setQuickTaskModal(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: palette.backdrop }]}>
          <View
            style={[
              styles.modalContainer,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                paddingBottom: Math.max(insets.bottom, 20) + 12,
              },
            ]}
          >
            <View style={[styles.modalHandle, { backgroundColor: palette.borderLight }]} />
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>Quick Task</Text>
              <TouchableOpacity onPress={() => setQuickTaskModal(false)}>
                <X size={20} color={palette.textMuted} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={[
                styles.modalInput,
                {
                  backgroundColor: palette.inputBg,
                  borderColor: palette.border,
                  color: palette.text,
                },
              ]}
              placeholder="What do you want to accomplish?"
              placeholderTextColor={palette.textSubtle}
              value={taskTitle}
              onChangeText={setTaskTitle}
              autoFocus
            />

            <TouchableOpacity
              style={[
                styles.modalSubmitBtn,
                { backgroundColor: palette.primary },
                creatingTask && { opacity: 0.7 },
              ]}
              disabled={creatingTask}
              onPress={handleCreateQuickTask}
            >
              {creatingTask ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={styles.modalSubmitText}>Add to Today's Tasks</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingTop: 12 },
  greetingBlock: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  dateLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  welcomeTitle: { fontSize: 22, fontWeight: '900', letterSpacing: -0.5, marginTop: 2 },
  permBanner: {
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  permIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permTitle: { fontSize: 12.5, fontWeight: '800' },
  permSub: { fontSize: 11, marginTop: 1 },
  permBtn: {
    backgroundColor: '#d97706',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
  },
  permBtnText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
  quickActionsScroll: {
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 14,
  },
  quickPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  quickPillPrimaryText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  quickPillText: { fontSize: 12, fontWeight: '700' },
  velocityCard: {
    marginHorizontal: 16,
    marginBottom: 14,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  velocityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  velocitySub: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  velocityScore: { fontSize: 28, fontWeight: '900' },
  velocityGrade: { fontSize: 12, fontWeight: '700', color: '#10b981' },
  velocityIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  velocityMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  metricItem: { alignItems: 'center' },
  metricVal: { fontSize: 16, fontWeight: '800' },
  metricLbl: { fontSize: 10, fontWeight: '600', marginTop: 2 },
  metricDivider: { width: 1, height: 20 },
  nextReminderCard: {
    marginHorizontal: 16,
    marginBottom: 14,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  nextReminderIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextReminderSub: { fontSize: 9, fontWeight: '800', letterSpacing: 0.6 },
  livePulse: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#10b981' },
  nextReminderTitle: { fontSize: 14, fontWeight: '700', marginTop: 1 },
  nextReminderTime: { fontSize: 11, marginTop: 1 },
  section: { marginTop: 4, marginBottom: 16, paddingHorizontal: 16 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  sectionLink: { fontSize: 12, fontWeight: '700' },
  habitsStrip: { gap: 10 },
  habitCard: {
    width: 132,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    justifyContent: 'space-between',
  },
  habitTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  flamePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
  },
  flameText: { fontSize: 10, fontWeight: '700', color: '#f59e0b' },
  habitCheckbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  habitTitle: { fontSize: 13, fontWeight: '700', lineHeight: 17 },
  habitCat: { fontSize: 10, marginTop: 4 },
  taskListCard: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
  },
  taskCheckBtn: { padding: 2 },
  taskRowTitle: { fontSize: 13.5, fontWeight: '600' },
  myDayRowTag: { fontSize: 10, color: '#f59e0b', fontWeight: '700', marginTop: 2 },
  cardEmpty: {
    padding: 18,
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
  },
  cardEmptyInner: { padding: 18, alignItems: 'center' },
  cardEmptyText: { fontSize: 12 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContainer: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 16, fontWeight: '800' },
  modalInput: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    marginBottom: 14,
  },
  modalSubmitBtn: {
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  modalSubmitText: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
});
