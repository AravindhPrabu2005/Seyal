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
} from 'react-native';
import {
  Flame,
  CircleCheck,
  Circle,
  Plus,
  Trash2,
  Calendar,
  Sparkles,
  Trophy,
  X,
  Check,
  RotateCcw,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { api, unpack } from '../api';
import { colors } from '../theme/colors';

const CATEGORIES = ['Health', 'Focus', 'Fitness', 'Learning', 'Mindset', 'Personal'];
const PRESET_COLORS = ['#10b981', '#6366f1', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6'];

const DAY_OPTIONS = [
  { day: 1, label: 'Mon', short: 'M' },
  { day: 2, label: 'Tue', short: 'T' },
  { day: 3, label: 'Wed', short: 'W' },
  { day: 4, label: 'Thu', short: 'T' },
  { day: 5, label: 'Fri', short: 'F' },
  { day: 6, label: 'Sat', short: 'S' },
  { day: 0, label: 'Sun', short: 'S' },
];

const getISOWeekKey = (date) => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
};

export default function HabitsScreen({ navigation }) {
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeCadenceFilter, setActiveCadenceFilter] = useState('all');

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState('daily');
  const [customDays, setCustomDays] = useState([1, 2, 3, 4, 5, 6, 0]);
  const [category, setCategory] = useState('Health');
  const [color, setColor] = useState('#10b981');
  const [saving, setSaving] = useState(false);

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

  const openCreateModal = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setEditingHabit(null);
    setName('');
    setDescription('');
    setFrequency('daily');
    setCustomDays([1, 2, 3, 4, 5, 6, 0]);
    setCategory('Health');
    setColor('#10b981');
    setModalVisible(true);
  };

  const openEditModal = (h) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setEditingHabit(h);
    setName(h.name || '');
    setDescription(h.description || '');
    setFrequency(h.frequency || 'daily');
    setCustomDays(h.customDays || [1, 2, 3, 4, 5, 6, 0]);
    setCategory(h.category || 'Health');
    setColor(h.color || '#10b981');
    setModalVisible(true);
  };

  const toggleCustomDay = (dayNum) => {
    Haptics.selectionAsync().catch(() => {});
    if (customDays.includes(dayNum)) {
      if (customDays.length <= 1) {
        Alert.alert('Notice', 'A habit must be scheduled for at least 1 day per week.');
        return;
      }
      setCustomDays(customDays.filter((d) => d !== dayNum));
    } else {
      setCustomDays([...customDays, dayNum]);
    }
  };

  const handleSaveHabit = async () => {
    if (!name.trim()) {
      Alert.alert('Required', 'Please enter a habit routine name.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        frequency,
        customDays: frequency === 'custom' ? customDays : [1, 2, 3, 4, 5, 6, 0],
        category,
        color,
      };

      if (editingHabit) {
        const res = await api.updateHabit(editingHabit._id, payload);
        const updated = unpack(res, res);
        setHabits((prev) =>
          prev.map((h) => (h._id === editingHabit._id ? { ...h, ...updated } : h))
        );
      } else {
        const res = await api.createHabit(payload);
        const created = unpack(res, res);
        setHabits((prev) => [created, ...prev]);
      }

      setModalVisible(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to save habit');
    } finally {
      setSaving(false);
    }
  };

  // Instant optimistic toggle with Haptics
  const handleToggleSlot = async (habit, slotKey) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

    const completedDates = habit.completedDates || [];
    const isDone = completedDates.includes(slotKey);

    const nextDates = isDone
      ? completedDates.filter((d) => d !== slotKey)
      : [...completedDates, slotKey];

    const currentStreak = habit.streak || 0;
    const nextStreak = isDone ? Math.max(0, currentStreak - 1) : currentStreak + 1;

    setHabits((prev) =>
      prev.map((h) =>
        h._id === habit._id ? { ...h, completedDates: nextDates, streak: nextStreak } : h
      )
    );

    try {
      await api.toggleHabitDate(habit._id, slotKey);
    } catch {
      fetchHabits();
    }
  };

  const handleDelete = (id) => {
    Alert.alert('Delete Habit', 'Are you sure you want to remove this habit routine?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
          setHabits((prev) => prev.filter((h) => h._id !== id));
          try {
            await api.deleteHabit(id);
          } catch {
            fetchHabits();
          }
        },
      },
    ]);
  };

  // Compute tracking slots based on cadence and selected days
  const getTrackingSlotsForHabit = (habit) => {
    const freq = habit.frequency || 'daily';

    // 1. Monthly Once Habit
    if (freq === 'monthly') {
      const slots = [];
      const now = new Date();
      for (let i = 4; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const isCurrent = i === 0;
        slots.push({
          key,
          label: d.toLocaleDateString('en-US', { month: 'short' }),
          subLabel: isCurrent ? 'Now' : String(d.getFullYear()).slice(2),
          isCurrent,
        });
      }
      return slots;
    }

    // 2. Weekly Habit
    if (freq === 'weekly') {
      const slots = [];
      const now = new Date();
      for (let i = 4; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
        const key = getISOWeekKey(d);
        const isCurrent = i === 0;
        const weekNum = key.split('-W')[1];
        slots.push({
          key,
          label: `W${weekNum}`,
          subLabel: isCurrent ? 'This Wk' : 'Past',
          isCurrent,
        });
      }
      return slots;
    }

    // 3. Daily or Custom Days Habit: Only show selected days!
    const activeDays = habit.customDays || [1, 2, 3, 4, 5, 6, 0];
    const slots = [];
    const now = new Date();

    for (let i = 0; i < 28 && slots.length < 5; i++) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const dayOfWeek = d.getDay();

      if (freq === 'daily' || activeDays.includes(dayOfWeek)) {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const key = `${year}-${month}-${day}`;
        const isToday = i === 0;

        slots.unshift({
          key,
          label: d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 3),
          subLabel: isToday ? 'Today' : String(d.getDate()),
          isCurrent: isToday,
        });
      }
    }

    return slots;
  };

  // Stats
  const stats = useMemo(() => {
    const total = habits.length;
    let maxStreak = 0;
    let completedToday = 0;
    const todayStr = new Date().toISOString().slice(0, 10);

    habits.forEach((h) => {
      if ((h.streak || 0) > maxStreak) maxStreak = h.streak;
      if (h.completedDates && h.completedDates.includes(todayStr)) {
        completedToday++;
      }
    });

    return { total, maxStreak, completedToday };
  }, [habits]);

  const filteredHabits = useMemo(() => {
    return habits.filter((h) => {
      const f = h.frequency || 'daily';
      if (activeCadenceFilter === 'all') return true;
      if (activeCadenceFilter === 'daily') return f === 'daily' || f === 'custom';
      if (activeCadenceFilter === 'weekly') return f === 'weekly';
      if (activeCadenceFilter === 'monthly') return f === 'monthly';
      return true;
    });
  }, [habits, activeCadenceFilter]);

  return (
    <View style={styles.container}>
      {/* 1. TOP HEADER */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerSubtitle}>ROUTINES & STREAKS</Text>
          <Text style={styles.headerTitle}>Habit Tracker</Text>
        </View>

        <TouchableOpacity style={styles.addButton} onPress={openCreateModal}>
          <Plus size={18} color="#ffffff" strokeWidth={2.4} />
          <Text style={styles.addButtonText}>New</Text>
        </TouchableOpacity>
      </View>

      {/* 2. STATS OVERVIEW CARDS (PWA PARITY) */}
      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statVal}>{stats.total}</Text>
          <Text style={styles.statLbl}>Routines</Text>
        </View>

        <View style={[styles.statBox, { borderColor: 'rgba(245, 158, 11, 0.3)' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Flame size={16} color="#f59e0b" fill="#f59e0b" />
            <Text style={[styles.statVal, { color: '#f59e0b' }]}>{stats.maxStreak}</Text>
          </View>
          <Text style={styles.statLbl}>Best Streak</Text>
        </View>

        <View style={[styles.statBox, { borderColor: 'rgba(16, 185, 129, 0.3)' }]}>
          <Text style={[styles.statVal, { color: '#10b981' }]}>{stats.completedToday}</Text>
          <Text style={styles.statLbl}>Done Today</Text>
        </View>
      </View>

      {/* 3. CADENCE FILTER TABS */}
      <View style={styles.filterTabsContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {[
            { id: 'all', label: 'All Cadences' },
            { id: 'daily', label: 'Daily / Custom' },
            { id: 'weekly', label: 'Weekly Once' },
            { id: 'monthly', label: 'Monthly Once' },
          ].map((tab) => {
            const active = activeCadenceFilter === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setActiveCadenceFilter(tab.id);
                }}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* 4. HABITS LIST */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primaryLight} />
        </View>
      ) : (
        <FlatList
          data={filteredHabits}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchHabits();
              }}
              tintColor={colors.primaryLight}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Flame size={42} color={colors.textSubtle} strokeWidth={1.5} />
              <Text style={styles.emptyTitle}>No Habits Configured</Text>
              <Text style={styles.emptySub}>
                Tap "+ New" above to build a consistent daily, weekly or monthly routine.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const slots = getTrackingSlotsForHabit(item);
            const habitColor = item.color || '#10b981';
            const freq = item.frequency || 'daily';

            let cadenceLabel = 'Daily';
            if (freq === 'weekly') cadenceLabel = 'Weekly';
            if (freq === 'monthly') cadenceLabel = 'Monthly';
            if (freq === 'custom') {
              const activeCount = (item.customDays || []).length;
              cadenceLabel = `${activeCount} days/wk`;
            }

            return (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.cardMetaRow}>
                      <View style={[styles.categoryBadge, { backgroundColor: `${habitColor}18` }]}>
                        <Text style={[styles.categoryBadgeText, { color: habitColor }]}>
                          {item.category || 'Focus'}
                        </Text>
                      </View>

                      <View style={styles.cadencePill}>
                        <Calendar size={11} color={colors.textMuted} />
                        <Text style={styles.cadencePillText}>{cadenceLabel}</Text>
                      </View>

                      <View style={styles.streakBadge}>
                        <Flame size={13} color="#f59e0b" fill="#f59e0b" />
                        <Text style={styles.streakBadgeText}>{item.streak || 0} streak</Text>
                      </View>
                    </View>

                    <Text style={styles.habitName}>{item.name}</Text>
                    {item.description ? (
                      <Text style={styles.habitDesc} numberOfLines={1}>{item.description}</Text>
                    ) : null}
                  </View>

                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      style={styles.iconBtn}
                      onPress={() => openEditModal(item)}
                    >
                      <Text style={styles.editBtnText}>Edit</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.iconBtn}
                      onPress={() => handleDelete(item._id)}
                    >
                      <Trash2 size={15} color={colors.textSubtle} />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Tracking Slots Strip (Only shows scheduled cadence days!) */}
                <View style={styles.slotsStrip}>
                  {slots.map((slot) => {
                    const isCompleted = (item.completedDates || []).includes(slot.key);
                    return (
                      <TouchableOpacity
                        key={slot.key}
                        style={[
                          styles.slotButton,
                          isCompleted && {
                            backgroundColor: habitColor,
                            borderColor: habitColor,
                          },
                          slot.isCurrent && !isCompleted && styles.slotButtonCurrent,
                        ]}
                        onPress={() => handleToggleSlot(item, slot.key)}
                      >
                        <Text
                          style={[
                            styles.slotLabel,
                            isCompleted && styles.slotTextCompleted,
                            slot.isCurrent && !isCompleted && { color: colors.primaryLight },
                          ]}
                        >
                          {slot.label}
                        </Text>

                        {isCompleted ? (
                          <Check size={16} color="#ffffff" strokeWidth={2.8} />
                        ) : (
                          <Text
                            style={[
                              styles.slotSub,
                              slot.isCurrent && { color: colors.primaryLight, fontWeight: '700' },
                            ]}
                          >
                            {slot.subLabel}
                          </Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            );
          }}
        />
      )}

      {/* 5. CREATE & EDIT HABIT MODAL */}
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
                  <Flame size={18} color="#f59e0b" />
                </View>
                <Text style={styles.modalTitle}>
                  {editingHabit ? 'Edit Habit Routine' : 'Create Habit Routine'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.modalCloseBtn}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalScroll}>
              {/* Routine Name */}
              <Text style={styles.inputLabel}>Routine Name *</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Read 20 pages, Gym workout, Morning meditation"
                placeholderTextColor={colors.textSubtle}
                value={name}
                onChangeText={setName}
              />

              {/* Description */}
              <Text style={[styles.inputLabel, { marginTop: 14 }]}>Description (Optional)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Why is this routine important to you?"
                placeholderTextColor={colors.textSubtle}
                value={description}
                onChangeText={setDescription}
              />

              {/* Cadence / Frequency Selector */}
              <Text style={[styles.inputLabel, { marginTop: 14 }]}>Tracking Frequency *</Text>
              <View style={styles.frequencyRow}>
                {[
                  { id: 'daily', label: 'Daily' },
                  { id: 'custom', label: 'Custom Days' },
                  { id: 'weekly', label: 'Weekly' },
                  { id: 'monthly', label: 'Monthly' },
                ].map((f) => {
                  const isSelected = frequency === f.id;
                  return (
                    <TouchableOpacity
                      key={f.id}
                      style={[
                        styles.frequencyChip,
                        isSelected && styles.frequencyChipSelected,
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setFrequency(f.id);
                      }}
                    >
                      <Text style={[styles.frequencyChipText, isSelected && styles.frequencyChipTextSelected]}>
                        {f.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Custom Days Selector (Only when frequency === 'custom') */}
              {frequency === 'custom' && (
                <View style={styles.customDaysContainer}>
                  <Text style={styles.customDaysTitle}>Select Active Days in Week:</Text>
                  <View style={styles.daysRow}>
                    {DAY_OPTIONS.map((d) => {
                      const isActive = customDays.includes(d.day);
                      return (
                        <TouchableOpacity
                          key={d.day}
                          style={[
                            styles.dayCircle,
                            isActive && { backgroundColor: color, borderColor: color },
                          ]}
                          onPress={() => toggleCustomDay(d.day)}
                        >
                          <Text style={[styles.dayCircleText, isActive && { color: '#ffffff' }]}>
                            {d.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* Category */}
              <Text style={[styles.inputLabel, { marginTop: 14 }]}>Category</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
                {CATEGORIES.map((cat) => {
                  const isSelected = category === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[
                        styles.catChip,
                        isSelected && styles.catChipSelected,
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setCategory(cat);
                      }}
                    >
                      <Text style={[styles.catChipText, isSelected && styles.catChipTextSelected]}>
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Color Theme */}
              <Text style={[styles.inputLabel, { marginTop: 14 }]}>Accent Color</Text>
              <View style={styles.colorsRow}>
                {PRESET_COLORS.map((c) => {
                  const isSelected = color === c;
                  return (
                    <TouchableOpacity
                      key={c}
                      style={[
                        styles.colorBall,
                        { backgroundColor: c },
                        isSelected && styles.colorBallSelected,
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setColor(c);
                      }}
                    >
                      {isSelected ? <Check size={14} color="#ffffff" strokeWidth={3} /> : null}
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Save Button */}
              <TouchableOpacity
                style={[styles.saveButton, { backgroundColor: color }, saving && { opacity: 0.7 }]}
                disabled={saving}
                onPress={handleSaveHabit}
              >
                {saving ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <>
                    <Check size={18} color="#ffffff" strokeWidth={2.4} />
                    <Text style={styles.saveButtonText}>
                      {editingHabit ? 'Update Habit Routine' : 'Create Routine'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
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
    color: '#f59e0b',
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
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#18181b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 12,
    alignItems: 'center',
  },
  statVal: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  statLbl: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '600',
    marginTop: 2,
  },
  filterTabsContainer: {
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
    paddingBottom: 32,
    gap: 12,
  },
  card: {
    backgroundColor: '#18181b',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  cadencePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#202024',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  cadencePillText: {
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '600',
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  streakBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#f59e0b',
  },
  habitName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  habitDesc: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    padding: 4,
  },
  editBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primaryLight,
  },
  slotsStrip: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#222226',
    justifyContent: 'space-between',
  },
  slotButton: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 14,
    backgroundColor: '#202024',
    borderWidth: 1,
    borderColor: '#2b2b30',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  slotButtonCurrent: {
    borderColor: colors.primaryLight,
    borderWidth: 1.5,
  },
  slotLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  slotSub: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSubtle,
    marginTop: 2,
  },
  slotTextCompleted: {
    color: '#ffffff',
    fontWeight: '800',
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
    maxHeight: '90%',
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
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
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
  frequencyRow: {
    flexDirection: 'row',
    gap: 6,
  },
  frequencyChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    alignItems: 'center',
  },
  frequencyChipSelected: {
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
    borderColor: '#6366f1',
  },
  frequencyChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
  },
  frequencyChipTextSelected: {
    color: '#818cf8',
    fontWeight: '700',
  },
  customDaysContainer: {
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  customDaysTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    marginBottom: 8,
  },
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#202024',
    borderWidth: 1,
    borderColor: '#2b2b30',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircleText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
  },
  categoryScroll: {
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  catChipSelected: {
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
    borderColor: '#6366f1',
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
  catChipTextSelected: {
    color: '#818cf8',
    fontWeight: '700',
  },
  colorsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  colorBall: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorBallSelected: {
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  saveButton: {
    marginTop: 20,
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
