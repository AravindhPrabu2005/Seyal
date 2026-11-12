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
import { api } from '../api';
import { colors } from '../theme/colors';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function HabitsScreen() {
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // New habit modal
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Health');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchHabits();
  }, []);

  const fetchHabits = async () => {
    try {
      const res = await api.getHabits();
      setHabits(res?.habits || (Array.isArray(res) ? res : []));
    } catch (e) {
      console.warn('Fetch habits error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];

  const handleCheckin = async (habit) => {
    const isCompletedToday = (habit.completedDates || []).some((d) => d.startsWith(todayStr));
    // Toggle optimistically
    const updated = habits.map((h) => {
      if (h._id === habit._id) {
        const nextDates = isCompletedToday
          ? (h.completedDates || []).filter((d) => !d.startsWith(todayStr))
          : [...(h.completedDates || []), todayStr];
        const nextStreak = isCompletedToday ? Math.max(0, (h.streak || 1) - 1) : (h.streak || 0) + 1;
        return { ...h, completedDates: nextDates, streak: nextStreak };
      }
      return h;
    });
    setHabits(updated);

    try {
      await api.checkinHabit(habit._id, todayStr);
    } catch (e) {
      fetchHabits();
    }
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
      const created = res?.habit || res;
      setHabits([created, ...habits]);
      setName('');
      setModalVisible(false);
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not create habit');
    } finally {
      setCreating(false);
    }
  };

  const renderHabitCard = ({ item }) => {
    const isDoneToday = (item.completedDates || []).some((d) => d.startsWith(todayStr));
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.habitMeta}>
            <Text style={styles.habitName}>{item.name}</Text>
            <Text style={styles.categoryBadge}>{item.category || 'General'}</Text>
          </View>

          <TouchableOpacity
            style={[styles.checkBtn, isDoneToday && styles.checkBtnDone]}
            onPress={() => handleCheckin(item)}
            activeOpacity={0.8}
          >
            <Text style={[styles.checkBtnText, isDoneToday && styles.checkBtnTextDone]}>
              {isDoneToday ? '✓ Done' : 'Check In'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Streak Bar */}
        <View style={styles.streakRow}>
          <Text style={styles.streakCount}>
            🔥 {item.streak || 0} Day Streak
          </Text>
          <Text style={styles.bestStreak}>
            Best: {item.longestStreak || item.streak || 0}
          </Text>
        </View>

        {/* Mini 7-day indicators */}
        <View style={styles.weekIndicators}>
          {DAYS.map((day, idx) => {
            return (
              <View key={day} style={styles.dayCol}>
                <Text style={styles.dayLabel}>{day[0]}</Text>
                <View
                  style={[
                    styles.dayDot,
                    idx === new Date().getDay() && isDoneToday && styles.dayDotActive,
                  ]}
                />
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.screenTitle}>Habit Streaks</Text>
          <Text style={styles.screenSubtitle}>Daily rituals & accountability</Text>
        </View>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setModalVisible(true)}
        >
          <Text style={styles.addBtnText}>+ Habit</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={habits}
          keyExtractor={(item) => item._id}
          renderItem={renderHabitCard}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchHabits();
              }}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>🌱</Text>
              <Text style={styles.emptyTitle}>Build Better Habits</Text>
              <Text style={styles.emptySubtitle}>
                Add daily rituals like Reading, Meditation, Workout, or Coding.
              </Text>
            </View>
          }
        />
      )}

      {/* Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>New Habit Ritual</Text>

            <TextInput
              style={styles.modalInput}
              placeholder="e.g. Read 20 mins, Drink 2L water"
              placeholderTextColor="#94a3b8"
              value={name}
              onChangeText={setName}
              autoFocus
            />

            <Text style={styles.modalLabel}>Category</Text>
            <View style={styles.categoryRow}>
              {['Health', 'Productivity', 'Mindset', 'Skill'].map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.catOption,
                    category === cat && styles.catOptionActive,
                  ]}
                  onPress={() => setCategory(cat)}
                >
                  <Text
                    style={[
                      styles.catText,
                      category === cat && styles.catTextActive,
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
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, creating && styles.disabled]}
                onPress={handleCreate}
                disabled={creating}
              >
                <Text style={styles.saveText}>Save Habit</Text>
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
    backgroundColor: '#f8fafc',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
  },
  screenSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  addBtn: {
    backgroundColor: colors.success,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  habitMeta: {
    flex: 1,
    marginRight: 12,
  },
  habitName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#f1f5f9',
    color: '#475569',
    fontSize: 11,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  checkBtn: {
    borderWidth: 1.5,
    borderColor: colors.success,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  checkBtnDone: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  checkBtnText: {
    color: colors.success,
    fontSize: 13,
    fontWeight: '700',
  },
  checkBtnTextDone: {
    color: '#ffffff',
  },
  streakRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    marginBottom: 8,
  },
  streakCount: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ea580c',
  },
  bestStreak: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '500',
  },
  weekIndicators: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  dayCol: {
    alignItems: 'center',
    gap: 4,
  },
  dayLabel: {
    fontSize: 10,
    color: '#94a3b8',
    fontWeight: '600',
  },
  dayDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  dayDotActive: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#334155',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 6,
    textAlign: 'center',
    maxWidth: 240,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 16,
  },
  modalInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    marginBottom: 16,
  },
  modalLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 8,
  },
  categoryRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 24,
  },
  catOption: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  catOptionActive: {
    backgroundColor: colors.success,
  },
  catText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  catTextActive: {
    color: '#ffffff',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
  },
  cancelText: {
    fontWeight: '600',
    color: '#64748b',
  },
  saveBtn: {
    flex: 2,
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: colors.success,
  },
  saveText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.6,
  },
});
