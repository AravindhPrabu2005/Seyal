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
  Flame,
  CircleCheck,
  Circle,
  Plus,
  Trash,
  ChevronLeft,
  Calendar,
  Sparkles,
} from 'lucide-react-native';
import { api, unpack } from '../api';
import { colors } from '../theme/colors';

const CATEGORIES = ['Health', 'Focus', 'Fitness', 'Learning', 'Mindset'];

export default function HabitsScreen({ navigation }) {
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // New habit modal
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Focus');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchHabits();
  }, []);

  const fetchHabits = async () => {
    try {
      const res = await api.getHabits();
      setHabits(unpack(res));
    } catch (e) {
      console.warn('Fetch habits error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  const handleToggleHabit = async (habit) => {
    const completedDates = habit.completedDates || [];
    const isDone = completedDates.includes(todayStr);

    const nextDates = isDone
      ? completedDates.filter((d) => d !== todayStr)
      : [...completedDates, todayStr];

    const nextStreak = isDone ? Math.max(0, (habit.streak || 1) - 1) : (habit.streak || 0) + 1;

    setHabits(
      habits.map((h) =>
        h._id === habit._id ? { ...h, completedDates: nextDates, streak: nextStreak } : h
      )
    );

    try {
      await api.toggleHabitDate(habit._id, todayStr);
    } catch {
      fetchHabits();
    }
  };

  const handleDelete = (id) => {
    Alert.alert('Delete Habit', 'Are you sure you want to delete this habit routine?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setHabits(habits.filter((h) => h._id !== id));
          try {
            await api.deleteHabit(id);
          } catch {
            fetchHabits();
          }
        },
      },
    ]);
  };

  const handleCreate = async () => {
    if (!name.trim()) return;
    setCreating(true);
    try {
      const res = await api.createHabit({
        name: name.trim(),
        category,
        frequency: 'daily',
      });
      const created = res?.data || res;
      setHabits([created, ...habits]);
      setName('');
      setModalVisible(false);
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to create habit');
    } finally {
      setCreating(false);
    }
  };

  // Last 7 days helper
  const getLast7Days = () => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push({
        str: d.toISOString().slice(0, 10),
        dayName: d.toLocaleDateString('en-US', { weekday: 'narrow' }),
      });
    }
    return days;
  };

  const last7Days = getLast7Days();

  const renderHabitItem = ({ item }) => {
    const isDoneToday = (item.completedDates || []).includes(todayStr);

    return (
      <View style={styles.habitCard}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <View style={styles.categoryPill}>
              <Text style={styles.categoryText}>{item.category || 'General'}</Text>
            </View>
            <Text style={styles.habitName}>{item.name}</Text>
          </View>

          <View style={styles.streakBadge}>
            <Flame size={14} color="#f59e0b" />
            <Text style={styles.streakCount}>{item.streak || 0}d</Text>
          </View>
        </View>

        {/* 7-Day Matrix */}
        <View style={styles.daysMatrix}>
          {last7Days.map((d) => {
            const completed = (item.completedDates || []).includes(d.str);
            const isToday = d.str === todayStr;
            return (
              <View key={d.str} style={styles.dayCol}>
                <Text style={[styles.dayLabel, isToday && { color: colors.primaryLight, fontWeight: '800' }]}>
                  {d.dayName}
                </Text>
                <View
                  style={[
                    styles.dayIndicator,
                    completed && styles.dayIndicatorDone,
                    isToday && styles.dayIndicatorToday,
                  ]}
                >
                  {completed && <CircleCheck size={12} color="#10b981" />}
                </View>
              </View>
            );
          })}
        </View>

        {/* Card Footer with Check-in Button */}
        <View style={styles.cardFooter}>
          <TouchableOpacity
            style={[styles.checkinBtn, isDoneToday && styles.checkinBtnDone]}
            onPress={() => handleToggleHabit(item)}
          >
            {isDoneToday ? (
              <>
                <CircleCheck size={16} color="#10b981" />
                <Text style={styles.checkinTextDone}>Completed Today</Text>
              </>
            ) : (
              <>
                <Circle size={16} color={colors.textSubtle} />
                <Text style={styles.checkinText}>Check in for Today</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(item._id)}>
            <Trash size={16} color={colors.textSubtle} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {navigation?.canGoBack() && (
            <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
              <ChevronLeft size={22} color={colors.text} />
            </TouchableOpacity>
          )}
          <View>
            <Text style={styles.headerSub}>ROUTINES &amp; DISCIPLINE</Text>
            <Text style={styles.headerTitle}>Habit Tracker</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.addBtn} onPress={() => setModalVisible(true)}>
          <Plus size={18} color="#fff" />
          <Text style={styles.addBtnText}>New Habit</Text>
        </TouchableOpacity>
      </View>

      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={habits}
          keyExtractor={(item) => item._id}
          renderItem={renderHabitItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchHabits();
              }}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Flame size={36} color="#f59e0b" style={{ marginBottom: 12 }} />
              <Text style={styles.emptyTitle}>Build Positive Disciplines</Text>
              <Text style={styles.emptySubtitle}>
                Small daily disciplines repeated consistently lead to exponential achievement. Tap "+ New Habit" to begin!
              </Text>
            </View>
          }
        />
      )}

      {/* CREATE HABIT MODAL */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Build New Habit</Text>

            <TextInput
              style={styles.modalInput}
              placeholder="e.g. 45m Deep Work, Drink 2L water, Morning Run"
              placeholderTextColor={colors.textSubtle}
              value={name}
              onChangeText={setName}
              autoFocus
            />

            <Text style={styles.modalLabel}>Category</Text>
            <View style={styles.categoryRow}>
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.catBtn,
                    category === cat && styles.catBtnActive,
                  ]}
                  onPress={() => setCategory(cat)}
                >
                  <Text
                    style={[
                      styles.catBtnText,
                      category === cat && styles.catBtnTextActive,
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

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
                  <Text style={styles.saveBtnText}>Save Routine</Text>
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
    paddingHorizontal: 16,
    paddingTop: 54,
    paddingBottom: 16,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    padding: 4,
  },
  headerSub: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primaryLight,
    letterSpacing: 0.8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.text,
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
  listContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 12,
  },
  habitCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardHeaderLeft: {
    flex: 1,
    marginRight: 10,
  },
  categoryPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(99, 102, 241, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginBottom: 4,
  },
  categoryText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primaryLight,
  },
  habitName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  streakCount: {
    fontSize: 12,
    fontWeight: '900',
    color: '#f59e0b',
  },
  daysMatrix: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: 14,
    marginBottom: 12,
  },
  dayCol: {
    alignItems: 'center',
    gap: 6,
  },
  dayLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSubtle,
  },
  dayIndicator: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayIndicatorDone: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: '#10b981',
  },
  dayIndicatorToday: {
    borderWidth: 2,
    borderColor: colors.primary,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  checkinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  checkinBtnDone: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  checkinText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
  },
  checkinTextDone: {
    fontSize: 12,
    fontWeight: '800',
    color: '#10b981',
  },
  deleteBtn: {
    padding: 8,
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
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  catBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  catBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  catBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
  },
  catBtnTextActive: {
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
