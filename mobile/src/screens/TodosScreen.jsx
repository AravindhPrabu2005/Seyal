import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  Modal,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {
  SquareCheck,
  CircleCheck,
  Circle,
  Star,
  Trash2,
  Plus,
  Sun,
  Clock,
  Calendar,
  X,
  Check,
  Sparkles,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { api, unpack } from '../api';
import { colors } from '../theme/colors';

const SMART_FILTERS = [
  { id: 'all', label: 'All Tasks' },
  { id: 'myDay', label: '☀️ My Day' },
  { id: 'important', label: '⭐ Starred' },
  { id: 'pending', label: '⏳ To Do' },
  { id: 'completed', label: '✅ Done' },
];

const PRIORITIES = [
  { id: 'low', label: 'Low', color: '#94a3b8' },
  { id: 'medium', label: 'Medium', color: '#6366f1' },
  { id: 'high', label: 'High', color: '#f59e0b' },
  { id: 'urgent', label: 'Urgent', color: '#ef4444' },
];

export default function TodosScreen() {
  const [todos, setTodos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all');

  // Quick bottom task input
  const [quickTitle, setQuickTitle] = useState('');
  const [quickAdding, setQuickAdding] = useState(false);

  // New todo detailed modal
  const [modalVisible, setModalVisible] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newPriority, setNewPriority] = useState('medium');
  const [isMyDay, setIsMyDay] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchTodos();
  }, []);

  const fetchTodos = async () => {
    try {
      const res = await api.getTodos();
      setTodos(unpack(res));
    } catch (e) {
      console.warn('Fetch todos error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleToggle = async (todo) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const updated = todos.map((t) =>
      t._id === todo._id ? { ...t, completed: !t.completed } : t
    );
    setTodos(updated);
    try {
      await api.toggleTodo(todo._id);
    } catch {
      fetchTodos();
    }
  };

  const handleToggleStar = async (todo) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const updated = todos.map((t) =>
      t._id === todo._id ? { ...t, isStarred: !t.isStarred } : t
    );
    setTodos(updated);
    try {
      await api.toggleTodoStar(todo._id);
    } catch {
      fetchTodos();
    }
  };

  const handleToggleMyDay = async (todo) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const updated = todos.map((t) =>
      t._id === todo._id ? { ...t, isMyDay: !t.isMyDay } : t
    );
    setTodos(updated);
    try {
      await api.toggleTodoMyDay(todo._id);
    } catch {
      fetchTodos();
    }
  };

  const handleDelete = (id) => {
    Alert.alert('Delete Task', 'Are you sure you want to delete this task?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
          setTodos(todos.filter((t) => t._id !== id));
          try {
            await api.deleteTodo(id);
          } catch {
            fetchTodos();
          }
        },
      },
    ]);
  };

  // Quick 1-tap add from bottom input
  const handleQuickAdd = async () => {
    if (!quickTitle.trim()) return;
    setQuickAdding(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

    try {
      const res = await api.createTodo({
        title: quickTitle.trim(),
        priority: 'medium',
        myDay: activeFilter === 'myDay',
      });
      const created = unpack(res, res);
      setTodos([created, ...todos]);
      setQuickTitle('');
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not create task');
    } finally {
      setQuickAdding(false);
    }
  };

  const handleDetailedCreate = async () => {
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const res = await api.createTodo({
        title: newTitle.trim(),
        notes: newNotes.trim(),
        priority: newPriority,
        myDay: isMyDay,
      });
      const created = unpack(res, res);
      setTodos([created, ...todos]);
      setNewTitle('');
      setNewNotes('');
      setIsMyDay(false);
      setModalVisible(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not create task');
    } finally {
      setCreating(false);
    }
  };

  const filteredTodos = todos.filter((todo) => {
    if (activeFilter === 'myDay') return todo.isMyDay;
    if (activeFilter === 'important') return todo.isStarred;
    if (activeFilter === 'pending') return !todo.completed;
    if (activeFilter === 'completed') return todo.completed;
    return true;
  });

  const stats = useMemo(() => {
    const total = todos.length;
    const completed = todos.filter((t) => t.completed).length;
    const pending = total - completed;
    const myDay = todos.filter((t) => t.isMyDay && !t.completed).length;
    const starred = todos.filter((t) => t.isStarred && !t.completed).length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, pending, myDay, starred, percent };
  }, [todos]);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* 1. TOP HEADER */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerSubtitle}>TASKS & PRODUCTIVITY</Text>
          <Text style={styles.headerTitle}>To-Do Workspace</Text>
        </View>

        <TouchableOpacity
          style={styles.addButton}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setModalVisible(true);
          }}
        >
          <Plus size={18} color="#ffffff" strokeWidth={2.4} />
          <Text style={styles.addButtonText}>New</Text>
        </TouchableOpacity>
      </View>

      {/* 2. STATS BANNER (PWA PARITY) */}
      <View style={styles.statsBanner}>
        <View style={styles.statCol}>
          <Text style={styles.statVal}>{stats.total}</Text>
          <Text style={styles.statLbl}>Total</Text>
        </View>

        <View style={styles.statDivider} />

        <View style={styles.statCol}>
          <Text style={[styles.statVal, { color: '#818cf8' }]}>{stats.pending}</Text>
          <Text style={styles.statLbl}>Pending</Text>
        </View>

        <View style={styles.statDivider} />

        <View style={styles.statCol}>
          <Text style={[styles.statVal, { color: '#10b981' }]}>{stats.completed}</Text>
          <Text style={styles.statLbl}>Done</Text>
        </View>

        <View style={styles.statDivider} />

        <View style={styles.statCol}>
          <Text style={[styles.statVal, { color: '#f59e0b' }]}>{stats.percent}%</Text>
          <Text style={styles.statLbl}>Rate</Text>
        </View>
      </View>

      {/* 3. SMART FILTER CHIPS */}
      <View style={styles.filtersWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {SMART_FILTERS.map((item) => {
            const active = activeFilter === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setActiveFilter(item.id);
                }}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* 4. TASK LIST */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primaryLight} />
        </View>
      ) : (
        <FlatList
          data={filteredTodos}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchTodos();
              }}
              tintColor={colors.primaryLight}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <SquareCheck size={42} color={colors.textSubtle} strokeWidth={1.5} />
              <Text style={styles.emptyTitle}>All Caught Up!</Text>
              <Text style={styles.emptySub}>
                No tasks under this filter. Add one using the bottom input below.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isDone = !!item.completed;
            const prioInfo = PRIORITIES.find((p) => p.id === item.priority) || PRIORITIES[1];

            return (
              <View style={[styles.todoCard, isDone && styles.todoCardDone]}>
                <TouchableOpacity
                  style={styles.checkBtn}
                  onPress={() => handleToggle(item)}
                >
                  {isDone ? (
                    <CircleCheck size={22} color="#10b981" strokeWidth={2.4} />
                  ) : (
                    <Circle size={22} color={colors.textSubtle} strokeWidth={1.8} />
                  )}
                </TouchableOpacity>

                <View style={styles.todoBody}>
                  <Text style={[styles.todoTitle, isDone && styles.todoTitleDone]}>
                    {item.title}
                  </Text>

                  {item.notes ? (
                    <Text style={styles.todoNotes} numberOfLines={1}>{item.notes}</Text>
                  ) : null}

                  <View style={styles.todoMetaRow}>
                    <View style={[styles.priorityBadge, { backgroundColor: `${prioInfo.color}20` }]}>
                      <Text style={[styles.priorityText, { color: prioInfo.color }]}>
                        {prioInfo.label.toUpperCase()}
                      </Text>
                    </View>

                    {item.isMyDay && (
                      <View style={[styles.priorityBadge, { backgroundColor: 'rgba(245, 158, 11, 0.12)' }]}>
                        <Text style={[styles.priorityText, { color: '#f59e0b' }]}>☀️ My Day</Text>
                      </View>
                    )}

                    {item.dueDate && (
                      <View style={styles.dueBadge}>
                        <Clock size={10} color={colors.textMuted} />
                        <Text style={styles.dueText}>
                          {new Date(item.dueDate).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>

                <View style={styles.todoActions}>
                  <TouchableOpacity
                    style={styles.actionIconBtn}
                    onPress={() => handleToggleStar(item)}
                  >
                    <Star
                      size={18}
                      color={item.isStarred ? '#f59e0b' : colors.textSubtle}
                      fill={item.isStarred ? '#f59e0b' : 'transparent'}
                    />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.actionIconBtn}
                    onPress={() => handleDelete(item._id)}
                  >
                    <Trash2 size={16} color={colors.textSubtle} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      )}

      {/* 5. INLINE BOTTOM QUICK ADD INPUT (PWA PARITY) */}
      <View style={styles.quickAddBar}>
        <TextInput
          style={styles.quickAddInput}
          placeholder="Add a task quickly... (press + to add)"
          placeholderTextColor={colors.textSubtle}
          value={quickTitle}
          onChangeText={setQuickTitle}
          onSubmitEditing={handleQuickAdd}
          returnKeyType="done"
        />

        <TouchableOpacity
          style={[styles.quickAddBtn, !quickTitle.trim() && { opacity: 0.5 }]}
          disabled={!quickTitle.trim() || quickAdding}
          onPress={handleQuickAdd}
        >
          {quickAdding ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Plus size={18} color="#ffffff" strokeWidth={2.4} />
          )}
        </TouchableOpacity>
      </View>

      {/* 6. DETAILED TASK CREATION MODAL */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHandle} />

            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={styles.modalIconWrap}>
                  <SquareCheck size={18} color="#818cf8" />
                </View>
                <Text style={styles.modalTitle}>New Task Details</Text>
              </View>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.modalCloseBtn}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalScroll}>
              <Text style={styles.inputLabel}>Task Title *</Text>
              <TextInput
                style={styles.textInput}
                placeholder="What needs to be done?"
                placeholderTextColor={colors.textSubtle}
                value={newTitle}
                onChangeText={setNewTitle}
              />

              <Text style={[styles.inputLabel, { marginTop: 14 }]}>Priority</Text>
              <View style={styles.selectorRow}>
                {PRIORITIES.map((p) => {
                  const isSelected = newPriority === p.id;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={[
                        styles.selectorChip,
                        isSelected && { borderColor: p.color, backgroundColor: `${p.color}18` },
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setNewPriority(p.id);
                      }}
                    >
                      <Text style={[styles.selectorChipText, isSelected && { color: p.color, fontWeight: '700' }]}>
                        {p.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                style={[styles.myDayToggle, isMyDay && styles.myDayToggleActive]}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setIsMyDay(!isMyDay);
                }}
              >
                <Sun size={16} color={isMyDay ? '#f59e0b' : colors.textMuted} />
                <Text style={[styles.myDayText, isMyDay && { color: '#f59e0b', fontWeight: '700' }]}>
                  {isMyDay ? 'Added to My Day' : 'Add to My Day'}
                </Text>
              </TouchableOpacity>

              <Text style={[styles.inputLabel, { marginTop: 14 }]}>Notes (Optional)</Text>
              <TextInput
                style={[styles.textInput, { height: 80, textAlignVertical: 'top' }]}
                placeholder="Add subtasks, links or context..."
                placeholderTextColor={colors.textSubtle}
                multiline
                numberOfLines={3}
                value={newNotes}
                onChangeText={setNewNotes}
              />

              <TouchableOpacity
                style={[styles.saveButton, creating && { opacity: 0.7 }]}
                disabled={creating}
                onPress={handleDetailedCreate}
              >
                {creating ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <>
                    <Check size={18} color="#ffffff" strokeWidth={2.4} />
                    <Text style={styles.saveButtonText}>Create Task</Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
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
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSubtitle: {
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
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
  },
  addButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  statsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: '#18181b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#27272a',
    paddingVertical: 10,
  },
  statCol: {
    alignItems: 'center',
  },
  statVal: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  statLbl: {
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '600',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#27272a',
  },
  filtersWrapper: {
    marginBottom: 8,
  },
  filterScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
  filterChipTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 10,
  },
  todoCard: {
    backgroundColor: '#18181b',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  todoCardDone: {
    opacity: 0.55,
  },
  checkBtn: {
    padding: 2,
  },
  todoBody: {
    flex: 1,
  },
  todoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    lineHeight: 19,
  },
  todoTitleDone: {
    textDecorationLine: 'line-through',
    color: colors.textSubtle,
  },
  todoNotes: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  todoMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  priorityBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  priorityText: {
    fontSize: 9,
    fontWeight: '800',
  },
  dueBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#202024',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  dueText: {
    fontSize: 9,
    color: colors.textMuted,
    fontWeight: '600',
  },
  todoActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionIconBtn: {
    padding: 4,
  },
  quickAddBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#121215',
    borderTopWidth: 1,
    borderTopColor: '#27272a',
  },
  quickAddInput: {
    flex: 1,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
    color: colors.text,
  },
  quickAddBtn: {
    backgroundColor: colors.primary,
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  emptySub: {
    fontSize: 12,
    color: colors.textSubtle,
    textAlign: 'center',
    maxWidth: 240,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#121215',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: '#27272a',
    maxHeight: '88%',
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  modalHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#3f3f46',
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#222226',
  },
  modalIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalScroll: {
    paddingTop: 14,
    paddingBottom: 24,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
    color: colors.text,
  },
  selectorRow: {
    flexDirection: 'row',
    gap: 8,
  },
  selectorChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    alignItems: 'center',
  },
  selectorChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
  myDayToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  myDayToggleActive: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  myDayText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
  },
  saveButton: {
    marginTop: 20,
    backgroundColor: colors.primary,
    borderRadius: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },
});
