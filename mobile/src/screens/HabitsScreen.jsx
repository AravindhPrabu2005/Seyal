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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Flame,
  Plus,
  Trash2,
  Calendar,
  X,
  Check,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { api, unpack } from '../api';
import { useTheme } from '../context/ThemeContext';
import { useNavigationDrawer } from '../context/NavigationDrawerContext';
import { Topbar } from '../components/Topbar';

const CATEGORIES = ['Health', 'Focus', 'Fitness', 'Learning', 'Mindset', 'Personal'];
const PRESET_COLORS = ['#10b981', '#6366f1', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6'];

const DAY_OPTIONS = [
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
  { day: 6, label: 'Sat' },
  { day: 0, label: 'Sun' },
];

const getISOWeekKey = (date) => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
};

export default function HabitsScreen() {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const { refreshCounts } = useNavigationDrawer();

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
      refreshCounts();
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

      refreshCounts();
      setModalVisible(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to save habit');
    } finally {
      setSaving(false);
    }
  };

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
      refreshCounts();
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
            refreshCounts();
          } catch {
            fetchHabits();
          }
        },
      },
    ]);
  };

  const getTrackingSlotsForHabit = (habit) => {
    const freq = habit.frequency || 'daily';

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

  const stats = useMemo(() => {
    const total = habits.length;
    let maxStreak = 0;
    let completedToday = 0;
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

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
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <Topbar title="Habit Tracker" />

      <View style={styles.header}>
        <View>
          <Text style={[styles.headerSubtitle, { color: '#f59e0b' }]}>ROUTINES &amp; STREAKS</Text>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Habit Tracker</Text>
        </View>

        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: palette.primary }]}
          onPress={openCreateModal}
        >
          <Plus size={17} color="#ffffff" strokeWidth={2.4} />
          <Text style={styles.addButtonText}>New</Text>
        </TouchableOpacity>
      </View>

      {/* STATS */}
      <View style={styles.statsRow}>
        <View style={[styles.statBox, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.statVal, { color: palette.text }]}>{stats.total}</Text>
          <Text style={[styles.statLbl, { color: palette.textMuted }]}>Routines</Text>
        </View>

        <View
          style={[
            styles.statBox,
            { backgroundColor: palette.card, borderColor: 'rgba(245, 158, 11, 0.35)' },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Flame size={15} color="#f59e0b" fill="#f59e0b" />
            <Text style={[styles.statVal, { color: '#f59e0b' }]}>{stats.maxStreak}</Text>
          </View>
          <Text style={[styles.statLbl, { color: palette.textMuted }]}>Best Streak</Text>
        </View>

        <View
          style={[
            styles.statBox,
            { backgroundColor: palette.card, borderColor: 'rgba(16, 185, 129, 0.35)' },
          ]}
        >
          <Text style={[styles.statVal, { color: '#10b981' }]}>{stats.completedToday}</Text>
          <Text style={[styles.statLbl, { color: palette.textMuted }]}>Done Today</Text>
        </View>
      </View>

      {/* CADENCE TABS */}
      <View style={styles.filterTabsContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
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
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={palette.primary} />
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
              tintColor={palette.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Flame size={40} color={palette.textSubtle} strokeWidth={1.5} />
              <Text style={[styles.emptyTitle, { color: palette.text }]}>
                No Habits Configured
              </Text>
              <Text style={[styles.emptySub, { color: palette.textMuted }]}>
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
              cadenceLabel = `${(item.customDays || []).length} days/wk`;
            }

            return (
              <View
                style={[
                  styles.card,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
              >
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.cardMetaRow}>
                      <View style={[styles.categoryBadge, { backgroundColor: `${habitColor}18` }]}>
                        <Text style={[styles.categoryBadgeText, { color: habitColor }]}>
                          {item.category || 'Focus'}
                        </Text>
                      </View>

                      <View style={[styles.cadencePill, { backgroundColor: palette.surfaceAlt }]}>
                        <Calendar size={11} color={palette.textMuted} />
                        <Text style={[styles.cadencePillText, { color: palette.textMuted }]}>
                          {cadenceLabel}
                        </Text>
                      </View>

                      <View style={styles.streakBadge}>
                        <Flame size={12} color="#f59e0b" fill="#f59e0b" />
                        <Text style={styles.streakBadgeText}>{item.streak || 0} streak</Text>
                      </View>
                    </View>

                    <Text style={[styles.habitName, { color: palette.text }]}>{item.name}</Text>
                    {item.description ? (
                      <Text
                        style={[styles.habitDesc, { color: palette.textMuted }]}
                        numberOfLines={1}
                      >
                        {item.description}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.cardActions}>
                    <TouchableOpacity style={styles.iconBtn} onPress={() => openEditModal(item)}>
                      <Text style={[styles.editBtnText, { color: palette.primary }]}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.iconBtn}
                      onPress={() => handleDelete(item._id)}
                    >
                      <Trash2 size={15} color={palette.textSubtle} />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={[styles.slotsStrip, { borderTopColor: palette.border }]}>
                  {slots.map((slot) => {
                    const isCompleted = (item.completedDates || []).includes(slot.key);
                    return (
                      <TouchableOpacity
                        key={slot.key}
                        style={[
                          styles.slotButton,
                          {
                            backgroundColor: isCompleted ? habitColor : palette.inputBg,
                            borderColor: isCompleted
                              ? habitColor
                              : slot.isCurrent
                              ? palette.primary
                              : palette.border,
                            borderWidth: slot.isCurrent && !isCompleted ? 1.5 : 1,
                          },
                        ]}
                        onPress={() => handleToggleSlot(item, slot.key)}
                      >
                        <Text
                          style={[
                            styles.slotLabel,
                            {
                              color: isCompleted
                                ? '#ffffff'
                                : slot.isCurrent
                                ? palette.primary
                                : palette.textMuted,
                            },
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
                              {
                                color: slot.isCurrent ? palette.primary : palette.textSubtle,
                                fontWeight: slot.isCurrent ? '800' : '600',
                              },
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

      {/* CREATE & EDIT HABIT MODAL */}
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
                <View style={styles.modalIconWrap}>
                  <Flame size={18} color="#f59e0b" />
                </View>
                <Text style={[styles.modalTitle, { color: palette.text }]}>
                  {editingHabit ? 'Edit Habit Routine' : 'Create Habit Routine'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.modalCloseBtn}>
                <X size={20} color={palette.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalScroll}>
              <Text style={[styles.inputLabel, { color: palette.textMuted }]}>Routine Name *</Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: palette.inputBg,
                    borderColor: palette.border,
                    color: palette.text,
                  },
                ]}
                placeholder="e.g. Read 20 pages, Gym workout, Morning meditation"
                placeholderTextColor={palette.textSubtle}
                value={name}
                onChangeText={setName}
              />

              <Text style={[styles.inputLabel, { color: palette.textMuted, marginTop: 14 }]}>
                Description (Optional)
              </Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: palette.inputBg,
                    borderColor: palette.border,
                    color: palette.text,
                  },
                ]}
                placeholder="Why is this routine important?"
                placeholderTextColor={palette.textSubtle}
                value={description}
                onChangeText={setDescription}
              />

              <Text style={[styles.inputLabel, { color: palette.textMuted, marginTop: 14 }]}>
                Tracking Frequency *
              </Text>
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
                        {
                          backgroundColor: isSelected ? palette.primaryMuted : palette.inputBg,
                          borderColor: isSelected ? palette.primary : palette.border,
                        },
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setFrequency(f.id);
                      }}
                    >
                      <Text
                        style={[
                          styles.frequencyChipText,
                          { color: isSelected ? palette.primary : palette.textMuted },
                        ]}
                      >
                        {f.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {frequency === 'custom' && (
                <View
                  style={[
                    styles.customDaysContainer,
                    { backgroundColor: palette.inputBg, borderColor: palette.border },
                  ]}
                >
                  <Text style={[styles.customDaysTitle, { color: palette.textMuted }]}>
                    Select Active Days in Week:
                  </Text>
                  <View style={styles.daysRow}>
                    {DAY_OPTIONS.map((d) => {
                      const isActive = customDays.includes(d.day);
                      return (
                        <TouchableOpacity
                          key={d.day}
                          style={[
                            styles.dayCircle,
                            {
                              backgroundColor: isActive ? color : palette.surface,
                              borderColor: isActive ? color : palette.border,
                            },
                          ]}
                          onPress={() => toggleCustomDay(d.day)}
                        >
                          <Text
                            style={[
                              styles.dayCircleText,
                              { color: isActive ? '#ffffff' : palette.textMuted },
                            ]}
                          >
                            {d.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              <Text style={[styles.inputLabel, { color: palette.textMuted, marginTop: 14 }]}>
                Category
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoryScroll}
              >
                {CATEGORIES.map((cat) => {
                  const isSelected = category === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[
                        styles.catChip,
                        {
                          backgroundColor: isSelected ? palette.primaryMuted : palette.inputBg,
                          borderColor: isSelected ? palette.primary : palette.border,
                        },
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setCategory(cat);
                      }}
                    >
                      <Text
                        style={[
                          styles.catChipText,
                          { color: isSelected ? palette.primary : palette.textMuted },
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <Text style={[styles.inputLabel, { color: palette.textMuted, marginTop: 14 }]}>
                Accent Color
              </Text>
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
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  statBox: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
  },
  statVal: { fontSize: 18, fontWeight: '800' },
  statLbl: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  filterTabsContainer: { marginBottom: 8 },
  filterScroll: { paddingHorizontal: 16, gap: 8 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 11,
    borderWidth: 1,
  },
  filterChipText: { fontSize: 12, fontWeight: '700' },
  listContent: { paddingHorizontal: 16, paddingBottom: 28, gap: 12 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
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
  categoryBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  categoryBadgeText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  cadencePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  cadencePillText: { fontSize: 10, fontWeight: '700' },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  streakBadgeText: { fontSize: 10, fontWeight: '700', color: '#f59e0b' },
  habitName: { fontSize: 16, fontWeight: '800' },
  habitDesc: { fontSize: 12, marginTop: 2 },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: { padding: 4 },
  editBtnText: { fontSize: 12, fontWeight: '700' },
  slotsStrip: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    justifyContent: 'space-between',
  },
  slotButton: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  slotLabel: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  slotSub: { fontSize: 11, marginTop: 2 },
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
    maxHeight: '90%',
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
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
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
  frequencyRow: { flexDirection: 'row', gap: 6 },
  frequencyChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
  },
  frequencyChipText: { fontSize: 11, fontWeight: '700' },
  customDaysContainer: {
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  customDaysTitle: { fontSize: 11, fontWeight: '700', marginBottom: 8 },
  daysRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircleText: { fontSize: 10, fontWeight: '800' },
  categoryScroll: { gap: 8 },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 11,
    borderWidth: 1,
  },
  catChipText: { fontSize: 12, fontWeight: '700' },
  colorsRow: { flexDirection: 'row', gap: 12, marginTop: 4 },
  colorBall: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorBallSelected: { borderWidth: 2.5, borderColor: '#ffffff' },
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
