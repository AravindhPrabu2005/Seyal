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
  Bell,
  Plus,
  CircleCheck,
  Circle,
  Clock,
  Trash2,
  X,
  Volume2,
  Calendar,
  AlertTriangle,
  RotateCcw,
  Tag,
  Check,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { api, unpack } from '../api';
import { colors } from '../theme/colors';
import { useNotification } from '../context/NotificationContext';

const CATEGORIES = ['General', 'Work', 'Personal', 'Health', 'Finance', 'Urgent'];
const PRIORITIES = [
  { id: 'low', label: 'Low', color: '#94a3b8' },
  { id: 'medium', label: 'Medium', color: '#6366f1' },
  { id: 'high', label: 'High', color: '#f59e0b' },
  { id: 'urgent', label: 'Urgent', color: '#ef4444' },
];

export const toLocalDateString = (date = new Date()) => {
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const toLocalDatetimeString = (date = new Date()) => {
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

export default function RemindersScreen({ navigation }) {
  const {
    permissionGranted,
    requestPermissions,
    triggerTestAlert,
    scheduleReminderNotification,
    cancelReminderNotification,
    syncActiveReminders,
  } = useNotification();

  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all');

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [editingReminder, setEditingReminder] = useState(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [datetime, setDatetime] = useState('');
  const [priority, setPriority] = useState('medium');
  const [category, setCategory] = useState('General');
  const [saving, setSaving] = useState(false);

  // Live ticking current time for modal
  const [currentModalTime, setCurrentModalTime] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  useEffect(() => {
    fetchReminders();
  }, []);

  useEffect(() => {
    if (!modalVisible) return;
    const interval = setInterval(() => {
      setCurrentModalTime(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
    }, 1000);
    return () => clearInterval(interval);
  }, [modalVisible]);

  const fetchReminders = async () => {
    try {
      const res = await api.getReminders();
      const list = unpack(res);
      setReminders(list);
      // Synchronize active reminders with local OS notifications
      syncActiveReminders(list);
    } catch (e) {
      console.warn('Fetch reminders error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const openCreateModal = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setEditingReminder(null);
    setTitle('');
    setNotes('');
    setPriority('medium');
    setCategory('General');
    // Default to current local time matching device clock
    setDatetime(toLocalDatetimeString(new Date()));
    setModalVisible(true);
  };

  const openEditModal = (rem) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setEditingReminder(rem);
    setTitle(rem.title || '');
    setNotes(rem.notes || '');
    setDatetime(toLocalDatetimeString(new Date(rem.datetime)));
    setPriority(rem.priority || 'medium');
    setCategory(rem.category || 'General');
    setModalVisible(true);
  };

  const applyTimePreset = (type) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const d = new Date();
    if (type === 'now') {
      // Current exact minute
    } else if (type === '2m') {
      d.setMinutes(d.getMinutes() + 2);
    } else if (type === '5m') {
      d.setMinutes(d.getMinutes() + 5);
    } else if (type === '15m') {
      d.setMinutes(d.getMinutes() + 15);
    } else if (type === '30m') {
      d.setMinutes(d.getMinutes() + 30);
    } else if (type === '1h') {
      d.setHours(d.getHours() + 1);
    } else if (type === 'tonight') {
      d.setHours(20, 0, 0, 0);
      if (d.getTime() < Date.now()) {
        d.setDate(d.getDate() + 1);
      }
    } else if (type === 'tomorrow_morning') {
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
    }
    setDatetime(toLocalDatetimeString(d));
  };

  const handleSaveReminder = async () => {
    if (!title.trim() || !datetime) {
      Alert.alert('Required', 'Please enter a reminder title and scheduled time.');
      return;
    }

    setSaving(true);
    try {
      const scheduledIso = new Date(datetime).toISOString();

      if (editingReminder) {
        const res = await api.updateReminder(editingReminder._id, {
          title: title.trim(),
          notes: notes.trim(),
          datetime: scheduledIso,
          priority,
          category,
        });
        const updated = unpack(res, res);
        setReminders((prev) =>
          prev.map((r) => (r._id === editingReminder._id ? updated : r))
        );
        scheduleReminderNotification(updated);
      } else {
        const res = await api.createReminder({
          title: title.trim(),
          notes: notes.trim(),
          datetime: scheduledIso,
          priority,
          category,
        });
        const created = unpack(res, res);
        setReminders((prev) => [created, ...prev]);
        scheduleReminderNotification(created);

        // Prompt for notification permission if not yet enabled
        if (!permissionGranted) {
          requestPermissions();
        }
      }

      setModalVisible(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to save reminder');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (rem) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const isCompleted = !rem.isCompleted;
    setReminders((prev) =>
      prev.map((r) => (r._id === rem._id ? { ...r, isCompleted } : r))
    );

    if (isCompleted) {
      cancelReminderNotification(rem._id);
    } else {
      scheduleReminderNotification({ ...rem, isCompleted: false });
    }

    try {
      await api.toggleReminder(rem._id);
    } catch {
      fetchReminders();
    }
  };

  const handleQuickSnooze = async (rem, extraMinutes) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const baseTime = Math.max(Date.now(), new Date(rem.datetime).getTime());
    const newTime = new Date(baseTime + extraMinutes * 60 * 1000).toISOString();

    try {
      const res = await api.updateReminder(rem._id, {
        datetime: newTime,
        isCompleted: false,
      });
      const updated = unpack(res, res);
      setReminders((prev) => prev.map((r) => (r._id === rem._id ? updated : r)));
      scheduleReminderNotification(updated);
      Alert.alert('Snoozed', `Reminder snoozed for ${extraMinutes} minutes! ⏰`);
    } catch {
      fetchReminders();
    }
  };

  const handleDelete = (id) => {
    Alert.alert('Delete Reminder', 'Are you sure you want to remove this reminder?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
          cancelReminderNotification(id);
          setReminders((prev) => prev.filter((r) => r._id !== id));
          try {
            await api.deleteReminder(id);
          } catch {
            fetchReminders();
          }
        },
      },
    ]);
  };

  // Stats & Filtering
  const now = new Date();
  const todayStr = toLocalDateString(now);

  const stats = useMemo(() => {
    const total = reminders.length;
    const completed = reminders.filter((r) => r.isCompleted).length;
    const pending = reminders.filter((r) => !r.isCompleted);
    const today = pending.filter(
      (r) => toLocalDateString(new Date(r.datetime)) === todayStr
    ).length;
    const overdue = pending.filter((r) => new Date(r.datetime) < now).length;
    return { total, completed, pending: pending.length, today, overdue };
  }, [reminders, todayStr, now]);

  const filteredReminders = useMemo(() => {
    return reminders.filter((r) => {
      if (activeFilter === 'completed') return r.isCompleted;
      if (activeFilter === 'all') return true;

      const rDate = new Date(r.datetime);
      const rDateStr = toLocalDateString(rDate);

      if (activeFilter === 'today') return !r.isCompleted && rDateStr === todayStr;
      if (activeFilter === 'upcoming') return !r.isCompleted && rDate >= now;
      if (activeFilter === 'overdue') return !r.isCompleted && rDate < now;
      return true;
    });
  }, [reminders, activeFilter, todayStr, now]);

  const formatReminderTime = (dateObj, isOverdue) => {
    const d = new Date(dateObj);
    const isToday = toLocalDateString(d) === todayStr;
    const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (isOverdue) {
      const diffMins = Math.round((Date.now() - d.getTime()) / (60 * 1000));
      const overdueText =
        diffMins < 60 ? `${diffMins}m ago` : `${Math.round(diffMins / 60)}h ago`;
      return `Overdue by ${overdueText} (${isToday ? 'Today' : d.toLocaleDateString()} at ${timeStr})`;
    }

    if (isToday) return `Today at ${timeStr}`;

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (toLocalDateString(d) === toLocalDateString(tomorrow)) {
      return `Tomorrow at ${timeStr}`;
    }

    return `${d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    })} at ${timeStr}`;
  };

  const renderTimeFeedback = () => {
    if (!datetime) return null;
    const target = new Date(datetime).getTime();
    if (isNaN(target)) return null;

    const diffMs = target - Date.now();
    const targetDate = new Date(datetime);
    const formattedTime = targetDate.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const isToday = toLocalDateString(targetDate) === toLocalDateString(new Date());

    if (diffMs <= 0) {
      return (
        <View style={styles.feedbackPast}>
          <AlertTriangle size={14} color="#f59e0b" />
          <Text style={styles.feedbackPastText}>
            Selected time is in the past ({formattedTime}). Tap +2 min or adjust forward.
          </Text>
        </View>
      );
    }

    const totalMinutes = Math.round(diffMs / 60000);
    let timeLabel = `${totalMinutes} min`;
    if (totalMinutes >= 60) {
      const h = Math.floor(totalMinutes / 60);
      const m = totalMinutes % 60;
      timeLabel = m > 0 ? `${h}h ${m}m` : `${h}h`;
    }

    return (
      <View style={styles.feedbackFuture}>
        <Clock size={14} color="#818cf8" />
        <Text style={styles.feedbackFutureText}>
          ⏱️ Alert rings in {timeLabel} ({isToday ? 'Today' : targetDate.toLocaleDateString()} at {formattedTime})
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* 1. TOP HEADER */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerSubtitle}>NOTIFICATIONS & ALERTS</Text>
          <Text style={styles.headerTitle}>Reminders</Text>
        </View>

        <TouchableOpacity style={styles.addButton} onPress={openCreateModal}>
          <Plus size={18} color="#ffffff" strokeWidth={2.4} />
          <Text style={styles.addButtonText}>New</Text>
        </TouchableOpacity>
      </View>

      {/* 2. DEVICE ALERTS BANNER (PWA PARITY) */}
      <View style={styles.deviceAlertsBanner}>
        <View style={styles.deviceAlertsLeft}>
          <View style={[styles.pulseDot, { backgroundColor: permissionGranted ? '#10b981' : '#f59e0b' }]} />
          <View style={{ flex: 1 }}>
            <Text style={styles.deviceAlertsTitle}>
              {permissionGranted ? 'Device Alerts Active' : 'Enable Device Alerts'}
            </Text>
            <Text style={styles.deviceAlertsSub}>
              {permissionGranted
                ? 'Sound, vibration & background alerts active on this phone'
                : 'Allow notifications to ring when app is closed'}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.testAlertBtn, { backgroundColor: permissionGranted ? 'rgba(16, 185, 129, 0.2)' : 'rgba(99, 102, 241, 0.2)' }]}
          onPress={() => triggerTestAlert()}
        >
          <Volume2 size={13} color={permissionGranted ? '#10b981' : '#818cf8'} />
          <Text style={[styles.testAlertBtnText, { color: permissionGranted ? '#10b981' : '#818cf8' }]}>
            Test Alert
          </Text>
        </TouchableOpacity>
      </View>

      {/* 3. FILTER TABS */}
      <View style={styles.filterTabsContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {[
            { id: 'all', label: `All (${stats.total})` },
            { id: 'today', label: `Today (${stats.today})` },
            { id: 'upcoming', label: `Upcoming (${stats.pending})` },
            { id: 'overdue', label: `Overdue (${stats.overdue})` },
            { id: 'completed', label: `Done (${stats.completed})` },
          ].map((tab) => {
            const active = activeFilter === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setActiveFilter(tab.id);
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

      {/* 4. REMINDERS LIST */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primaryLight} />
        </View>
      ) : (
        <FlatList
          data={filteredReminders}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchReminders();
              }}
              tintColor={colors.primaryLight}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Bell size={42} color={colors.textSubtle} strokeWidth={1.5} />
              <Text style={styles.emptyTitle}>No Reminders Found</Text>
              <Text style={styles.emptySub}>Tap "+ New" above to schedule an alert for this device.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isOverdue = !item.isCompleted && new Date(item.datetime) < now;
            const prioInfo = PRIORITIES.find((p) => p.id === item.priority) || PRIORITIES[1];

            return (
              <View style={[styles.card, item.isCompleted && styles.cardCompleted]}>
                <View style={styles.cardHeader}>
                  <TouchableOpacity
                    style={styles.checkboxTouchable}
                    onPress={() => handleToggle(item)}
                  >
                    {item.isCompleted ? (
                      <CircleCheck size={22} color={colors.success} strokeWidth={2.4} />
                    ) : (
                      <Circle size={22} color={colors.textSubtle} strokeWidth={1.8} />
                    )}
                  </TouchableOpacity>

                  <View style={styles.cardTitleBlock}>
                    <Text
                      style={[styles.cardTitle, item.isCompleted && styles.cardTitleCompleted]}
                      numberOfLines={2}
                    >
                      {item.title}
                    </Text>

                    {item.notes ? (
                      <Text style={styles.cardNotes} numberOfLines={2}>
                        {item.notes}
                      </Text>
                    ) : null}
                  </View>

                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => handleDelete(item._id)}
                  >
                    <Trash2 size={16} color={colors.textSubtle} />
                  </TouchableOpacity>
                </View>

                {/* Footer Pills & Relative Time */}
                <View style={styles.cardFooter}>
                  <View style={styles.badgesRow}>
                    <View style={[styles.badgePill, { backgroundColor: 'rgba(99, 102, 241, 0.12)' }]}>
                      <Text style={[styles.badgeText, { color: '#818cf8' }]}>{item.category || 'General'}</Text>
                    </View>

                    <View style={[styles.badgePill, { backgroundColor: `${prioInfo.color}22` }]}>
                      <Text style={[styles.badgeText, { color: prioInfo.color }]}>
                        {prioInfo.label}
                      </Text>
                    </View>
                  </View>

                  <Text style={[styles.timeLabel, isOverdue && styles.timeLabelOverdue]}>
                    {formatReminderTime(item.datetime, isOverdue)}
                  </Text>
                </View>

                {/* Quick Snooze Actions */}
                {!item.isCompleted && (
                  <View style={styles.snoozeRow}>
                    <Text style={styles.snoozeLabel}>Quick Snooze:</Text>
                    <TouchableOpacity
                      style={styles.snoozeBtn}
                      onPress={() => handleQuickSnooze(item, 15)}
                    >
                      <RotateCcw size={11} color={colors.textMuted} />
                      <Text style={styles.snoozeBtnText}>+15m</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.snoozeBtn}
                      onPress={() => handleQuickSnooze(item, 60)}
                    >
                      <RotateCcw size={11} color={colors.textMuted} />
                      <Text style={styles.snoozeBtnText}>+1h</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.snoozeBtn, { marginLeft: 'auto' }]}
                      onPress={() => openEditModal(item)}
                    >
                      <Text style={[styles.snoozeBtnText, { color: colors.primaryLight }]}>Edit</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          }}
        />
      )}

      {/* 5. CREATE & EDIT MODAL (BOTTOM SHEET STYLE) */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            {/* Handle Bar */}
            <View style={styles.modalHandle} />

            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={styles.modalIconWrap}>
                  <Bell size={18} color="#818cf8" />
                </View>
                <Text style={styles.modalTitle}>
                  {editingReminder ? 'Edit Reminder Alert' : 'Create Reminder Alert'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.modalCloseBtn}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalScroll}>
              {/* Reminder Title */}
              <Text style={styles.inputLabel}>Reminder Title *</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Call client, Take vitamins, Submit report"
                placeholderTextColor={colors.textSubtle}
                value={title}
                onChangeText={setTitle}
              />

              {/* Scheduled Time Section */}
              <View style={styles.timeSectionHeader}>
                <Text style={styles.inputLabel}>Scheduled Time *</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={styles.currentTimeBadge}>Current: {currentModalTime}</Text>
                  <TouchableOpacity
                    style={styles.nowBtn}
                    onPress={() => applyTimePreset('now')}
                  >
                    <Text style={styles.nowBtnText}>Set to Now</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Quick Preset Buttons */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetScroll}>
                {[
                  { id: '2m', label: '+2 min (Test)' },
                  { id: '5m', label: '+5 min' },
                  { id: '15m', label: '+15 min' },
                  { id: '30m', label: '+30 min' },
                  { id: '1h', label: '+1 hour' },
                  { id: 'tonight', label: 'Tonight (8 PM)' },
                  { id: 'tomorrow_morning', label: 'Tomorrow (9 AM)' },
                ].map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    style={styles.presetChip}
                    onPress={() => applyTimePreset(p.id)}
                  >
                    <Text style={styles.presetChipText}>{p.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <TextInput
                style={styles.textInput}
                placeholder="YYYY-MM-DDTHH:mm"
                placeholderTextColor={colors.textSubtle}
                value={datetime}
                onChangeText={setDatetime}
              />

              {renderTimeFeedback()}

              {/* Priority Selector */}
              <Text style={[styles.inputLabel, { marginTop: 14 }]}>Priority</Text>
              <View style={styles.selectorRow}>
                {PRIORITIES.map((p) => {
                  const isSelected = priority === p.id;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={[
                        styles.selectorChip,
                        isSelected && { borderColor: p.color, backgroundColor: `${p.color}18` },
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setPriority(p.id);
                      }}
                    >
                      <Text style={[styles.selectorChipText, isSelected && { color: p.color, fontWeight: '700' }]}>
                        {p.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Category Selector */}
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

              {/* Notes */}
              <Text style={[styles.inputLabel, { marginTop: 14 }]}>Notes (Optional)</Text>
              <TextInput
                style={[styles.textInput, { height: 70, textAlignVertical: 'top' }]}
                placeholder="Additional context or details for this reminder..."
                placeholderTextColor={colors.textSubtle}
                multiline
                numberOfLines={3}
                value={notes}
                onChangeText={setNotes}
              />

              {/* Save Button */}
              <TouchableOpacity
                style={[styles.saveButton, saving && { opacity: 0.7 }]}
                disabled={saving}
                onPress={handleSaveReminder}
              >
                {saving ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <>
                    <Check size={18} color="#ffffff" strokeWidth={2.4} />
                    <Text style={styles.saveButtonText}>
                      {editingReminder ? 'Update Reminder Alert' : 'Schedule Device Reminder'}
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
  deviceAlertsBanner: {
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 12,
    backgroundColor: '#18181b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#27272a',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  deviceAlertsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  pulseDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  deviceAlertsTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  deviceAlertsSub: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 1,
  },
  testAlertBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  testAlertBtnText: {
    fontSize: 11,
    fontWeight: '700',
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
    gap: 10,
  },
  card: {
    backgroundColor: '#18181b',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 14,
  },
  cardCompleted: {
    opacity: 0.6,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  checkboxTouchable: {
    paddingTop: 1,
  },
  cardTitleBlock: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    lineHeight: 20,
  },
  cardTitleCompleted: {
    textDecorationLine: 'line-through',
    color: colors.textSubtle,
  },
  cardNotes: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 4,
    lineHeight: 16,
  },
  deleteBtn: {
    padding: 4,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#222226',
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  timeLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#818cf8',
  },
  timeLabelOverdue: {
    color: '#ef4444',
  },
  snoozeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#222226',
  },
  snoozeLabel: {
    fontSize: 11,
    color: colors.textSubtle,
    fontWeight: '500',
  },
  snoozeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: '#202024',
  },
  snoozeBtnText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textMuted,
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
  timeSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 6,
  },
  currentTimeBadge: {
    fontSize: 11,
    color: colors.textMuted,
  },
  nowBtn: {
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.3)',
  },
  nowBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#818cf8',
  },
  presetScroll: {
    gap: 6,
    marginBottom: 10,
  },
  presetChip: {
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  presetChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
  },
  feedbackPast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.25)',
  },
  feedbackPastText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#f59e0b',
    flex: 1,
  },
  feedbackFuture: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(99, 102, 241, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.25)',
  },
  feedbackFutureText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#818cf8',
    flex: 1,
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
