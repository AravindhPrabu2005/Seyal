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
import {
  LayoutDashboard,
  SquareCheck,
  Sparkles,
  Flame,
  Award,
  Plus,
  Clock,
  Calendar as CalendarIcon,
  Bell,
  ArrowRight,
  CircleCheck,
  Circle,
  Timer,
  FileText,
  Zap,
  Volume2,
  Check,
  X,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { api, unpack } from '../api';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/colors';
import { useNotification } from '../context/NotificationContext';

export default function DashboardScreen({ navigation }) {
  const { user } = useAuth();
  const { triggerTestAlert, permissionGranted, requestPermissions } = useNotification();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [todos, setTodos] = useState([]);
  const [habits, setHabits] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [unreadNotifs, setUnreadNotifs] = useState(0);

  // Quick Task Modal
  const [quickTaskModal, setQuickTaskModal] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState('medium');
  const [creatingTask, setCreatingTask] = useState(false);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const [todosRes, habitsRes, remindersRes, analyticsRes, notifsRes] = await Promise.all([
        api.getTodos().catch(() => ({ data: [] })),
        api.getHabits().catch(() => ({ data: [] })),
        api.getReminders().catch(() => ({ data: [] })),
        api.getAnalytics().catch(() => ({ data: null })),
        api.getNotifications().catch(() => ({ data: [] })),
      ]);

      setTodos(unpack(todosRes));
      setHabits(unpack(habitsRes));
      setReminders(unpack(remindersRes));
      setAnalytics(unpack(analyticsRes, null));

      const notifs = unpack(notifsRes);
      setUnreadNotifs(notifs.filter((n) => !n.read).length);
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
    } catch {
      setTodos(todos);
    }
  };

  const handleToggleHabit = async (habit) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const todayStr = new Date().toISOString().slice(0, 10);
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
        priority: taskPriority,
        myDay: true,
      });
      const created = unpack(res, res);
      setTodos([created, ...todos]);
      setTaskTitle('');
      setQuickTaskModal(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to create task');
    } finally {
      setCreatingTask(false);
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const now = new Date();

  // Find next upcoming reminder
  const upcomingReminders = reminders
    .filter((r) => !r.isCompleted && new Date(r.datetime) >= now)
    .sort((a, b) => new Date(a.datetime) - new Date(b.datetime));
  const nextReminder = upcomingReminders[0];

  const pendingTodos = todos.filter((t) => !t.completed).slice(0, 4);
  const completedTodayCount = todos.filter((t) => t.completed).length;
  const score = analytics?.score || 85;

  const formattedDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  if (loading && !refreshing) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primaryLight} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryLight}
          />
        }
      >
        {/* 1. TOP HEADER & GREETING */}
        <View style={styles.header}>
          <View>
            <Text style={styles.dateLabel}>{formattedDate.toUpperCase()}</Text>
            <Text style={styles.welcomeTitle}>
              Hello, {user?.name ? user.name.split(' ')[0] : 'Leader'} 👋
            </Text>
          </View>

          <View style={styles.headerIcons}>
            <TouchableOpacity
              style={styles.notifBtn}
              onPress={() => navigation.navigate('Notifications')}
            >
              <Bell size={20} color={colors.text} />
              {unreadNotifs > 0 && <View style={styles.notifBadge} />}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.avatarBtn}
              onPress={() => navigation.navigate('Profile')}
            >
              <Text style={styles.avatarText}>
                {user?.name ? user.name.charAt(0).toUpperCase() : 'S'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 2. QUICK ACTION PILLS (PWA PARITY) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickActionsScroll}
        >
          <TouchableOpacity
            style={[styles.quickPill, styles.quickPillPrimary]}
            onPress={() => setQuickTaskModal(true)}
          >
            <Plus size={15} color="#ffffff" strokeWidth={2.4} />
            <Text style={styles.quickPillPrimaryText}>+ Task</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickPill}
            onPress={() => navigation.navigate('Reminders')}
          >
            <Bell size={14} color="#818cf8" />
            <Text style={styles.quickPillText}>Reminders</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickPill}
            onPress={() => navigation.navigate('Habits')}
          >
            <Flame size={14} color="#f59e0b" />
            <Text style={styles.quickPillText}>Habits</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickPill}
            onPress={() => navigation.navigate('Focus')}
          >
            <Timer size={14} color="#10b981" />
            <Text style={styles.quickPillText}>Deep Work</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickPill, { borderColor: 'rgba(16, 185, 129, 0.4)' }]}
            onPress={() => triggerTestAlert()}
          >
            <Volume2 size={14} color="#10b981" />
            <Text style={[styles.quickPillText, { color: '#10b981' }]}>Test Alert</Text>
          </TouchableOpacity>
        </ScrollView>

        {/* 3. PRODUCTIVITY VELOCITY OVERVIEW CARD */}
        <View style={styles.velocityCard}>
          <View style={styles.velocityHeader}>
            <View>
              <Text style={styles.velocitySub}>TODAY'S PRODUCTIVITY SCORE</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                <Text style={styles.velocityScore}>{score}%</Text>
                <Text style={styles.velocityGrade}>Optimal Flow</Text>
              </View>
            </View>

            <View style={styles.velocityIconBox}>
              <Zap size={22} color="#f59e0b" fill="#f59e0b" />
            </View>
          </View>

          <View style={styles.velocityMetricsRow}>
            <View style={styles.metricItem}>
              <Text style={styles.metricVal}>{completedTodayCount}</Text>
              <Text style={styles.metricLbl}>Tasks Done</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, { color: '#f59e0b' }]}>
                {habits.filter((h) => (h.completedDates || []).includes(todayStr)).length}
              </Text>
              <Text style={styles.metricLbl}>Habits Logged</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, { color: '#818cf8' }]}>
                {upcomingReminders.length}
              </Text>
              <Text style={styles.metricLbl}>Due Alerts</Text>
            </View>
          </View>
        </View>

        {/* 4. NEXT UPCOMING REMINDER (IF ANY) */}
        {nextReminder ? (
          <TouchableOpacity
            style={styles.nextReminderCard}
            onPress={() => navigation.navigate('Reminders')}
          >
            <View style={styles.nextReminderIcon}>
              <Clock size={18} color="#818cf8" />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={styles.nextReminderSub}>NEXT DEVICE ALERT</Text>
                <View style={styles.livePulse} />
              </View>
              <Text style={styles.nextReminderTitle} numberOfLines={1}>
                {nextReminder.title}
              </Text>
              <Text style={styles.nextReminderTime}>
                Scheduled for {new Date(nextReminder.datetime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
            <ArrowRight size={16} color={colors.textMuted} />
          </TouchableOpacity>
        ) : null}

        {/* 5. TODAY'S HABITS CHECK-IN STRIP */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Flame size={17} color="#f59e0b" fill="#f59e0b" />
              <Text style={styles.sectionTitle}>Daily Habit Routines</Text>
            </View>
            <TouchableOpacity onPress={() => navigation.navigate('Habits')}>
              <Text style={styles.sectionLink}>View All ({habits.length})</Text>
            </TouchableOpacity>
          </View>

          {habits.length === 0 ? (
            <View style={styles.cardEmpty}>
              <Text style={styles.cardEmptyText}>No habit routines configured yet.</Text>
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.habitsStrip}>
              {habits.map((h) => {
                const isDone = (h.completedDates || []).includes(todayStr);
                const habitColor = h.color || '#10b981';
                return (
                  <TouchableOpacity
                    key={h._id}
                    style={[
                      styles.habitCard,
                      isDone && { borderColor: habitColor, backgroundColor: `${habitColor}12` },
                    ]}
                    onPress={() => handleToggleHabit(h)}
                  >
                    <View style={styles.habitTop}>
                      <View style={[styles.flamePill, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                        <Flame size={12} color="#f59e0b" fill="#f59e0b" />
                        <Text style={styles.flameText}>{h.streak || 0}</Text>
                      </View>

                      <View
                        style={[
                          styles.habitCheckbox,
                          isDone && { backgroundColor: habitColor, borderColor: habitColor },
                        ]}
                      >
                        {isDone ? <Check size={14} color="#ffffff" strokeWidth={3} /> : null}
                      </View>
                    </View>

                    <Text style={[styles.habitTitle, isDone && { color: habitColor }]} numberOfLines={2}>
                      {h.name}
                    </Text>
                    <Text style={styles.habitCat}>{h.category || 'Focus'}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* 6. TO-DO TASKS OVERVIEW */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <SquareCheck size={17} color={colors.primaryLight} />
              <Text style={styles.sectionTitle}>Focus Tasks</Text>
            </View>
            <TouchableOpacity onPress={() => navigation.navigate('Tasks')}>
              <Text style={styles.sectionLink}>View All ({todos.length})</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.taskListCard}>
            {pendingTodos.length === 0 ? (
              <View style={styles.cardEmpty}>
                <Text style={styles.cardEmptyText}>No pending tasks. You are all caught up!</Text>
              </View>
            ) : (
              pendingTodos.map((todo, idx) => (
                <View
                  key={todo._id}
                  style={[
                    styles.taskRow,
                    idx !== pendingTodos.length - 1 && styles.taskRowBorder,
                  ]}
                >
                  <TouchableOpacity
                    style={styles.taskCheckBtn}
                    onPress={() => handleToggleTodo(todo)}
                  >
                    <Circle size={20} color={colors.textSubtle} strokeWidth={1.8} />
                  </TouchableOpacity>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.taskRowTitle} numberOfLines={1}>
                      {todo.title}
                    </Text>
                    {todo.isMyDay && (
                      <Text style={styles.myDayRowTag}>☀️ My Day</Text>
                    )}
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
        transparent={true}
        onRequestClose={() => setQuickTaskModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Quick Task</Text>
              <TouchableOpacity onPress={() => setQuickTaskModal(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.modalInput}
              placeholder="What do you want to accomplish?"
              placeholderTextColor={colors.textSubtle}
              value={taskTitle}
              onChangeText={setTaskTitle}
              autoFocus
            />

            <TouchableOpacity
              style={[styles.modalSubmitBtn, creatingTask && { opacity: 0.7 }]}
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
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#818cf8',
    letterSpacing: 0.8,
  },
  welcomeTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.5,
  },
  headerIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  notifBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifBadge: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ef4444',
  },
  avatarBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 15,
  },
  quickActionsScroll: {
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 14,
  },
  quickPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  quickPillPrimary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  quickPillPrimaryText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  quickPillText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  velocityCard: {
    marginHorizontal: 16,
    marginBottom: 14,
    backgroundColor: '#18181b',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 16,
  },
  velocityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  velocitySub: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.6,
  },
  velocityScore: {
    fontSize: 28,
    fontWeight: '900',
    color: colors.text,
  },
  velocityGrade: {
    fontSize: 12,
    fontWeight: '700',
    color: '#10b981',
  },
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
    borderTopColor: '#222226',
  },
  metricItem: {
    alignItems: 'center',
  },
  metricVal: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  metricLbl: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textMuted,
    marginTop: 2,
  },
  metricDivider: {
    width: 1,
    height: 20,
    backgroundColor: '#27272a',
  },
  nextReminderCard: {
    marginHorizontal: 16,
    marginBottom: 14,
    padding: 14,
    borderRadius: 18,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.3)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  nextReminderIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextReminderSub: {
    fontSize: 9,
    fontWeight: '800',
    color: '#818cf8',
    letterSpacing: 0.6,
  },
  livePulse: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
  },
  nextReminderTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    marginTop: 1,
  },
  nextReminderTime: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 1,
  },
  section: {
    marginTop: 4,
    marginBottom: 16,
    paddingHorizontal: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  sectionLink: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primaryLight,
  },
  habitsStrip: {
    gap: 10,
  },
  habitCard: {
    width: 130,
    backgroundColor: '#18181b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#27272a',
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
  flameText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#f59e0b',
  },
  habitCheckbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: '#3f3f46',
    alignItems: 'center',
    justifyContent: 'center',
  },
  habitTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    lineHeight: 17,
  },
  habitCat: {
    fontSize: 10,
    color: colors.textSubtle,
    marginTop: 4,
  },
  taskListCard: {
    backgroundColor: '#18181b',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#27272a',
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
  },
  taskRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#222226',
  },
  taskCheckBtn: {
    padding: 2,
  },
  taskRowTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  myDayRowTag: {
    fontSize: 10,
    color: '#f59e0b',
    fontWeight: '600',
    marginTop: 2,
  },
  cardEmpty: {
    padding: 18,
    alignItems: 'center',
    backgroundColor: '#18181b',
    borderRadius: 16,
  },
  cardEmptyText: {
    fontSize: 12,
    color: colors.textSubtle,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#121215',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    borderTopWidth: 1,
    borderColor: '#27272a',
  },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#3f3f46',
    alignSelf: 'center',
    marginBottom: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  modalInput: {
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: colors.text,
    marginBottom: 14,
  },
  modalSubmitBtn: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalSubmitText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});
