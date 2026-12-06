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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  SquareCheck,
  CircleCheck,
  Circle,
  Star,
  Trash2,
  Plus,
  Sun,
  Clock,
  X,
  Check,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { api, unpack } from '../api';
import { useTheme } from '../context/ThemeContext';
import { useNavigationDrawer } from '../context/NavigationDrawerContext';
import { Topbar } from '../components/Topbar';

const SMART_FILTERS = [
  { id: 'all', label: 'All Tasks' },
  { id: 'myDay', label: '☀️ My Day' },
  { id: 'important', label: '⭐ Starred' },
  { id: 'pending', label: '⏳ To Do' },
  { id: 'completed', label: '✅ Done' },
];

const PRIORITIES = [
  { id: 'low', label: 'Low', color: '#64748b' },
  { id: 'medium', label: 'Medium', color: '#6366f1' },
  { id: 'high', label: 'High', color: '#f59e0b' },
  { id: 'urgent', label: 'Urgent', color: '#ef4444' },
];

export default function TodosScreen() {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const { refreshCounts } = useNavigationDrawer();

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
      refreshCounts();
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
      refreshCounts();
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
            refreshCounts();
          } catch {
            fetchTodos();
          }
        },
      },
    ]);
  };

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
      refreshCounts();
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
      refreshCounts();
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
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, pending, percent };
  }, [todos]);

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: palette.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Topbar title="To-Do" />

      {/* HEADER */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.headerSubtitle, { color: palette.primary }]}>
            TASKS &amp; PRODUCTIVITY
          </Text>
          <Text style={[styles.headerTitle, { color: palette.text }]}>To-Do Workspace</Text>
        </View>

        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: palette.primary }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setModalVisible(true);
          }}
        >
          <Plus size={17} color="#ffffff" strokeWidth={2.4} />
          <Text style={styles.addButtonText}>New</Text>
        </TouchableOpacity>
      </View>

      {/* STATS BANNER */}
      <View
        style={[
          styles.statsBanner,
          { backgroundColor: palette.card, borderColor: palette.border },
        ]}
      >
        <View style={styles.statCol}>
          <Text style={[styles.statVal, { color: palette.text }]}>{stats.total}</Text>
          <Text style={[styles.statLbl, { color: palette.textMuted }]}>Total</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
        <View style={styles.statCol}>
          <Text style={[styles.statVal, { color: palette.primary }]}>{stats.pending}</Text>
          <Text style={[styles.statLbl, { color: palette.textMuted }]}>Pending</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
        <View style={styles.statCol}>
          <Text style={[styles.statVal, { color: '#10b981' }]}>{stats.completed}</Text>
          <Text style={[styles.statLbl, { color: palette.textMuted }]}>Done</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
        <View style={styles.statCol}>
          <Text style={[styles.statVal, { color: '#f59e0b' }]}>{stats.percent}%</Text>
          <Text style={[styles.statLbl, { color: palette.textMuted }]}>Rate</Text>
        </View>
      </View>

      {/* SMART FILTER CHIPS */}
      <View style={styles.filtersWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {SMART_FILTERS.map((item) => {
            const active = activeFilter === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setActiveFilter(item.id);
                }}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? palette.primary : palette.surface,
                    borderColor: active ? palette.primary : palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    { color: active ? '#ffffff' : palette.textMuted },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* TASK LIST */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={palette.primary} />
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
              tintColor={palette.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <SquareCheck size={40} color={palette.textSubtle} strokeWidth={1.5} />
              <Text style={[styles.emptyTitle, { color: palette.text }]}>All Caught Up!</Text>
              <Text style={[styles.emptySub, { color: palette.textMuted }]}>
                No tasks under this filter. Add one using the quick input below.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isDone = !!item.completed;
            const prioInfo = PRIORITIES.find((p) => p.id === item.priority) || PRIORITIES[1];

            return (
              <View
                style={[
                  styles.todoCard,
                  { backgroundColor: palette.card, borderColor: palette.border },
                  isDone && { opacity: 0.55 },
                ]}
              >
                <TouchableOpacity style={styles.checkBtn} onPress={() => handleToggle(item)}>
                  {isDone ? (
                    <CircleCheck size={22} color="#10b981" strokeWidth={2.4} />
                  ) : (
                    <Circle size={22} color={palette.textSubtle} strokeWidth={1.8} />
                  )}
                </TouchableOpacity>

                <View style={styles.todoBody}>
                  <Text
                    style={[
                      styles.todoTitle,
                      { color: palette.text },
                      isDone && { textDecorationLine: 'line-through', color: palette.textSubtle },
                    ]}
                  >
                    {item.title}
                  </Text>

                  {item.notes ? (
                    <Text style={[styles.todoNotes, { color: palette.textMuted }]} numberOfLines={1}>
                      {item.notes}
                    </Text>
                  ) : null}

                  <View style={styles.todoMetaRow}>
                    <View style={[styles.priorityBadge, { backgroundColor: `${prioInfo.color}20` }]}>
                      <Text style={[styles.priorityText, { color: prioInfo.color }]}>
                        {prioInfo.label.toUpperCase()}
                      </Text>
                    </View>

                    {item.isMyDay && (
                      <View
                        style={[
                          styles.priorityBadge,
                          { backgroundColor: 'rgba(245, 158, 11, 0.14)' },
                        ]}
                      >
                        <Text style={[styles.priorityText, { color: '#d97706' }]}>☀️ My Day</Text>
                      </View>
                    )}

                    {item.dueDate && (
                      <View style={[styles.dueBadge, { backgroundColor: palette.surfaceAlt }]}>
                        <Clock size={10} color={palette.textMuted} />
                        <Text style={[styles.dueText, { color: palette.textMuted }]}>
                          {new Date(item.dueDate).toLocaleDateString([], {
                            month: 'short',
                            day: 'numeric',
                          })}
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
                      color={item.isStarred ? '#f59e0b' : palette.textSubtle}
                      fill={item.isStarred ? '#f59e0b' : 'transparent'}
                    />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.actionIconBtn}
                    onPress={() => handleDelete(item._id)}
                  >
                    <Trash2 size={16} color={palette.textSubtle} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      )}

      {/* INLINE BOTTOM QUICK ADD INPUT */}
      <View
        style={[
          styles.quickAddBar,
          { backgroundColor: palette.surface, borderTopColor: palette.border },
        ]}
      >
        <TextInput
          style={[
            styles.quickAddInput,
            {
              backgroundColor: palette.inputBg,
              borderColor: palette.border,
              color: palette.text,
            },
          ]}
          placeholder="Add a task quickly..."
          placeholderTextColor={palette.textSubtle}
          value={quickTitle}
          onChangeText={setQuickTitle}
          onSubmitEditing={handleQuickAdd}
          returnKeyType="done"
        />

        <TouchableOpacity
          style={[
            styles.quickAddBtn,
            { backgroundColor: palette.primary },
            !quickTitle.trim() && { opacity: 0.5 },
          ]}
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

      {/* DETAILED TASK CREATION MODAL */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: palette.backdrop }]}>
          <View
            style={[
              styles.modalContainer,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                paddingBottom: Math.max(insets.bottom, 20) + 10,
              },
            ]}
          >
            <View style={[styles.modalHandle, { backgroundColor: palette.borderLight }]} />

            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={[styles.modalIconWrap, { backgroundColor: palette.primaryMuted }]}>
                  <SquareCheck size={18} color={palette.primary} />
                </View>
                <Text style={[styles.modalTitle, { color: palette.text }]}>New Task Details</Text>
              </View>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.modalCloseBtn}>
                <X size={20} color={palette.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalScroll}>
              <Text style={[styles.inputLabel, { color: palette.textMuted }]}>Task Title *</Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: palette.inputBg,
                    borderColor: palette.border,
                    color: palette.text,
                  },
                ]}
                placeholder="What needs to be done?"
                placeholderTextColor={palette.textSubtle}
                value={newTitle}
                onChangeText={setNewTitle}
              />

              <Text style={[styles.inputLabel, { color: palette.textMuted, marginTop: 14 }]}>
                Priority
              </Text>
              <View style={styles.selectorRow}>
                {PRIORITIES.map((p) => {
                  const isSelected = newPriority === p.id;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={[
                        styles.selectorChip,
                        {
                          backgroundColor: isSelected ? `${p.color}18` : palette.inputBg,
                          borderColor: isSelected ? p.color : palette.border,
                        },
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setNewPriority(p.id);
                      }}
                    >
                      <Text
                        style={[
                          styles.selectorChipText,
                          { color: isSelected ? p.color : palette.textMuted },
                        ]}
                      >
                        {p.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                style={[
                  styles.myDayToggle,
                  {
                    backgroundColor: isMyDay ? 'rgba(245, 158, 11, 0.14)' : palette.inputBg,
                    borderColor: isMyDay ? 'rgba(245, 158, 11, 0.35)' : palette.border,
                  },
                ]}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setIsMyDay(!isMyDay);
                }}
              >
                <Sun size={16} color={isMyDay ? '#f59e0b' : palette.textMuted} />
                <Text
                  style={[
                    styles.myDayText,
                    { color: isMyDay ? '#d97706' : palette.textMuted },
                  ]}
                >
                  {isMyDay ? 'Added to My Day' : 'Add to My Day'}
                </Text>
              </TouchableOpacity>

              <Text style={[styles.inputLabel, { color: palette.textMuted, marginTop: 14 }]}>
                Notes (Optional)
              </Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    height: 80,
                    textAlignVertical: 'top',
                    backgroundColor: palette.inputBg,
                    borderColor: palette.border,
                    color: palette.text,
                  },
                ]}
                placeholder="Add subtasks, links or context..."
                placeholderTextColor={palette.textSubtle}
                multiline
                numberOfLines={3}
                value={newNotes}
                onChangeText={setNewNotes}
              />

              <TouchableOpacity
                style={[
                  styles.saveButton,
                  { backgroundColor: palette.primary },
                  creating && { opacity: 0.7 },
                ]}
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
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSubtitle: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  headerTitle: { fontSize: 22, fontWeight: '900', letterSpacing: -0.4 },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addButtonText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  statsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 10,
  },
  statCol: { alignItems: 'center' },
  statVal: { fontSize: 16, fontWeight: '800' },
  statLbl: { fontSize: 10, fontWeight: '600', marginTop: 2 },
  statDivider: { width: 1, height: 24 },
  filtersWrapper: { marginBottom: 8 },
  filterScroll: { paddingHorizontal: 16, gap: 8 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 11,
    borderWidth: 1,
  },
  filterChipText: { fontSize: 12, fontWeight: '700' },
  listContent: { paddingHorizontal: 16, paddingBottom: 20, gap: 10 },
  todoCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkBtn: { padding: 2 },
  todoBody: { flex: 1 },
  todoTitle: { fontSize: 14, fontWeight: '700', lineHeight: 19 },
  todoNotes: { fontSize: 11, marginTop: 2 },
  todoMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  priorityBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  priorityText: { fontSize: 9, fontWeight: '800' },
  dueBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  dueText: { fontSize: 9, fontWeight: '600' },
  todoActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actionIconBtn: { padding: 4 },
  quickAddBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  quickAddInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 9,
    fontSize: 13,
  },
  quickAddBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800' },
  emptySub: { fontSize: 12, textAlign: 'center', maxWidth: 240 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContainer: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    maxHeight: '88%',
    paddingHorizontal: 20,
  },
  modalHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  modalIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: { fontSize: 16, fontWeight: '800' },
  modalCloseBtn: { padding: 4 },
  modalScroll: { paddingTop: 14, paddingBottom: 20 },
  inputLabel: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
  textInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
  },
  selectorRow: { flexDirection: 'row', gap: 8 },
  selectorChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
  },
  selectorChipText: { fontSize: 12, fontWeight: '700' },
  myDayToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  myDayText: { fontSize: 13, fontWeight: '700' },
  saveButton: {
    marginTop: 18,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveButtonText: { fontSize: 14, fontWeight: '800', color: '#ffffff' },
});
