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
} from 'lucide-react-native';
import { api, unpack } from '../api';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/colors';

export default function DashboardScreen({ navigation }) {
  const { user } = useAuth();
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
    const todayStr = new Date().toISOString().slice(0, 10);
    const completedDates = habit.completedDates || [];
    const isDone = completedDates.includes(todayStr);

    const nextDates = isDone
      ? completedDates.filter((d) => d !== todayStr)
      : [...completedDates, todayStr];

    setHabits(habits.map((h) => (h._id === habit._id ? { ...h, completedDates: nextDates } : h)));

    try {
      await api.toggleHabitDate(habit._id, todayStr);
    } catch {
      setHabits(habits);
    }
  };

  const handleCreateQuickTask = async () => {
    if (!taskTitle.trim()) return;
    setCreatingTask(true);
    try {
      const res = await api.createTodo({
        title: taskTitle.trim(),
        priority: taskPriority,
        myDay: true,
      });
      const created = res?.data || res;
      setTodos([created, ...todos]);
      setTaskTitle('');
      setQuickTaskModal(false);
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to create task');
    } finally {
      setCreatingTask(false);
    }
  };

  const pendingTodos = todos.filter((t) => !t.completed).slice(0, 5);
  const completedTodayCount = todos.filter((t) => t.completed).length;
  const score = analytics?.score || 85;
  const todayStr = new Date().toISOString().slice(0, 10);

  const formattedDate = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  if (loading && !refreshing) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.dateText}>{formattedDate.toUpperCase()}</Text>
          <Text style={styles.welcomeText}>
            Hello, {user?.name?.split(' ')[0] || 'User'} 👋
          </Text>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.notifBtn}
            onPress={() => navigation.navigate('Notifications')}
          >
            <Bell size={20} color={colors.text} />
            {unreadNotifs > 0 && (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>
                  {unreadNotifs > 9 ? '9+' : unreadNotifs}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollBody}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        {/* Productivity Score Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={styles.scorePill}>
              <Award size={16} color="#fbbf24" />
              <Text style={styles.scorePillText}>Productivity Velocity</Text>
            </View>
            <Text style={styles.streakText}>🔥 Active</Text>
          </View>

          <View style={styles.scoreRow}>
            <Text style={styles.scoreNumber}>{score}</Text>
            <Text style={styles.scoreDenominator}>/ 100</Text>
          </View>

          <View style={styles.heroFooter}>
            <Text style={styles.heroStats}>
              {pendingTodos.length} in flight • {completedTodayCount} tasks delivered
            </Text>
            <TouchableOpacity
              style={styles.analyticsLink}
              onPress={() => navigation.navigate('Analytics')}
            >
              <Text style={styles.analyticsLinkText}>Telemetry</Text>
              <ArrowRight size={14} color={colors.primaryLight} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Actions Row */}
        <View style={styles.quickActionsRow}>
          <TouchableOpacity
            style={styles.quickActionBtn}
            onPress={() => setQuickTaskModal(true)}
          >
            <View style={[styles.actionIconBox, { backgroundColor: 'rgba(99, 102, 241, 0.2)' }]}>
              <Plus size={18} color="#818cf8" />
            </View>
            <Text style={styles.actionLabel}>New Task</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionBtn}
            onPress={() => navigation.navigate('Docs')}
          >
            <View style={[styles.actionIconBox, { backgroundColor: 'rgba(168, 85, 247, 0.2)' }]}>
              <FileText size={18} color="#c084fc" />
            </View>
            <Text style={styles.actionLabel}>Add Note</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionBtn}
            onPress={() => navigation.navigate('Focus')}
          >
            <View style={[styles.actionIconBox, { backgroundColor: 'rgba(16, 185, 129, 0.2)' }]}>
              <Timer size={18} color="#34d399" />
            </View>
            <Text style={styles.actionLabel}>Deep Work</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionBtn}
            onPress={() => navigation.navigate('Calendar')}
          >
            <View style={[styles.actionIconBox, { backgroundColor: 'rgba(245, 158, 11, 0.2)' }]}>
              <CalendarIcon size={18} color="#fbbf24" />
            </View>
            <Text style={styles.actionLabel}>Calendar</Text>
          </TouchableOpacity>
        </View>

        {/* Habits Today Check-in Row */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Flame size={18} color="#f59e0b" />
            <Text style={styles.sectionTitle}>Habits Today</Text>
          </View>
          <TouchableOpacity onPress={() => navigation.navigate('Habits')}>
            <Text style={styles.sectionLink}>View all</Text>
          </TouchableOpacity>
        </View>

        {habits.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No habits created yet. Tap to start a daily routine!</Text>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.habitsScroll}>
            {habits.map((habit) => {
              const isDone = (habit.completedDates || []).includes(todayStr);
              return (
                <TouchableOpacity
                  key={habit._id}
                  style={[styles.habitPill, isDone && styles.habitPillDone]}
                  onPress={() => handleToggleHabit(habit)}
                >
                  <View style={[styles.habitCheck, isDone && styles.habitCheckDone]}>
                    {isDone ? (
                      <CircleCheck size={16} color="#10b981" />
                    ) : (
                      <Circle size={16} color={colors.textSubtle} />
                    )}
                  </View>
                  <Text style={[styles.habitText, isDone && styles.habitTextDone]} numberOfLines={1}>
                    {habit.name}
                  </Text>
                  <Text style={styles.habitStreak}>🔥 {habit.streak || 0}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Actionable Tasks List */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <SquareCheck size={18} color={colors.primaryLight} />
            <Text style={styles.sectionTitle}>Actionable Tasks</Text>
          </View>
          <TouchableOpacity onPress={() => navigation.navigate('Tasks')}>
            <Text style={styles.sectionLink}>View all ({todos.length})</Text>
          </TouchableOpacity>
        </View>

        {pendingTodos.length === 0 ? (
          <View style={styles.emptyCard}>
            <CircleCheck size={24} color="#10b981" style={{ marginBottom: 6 }} />
            <Text style={styles.emptyText}>All caught up! No pending tasks right now.</Text>
          </View>
        ) : (
          <View style={styles.tasksList}>
            {pendingTodos.map((todo) => (
              <TouchableOpacity
                key={todo._id}
                style={styles.taskCard}
                onPress={() => handleToggleTodo(todo)}
              >
                <TouchableOpacity
                  style={styles.taskCheckbox}
                  onPress={() => handleToggleTodo(todo)}
                >
                  <Circle size={18} color={colors.textSubtle} />
                </TouchableOpacity>
                <View style={styles.taskContent}>
                  <Text style={styles.taskTitle} numberOfLines={1}>
                    {todo.title}
                  </Text>
                  <View style={styles.taskMeta}>
                    {todo.priority === 'urgent' && (
                      <Text style={[styles.priorityPill, { color: '#f43f5e' }]}>● Urgent</Text>
                    )}
                    {todo.priority === 'high' && (
                      <Text style={[styles.priorityPill, { color: '#fbbf24' }]}>● High</Text>
                    )}
                    {todo.dueDate && (
                      <Text style={styles.dueDateText}>
                        📅 {new Date(todo.dueDate).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                      </Text>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Reminders / Alarms Overview */}
        {reminders.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <Clock size={18} color="#0ea5e9" />
                <Text style={styles.sectionTitle}>Active Reminders</Text>
              </View>
              <TouchableOpacity onPress={() => navigation.navigate('Alarms')}>
                <Text style={styles.sectionLink}>View all</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.remindersBox}>
              {reminders.slice(0, 3).map((r) => (
                <View key={r._id} style={styles.reminderRow}>
                  <Text style={styles.reminderTitle} numberOfLines={1}>
                    {r.title}
                  </Text>
                  <Text style={styles.reminderTime}>
                    {r.time ? r.time : 'Scheduled'}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>

      {/* QUICK TASK MODAL */}
      <Modal visible={quickTaskModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Create New Task</Text>

            <TextInput
              style={styles.modalInput}
              placeholder="What do you need to achieve?"
              placeholderTextColor={colors.textSubtle}
              value={taskTitle}
              onChangeText={setTaskTitle}
              autoFocus
            />

            <Text style={styles.modalLabel}>Priority Severity</Text>
            <View style={styles.priorityRow}>
              {['low', 'medium', 'high', 'urgent'].map((p) => (
                <TouchableOpacity
                  key={p}
                  style={[
                    styles.priorityBtn,
                    taskPriority === p && styles.priorityBtnActive,
                  ]}
                  onPress={() => setTaskPriority(p)}
                >
                  <Text
                    style={[
                      styles.priorityBtnText,
                      taskPriority === p && styles.priorityBtnTextActive,
                    ]}
                  >
                    {p.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setQuickTaskModal(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveBtn, creatingTask && { opacity: 0.6 }]}
                onPress={handleCreateQuickTask}
                disabled={creatingTask}
              >
                {creatingTask ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveBtnText}>Add Task</Text>
                )}
              </TouchableOpacity>
            </View>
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
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  dateText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primaryLight,
    letterSpacing: 0.8,
  },
  welcomeText: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -0.5,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  notifBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#ef4444',
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  notifBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
  },
  scrollBody: {
    padding: 18,
    paddingBottom: 36,
  },
  heroCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  scorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  scorePillText: {
    color: '#fbbf24',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  streakText: {
    color: '#f59e0b',
    fontSize: 12,
    fontWeight: '700',
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginBottom: 12,
  },
  scoreNumber: {
    fontSize: 44,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -1,
  },
  scoreDenominator: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textSubtle,
  },
  heroFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
  },
  heroStats: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
  analyticsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  analyticsLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryLight,
  },
  quickActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  quickActionBtn: {
    alignItems: 'center',
    width: '23%',
  },
  actionIconBox: {
    width: 52,
    height: 52,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    textAlign: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    marginTop: 6,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  sectionLink: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryLight,
  },
  habitsScroll: {
    marginBottom: 22,
  },
  habitPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginRight: 10,
    gap: 8,
  },
  habitPillDone: {
    borderColor: 'rgba(16, 185, 129, 0.4)',
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
  },
  habitCheck: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  habitCheckDone: {},
  habitText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    maxWidth: 140,
  },
  habitTextDone: {
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  habitStreak: {
    fontSize: 11,
    fontWeight: '800',
    color: '#f59e0b',
  },
  tasksList: {
    gap: 10,
    marginBottom: 22,
  },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  taskCheckbox: {
    padding: 2,
  },
  taskContent: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  taskMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  priorityPill: {
    fontSize: 11,
    fontWeight: '800',
  },
  dueDateText: {
    fontSize: 11,
    color: colors.textSubtle,
    fontWeight: '600',
  },
  emptyCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSubtle,
    textAlign: 'center',
  },
  remindersBox: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
    gap: 8,
  },
  reminderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  reminderTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    flex: 1,
    marginRight: 10,
  },
  reminderTime: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0ea5e9',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 16,
  },
  modalInput: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 14,
    fontSize: 14,
    color: colors.text,
    fontWeight: '600',
    marginBottom: 16,
  },
  modalLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textMuted,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  priorityRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
  },
  priorityBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  priorityBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  priorityBtnText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textMuted,
  },
  priorityBtnTextActive: {
    color: '#ffffff',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textMuted,
  },
  saveBtn: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
  },
});
