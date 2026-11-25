import React, { useState, useEffect } from 'react';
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
} from 'react-native';
import {
  SquareCheck,
  Square,
  Star,
  Trash,
  Plus,
  Sun,
  Clock,
  CircleCheck,
  Circle,
  Tag,
} from 'lucide-react-native';
import { api, unpack } from '../api';
import { colors } from '../theme/colors';

const SMART_FILTERS = [
  { id: 'all', label: 'All Tasks' },
  { id: 'myDay', label: '☀️ My Day' },
  { id: 'important', label: '⭐ Starred' },
  { id: 'pending', label: '⏳ To Do' },
  { id: 'completed', label: '✅ Done' },
];

export default function TodosScreen() {
  const [todos, setTodos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all');

  // New todo modal
  const [modalVisible, setModalVisible] = useState(false);
  const [newTitle, setNewTitle] = useState('');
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

  const handleCreate = async () => {
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const res = await api.createTodo({
        title: newTitle.trim(),
        priority: newPriority,
        myDay: isMyDay,
      });
      const created = res?.data || res;
      setTodos([created, ...todos]);
      setNewTitle('');
      setIsMyDay(false);
      setModalVisible(false);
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

  const counts = {
    all: todos.length,
    myDay: todos.filter((t) => t.isMyDay).length,
    important: todos.filter((t) => t.isStarred).length,
    pending: todos.filter((t) => !t.completed).length,
    completed: todos.filter((t) => t.completed).length,
  };

  const renderTodoItem = ({ item }) => {
    const isDone = !!item.completed;
    return (
      <View style={[styles.todoCard, isDone && styles.todoCardDone]}>
        <TouchableOpacity style={styles.checkBtn} onPress={() => handleToggle(item)}>
          {isDone ? (
            <CircleCheck size={20} color="#10b981" />
          ) : (
            <Circle size={20} color={colors.textSubtle} />
          )}
        </TouchableOpacity>

        <View style={styles.todoBody}>
          <Text style={[styles.todoTitle, isDone && styles.todoTitleDone]}>
            {item.title}
          </Text>

          <View style={styles.todoMetaRow}>
            {item.priority === 'urgent' && (
              <View style={[styles.priorityBadge, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}>
                <Text style={[styles.priorityText, { color: '#ef4444' }]}>URGENT</Text>
              </View>
            )}
            {item.priority === 'high' && (
              <View style={[styles.priorityBadge, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                <Text style={[styles.priorityText, { color: '#f59e0b' }]}>HIGH</Text>
              </View>
            )}
            {item.priority === 'medium' && (
              <View style={[styles.priorityBadge, { backgroundColor: 'rgba(99, 102, 241, 0.15)' }]}>
                <Text style={[styles.priorityText, { color: '#818cf8' }]}>MEDIUM</Text>
              </View>
            )}
            {item.isMyDay && (
              <View style={[styles.priorityBadge, { backgroundColor: 'rgba(245, 158, 11, 0.12)' }]}>
                <Text style={[styles.priorityText, { color: '#f59e0b' }]}>☀️ My Day</Text>
              </View>
            )}
            {item.dueDate && (
              <Text style={styles.dateText}>
                📅 {new Date(item.dueDate).toLocaleDateString([], { month: 'short', day: 'numeric' })}
              </Text>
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
            <Trash size={16} color={colors.textSubtle} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerSub}>PERSONAL WORKSPACE</Text>
          <Text style={styles.headerTitle}>Tasks &amp; To-Do</Text>
        </View>

        <TouchableOpacity style={styles.addBtn} onPress={() => setModalVisible(true)}>
          <Plus size={18} color="#fff" />
          <Text style={styles.addBtnText}>New Task</Text>
        </TouchableOpacity>
      </View>

      {/* Smart Filters Bar */}
      <View style={styles.filtersWrapper}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={SMART_FILTERS}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 16 }}
          renderItem={({ item }) => {
            const active = activeFilter === item.id;
            return (
              <TouchableOpacity
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setActiveFilter(item.id)}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {item.label}
                </Text>
                <View
                  style={[
                    styles.filterBadge,
                    active && { backgroundColor: 'rgba(255,255,255,0.2)' },
                  ]}
                >
                  <Text style={[styles.filterBadgeText, active && { color: '#fff' }]}>
                    {counts[item.id]}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* Task List */}
      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filteredTodos}
          keyExtractor={(item) => item._id}
          renderItem={renderTodoItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchTodos();
              }}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <SquareCheck size={36} color={colors.textSubtle} style={{ marginBottom: 12 }} />
              <Text style={styles.emptyTitle}>No tasks found</Text>
              <Text style={styles.emptySubtitle}>
                {activeFilter === 'myDay'
                  ? 'Add tasks to your day to stay focused on what matters today.'
                  : activeFilter === 'important'
                  ? 'Star high-priority tasks to review them here.'
                  : 'Tap "+ New Task" above to add your first actionable item!'}
              </Text>
            </View>
          }
        />
      )}

      {/* CREATE TASK MODAL */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Create New Task</Text>

            <TextInput
              style={styles.modalInput}
              placeholder="What do you need to do?"
              placeholderTextColor={colors.textSubtle}
              value={newTitle}
              onChangeText={setNewTitle}
              autoFocus
            />

            <Text style={styles.modalLabel}>Priority</Text>
            <View style={styles.priorityRow}>
              {['low', 'medium', 'high', 'urgent'].map((p) => (
                <TouchableOpacity
                  key={p}
                  style={[
                    styles.priorityBtn,
                    newPriority === p && styles.priorityBtnActive,
                  ]}
                  onPress={() => setNewPriority(p)}
                >
                  <Text
                    style={[
                      styles.priorityBtnText,
                      newPriority === p && styles.priorityBtnTextActive,
                    ]}
                  >
                    {p.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={[styles.myDayToggle, isMyDay && styles.myDayToggleActive]}
              onPress={() => setIsMyDay(!isMyDay)}
            >
              <Sun size={18} color={isMyDay ? '#f59e0b' : colors.textSubtle} />
              <Text style={[styles.myDayText, isMyDay && { color: '#f59e0b' }]}>
                Add to My Day (Daily Focus)
              </Text>
            </TouchableOpacity>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveBtn, creating && { opacity: 0.6 }]}
                onPress={handleCreate}
                disabled={creating}
              >
                {creating ? (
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
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 54,
    paddingBottom: 14,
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
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
  },
  addBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  filtersWrapper: {
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    marginRight: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
  },
  filterChipTextActive: {
    color: '#ffffff',
  },
  filterBadge: {
    backgroundColor: colors.border,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
  },
  filterBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textSubtle,
  },
  listContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 10,
  },
  todoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  todoCardDone: {
    opacity: 0.6,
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
    marginBottom: 4,
  },
  todoTitleDone: {
    textDecorationLine: 'line-through',
    color: colors.textMuted,
  },
  todoMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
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
  dateText: {
    fontSize: 11,
    color: colors.textSubtle,
    fontWeight: '600',
  },
  todoActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionIconBtn: {
    padding: 6,
  },
  emptyCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 30,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: colors.textSubtle,
    textAlign: 'center',
    lineHeight: 18,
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
    fontSize: 11,
    fontWeight: '800',
    color: colors.textMuted,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  priorityRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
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
  myDayToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
  },
  myDayToggleActive: {
    borderColor: '#f59e0b',
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
  },
  myDayText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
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
