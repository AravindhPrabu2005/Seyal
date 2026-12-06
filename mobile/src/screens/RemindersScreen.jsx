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
  Bell,
  Plus,
  CircleCheck,
  Circle,
  Clock,
  Trash2,
  X,
  Volume2,
  AlertTriangle,
  RotateCcw,
  Check,
  ShieldAlert,
  ChevronUp,
  ChevronDown,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { api, unpack } from '../api';
import { useTheme } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import { Topbar } from '../components/Topbar';
import { parseLocalDatetime } from '../services/notificationService';

const CATEGORIES = ['General', 'Work', 'Personal', 'Health', 'Finance', 'Urgent'];
const PRIORITIES = [
  { id: 'low', label: 'Low', color: '#64748b' },
  { id: 'medium', label: 'Medium', color: '#6366f1' },
  { id: 'high', label: 'High', color: '#f59e0b' },
  { id: 'urgent', label: 'Urgent', color: '#ef4444' },
];

export const toLocalDateString = (date = new Date()) => {
  const d = parseLocalDatetime(date) || new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const toLocalDatetimeString = (date = new Date()) => {
  const d = parseLocalDatetime(date) || new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

export default function RemindersScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useTheme();
  const {
    permissionGranted,
    canAskAgain,
    scheduledCount,
    requestPermissions,
    openSettings,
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
    // Default to current local time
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

  const adjustDatetimeBy = ({ minutes = 0, hours = 0, days = 0 }) => {
    Haptics.selectionAsync().catch(() => {});
    const base = parseLocalDatetime(datetime) || new Date();
    base.setDate(base.getDate() + days);
    base.setHours(base.getHours() + hours);
    base.setMinutes(base.getMinutes() + minutes);
    setDatetime(toLocalDatetimeString(base));
  };

  const applyTimePreset = (type) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const d = new Date();
    if (type === 'now') {
      // Exact current local minute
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

    const parsedDate = parseLocalDatetime(datetime);
    if (!parsedDate) {
      Alert.alert('Invalid Date/Time', 'Please choose a valid time using the presets or steppers.');
      return;
    }

    setSaving(true);
    try {
      const scheduledIso = parsedDate.toISOString();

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
        await scheduleReminderNotification(updated);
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

        if (!permissionGranted) {
          await requestPermissions({ interactiveAlert: true });
        }
        await scheduleReminderNotification(created);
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
      await scheduleReminderNotification(updated);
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
  }, [reminders, todayStr]);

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
  }, [reminders, activeFilter, todayStr]);

  const formatReminderTime = (dateObj, isOverdue) => {
    const d = new Date(dateObj);
    const isToday = toLocalDateString(d) === todayStr;
    const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (isOverdue) {
      const diffMins = Math.round((Date.now() - d.getTime()) / (60 * 1000));
      const overdueText =
        diffMins < 60 ? `${diffMins}m ago` : `${Math.round(diffMins / 60)}h ago`;
      return `Overdue ${overdueText} (${isToday ? 'Today' : d.toLocaleDateString()} at ${timeStr})`;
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
    const targetDate = parseLocalDatetime(datetime);
    if (!targetDate) return null;

    const diffMs = targetDate.getTime() - Date.now();
    const formattedTime = targetDate.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const isToday = toLocalDateString(targetDate) === toLocalDateString(new Date());

    if (diffMs <= 0) {
      return (
        <View
          style={[
            styles.feedbackBox,
            {
              backgroundColor: isDark ? 'rgba(245, 158, 11, 0.14)' : '#fffbeb',
              borderColor: isDark ? 'rgba(245, 158, 11, 0.35)' : '#fde68a',
            },
          ]}
        >
          <AlertTriangle size={14} color="#d97706" />
          <Text style={styles.feedbackPastText}>
            Selected time is now/past ({formattedTime}). Tap +2m or +5m below.
          </Text>
        </View>
      );
    }

    const totalMinutes = Math.max(1, Math.round(diffMs / 60000));
    let timeLabel = `${totalMinutes} min`;
    if (totalMinutes >= 60) {
      const h = Math.floor(totalMinutes / 60);
      const m = totalMinutes % 60;
      timeLabel = m > 0 ? `${h}h ${m}m` : `${h}h`;
    }

    return (
      <View
        style={[
          styles.feedbackBox,
          {
            backgroundColor: palette.primaryMuted,
            borderColor: palette.primaryBorder,
          },
        ]}
      >
        <Clock size={14} color={palette.primary} />
        <Text style={[styles.feedbackFutureText, { color: palette.primary }]}>
          ⏱️ Rings in {timeLabel} ({isToday ? 'Today' : targetDate.toLocaleDateString()} at {formattedTime})
        </Text>
      </View>
    );
  };

  const selectedParsed = parseLocalDatetime(datetime) || new Date();

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <Topbar
        title="Reminders"
        showBack={navigation?.canGoBack?.()}
        onBack={() => navigation.goBack()}
      />

      {/* HEADER */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.headerSubtitle, { color: palette.primary }]}>
            NOTIFICATIONS &amp; ALERTS
          </Text>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Reminders</Text>
        </View>

        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: palette.primary }]}
          onPress={openCreateModal}
        >
          <Plus size={17} color="#ffffff" strokeWidth={2.4} />
          <Text style={styles.addButtonText}>New</Text>
        </TouchableOpacity>
      </View>

      {/* DEVICE NOTIFICATION STATUS & TEST BANNER */}
      <View
        style={[
          styles.deviceAlertsBanner,
          {
            backgroundColor: palette.surface,
            borderColor: permissionGranted ? 'rgba(16, 185, 129, 0.35)' : 'rgba(245, 158, 11, 0.45)',
          },
        ]}
      >
        <View style={styles.deviceAlertsTop}>
          <View style={styles.deviceAlertsLeft}>
            {permissionGranted ? (
              <View style={[styles.pulseDot, { backgroundColor: '#10b981' }]} />
            ) : (
              <ShieldAlert size={16} color="#f59e0b" />
            )}
            <View style={{ flex: 1 }}>
              <Text style={[styles.deviceAlertsTitle, { color: palette.text }]}>
                {permissionGranted
                  ? `Device Alerts Active (${scheduledCount} scheduled)`
                  : 'Notification Permission Needed'}
              </Text>
              <Text style={[styles.deviceAlertsSub, { color: palette.textMuted }]}>
                {permissionGranted
                  ? 'Sound, vibration & closed-app reminders active'
                  : 'Allow permissions so alerts ring on this phone'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.bannerBtnRow}>
          {!permissionGranted ? (
            <TouchableOpacity
              style={[styles.bannerActionBtn, { backgroundColor: '#f59e0b' }]}
              onPress={() => requestPermissions({ interactiveAlert: true })}
            >
              <Text style={styles.bannerActionTextWhite}>Allow Notifications</Text>
            </TouchableOpacity>
          ) : null}

          {!permissionGranted && !canAskAgain ? (
            <TouchableOpacity
              style={[
                styles.bannerActionBtn,
                { backgroundColor: palette.surfaceAlt, borderWidth: 1, borderColor: palette.border },
              ]}
              onPress={() => openSettings()}
            >
              <Text style={[styles.bannerActionText, { color: palette.text }]}>Open Settings</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={[styles.bannerActionBtn, { backgroundColor: 'rgba(16, 185, 129, 0.14)' }]}
            onPress={() => triggerTestAlert(0)}
          >
            <Volume2 size={13} color="#10b981" />
            <Text style={[styles.bannerActionText, { color: '#10b981' }]}>Test Now</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.bannerActionBtn, { backgroundColor: palette.primaryMuted }]}
            onPress={() => triggerTestAlert(5)}
          >
            <Clock size={13} color={palette.primary} />
            <Text style={[styles.bannerActionText, { color: palette.primary }]}>Test in 5s</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* FILTER CHIPS */}
      <View style={styles.filterTabsContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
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

      {/* REMINDERS LIST */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      ) : (
        <FlatList
          data={filteredReminders}
          keyExtractor={(item) => item._id}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 24 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchReminders();
              }}
              tintColor={palette.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Bell size={40} color={palette.textSubtle} strokeWidth={1.5} />
              <Text style={[styles.emptyTitle, { color: palette.text }]}>No Reminders Found</Text>
              <Text style={[styles.emptySub, { color: palette.textMuted }]}>
                Tap "+ New" above to schedule a reminder alert for this phone.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isOverdue = !item.isCompleted && new Date(item.datetime) < now;
            const prioInfo = PRIORITIES.find((p) => p.id === item.priority) || PRIORITIES[1];

            return (
              <View
                style={[
                  styles.card,
                  { backgroundColor: palette.card, borderColor: palette.border },
                  item.isCompleted && { opacity: 0.6 },
                ]}
              >
                <View style={styles.cardHeader}>
                  <TouchableOpacity
                    style={styles.checkboxTouchable}
                    onPress={() => handleToggle(item)}
                  >
                    {item.isCompleted ? (
                      <CircleCheck size={22} color={palette.success} strokeWidth={2.4} />
                    ) : (
                      <Circle size={22} color={palette.textSubtle} strokeWidth={1.8} />
                    )}
                  </TouchableOpacity>

                  <View style={styles.cardTitleBlock}>
                    <Text
                      style={[
                        styles.cardTitle,
                        { color: palette.text },
                        item.isCompleted && {
                          textDecorationLine: 'line-through',
                          color: palette.textSubtle,
                        },
                      ]}
                      numberOfLines={2}
                    >
                      {item.title}
                    </Text>

                    {item.notes ? (
                      <Text
                        style={[styles.cardNotes, { color: palette.textMuted }]}
                        numberOfLines={2}
                      >
                        {item.notes}
                      </Text>
                    ) : null}
                  </View>

                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => handleDelete(item._id)}
                  >
                    <Trash2 size={16} color={palette.textSubtle} />
                  </TouchableOpacity>
                </View>

                <View style={[styles.cardFooter, { borderTopColor: palette.border }]}>
                  <View style={styles.badgesRow}>
                    <View style={[styles.badgePill, { backgroundColor: palette.primaryMuted }]}>
                      <Text style={[styles.badgeText, { color: palette.primary }]}>
                        {item.category || 'General'}
                      </Text>
                    </View>

                    <View style={[styles.badgePill, { backgroundColor: `${prioInfo.color}20` }]}>
                      <Text style={[styles.badgeText, { color: prioInfo.color }]}>
                        {prioInfo.label}
                      </Text>
                    </View>
                  </View>

                  <Text
                    style={[
                      styles.timeLabel,
                      { color: isOverdue ? '#ef4444' : palette.primary },
                    ]}
                  >
                    {formatReminderTime(item.datetime, isOverdue)}
                  </Text>
                </View>

                {!item.isCompleted && (
                  <View style={[styles.snoozeRow, { borderTopColor: palette.border }]}>
                    <Text style={[styles.snoozeLabel, { color: palette.textSubtle }]}>
                      Snooze:
                    </Text>
                    <TouchableOpacity
                      style={[styles.snoozeBtn, { backgroundColor: palette.surfaceAlt }]}
                      onPress={() => handleQuickSnooze(item, 15)}
                    >
                      <RotateCcw size={11} color={palette.textMuted} />
                      <Text style={[styles.snoozeBtnText, { color: palette.textMuted }]}>+15m</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.snoozeBtn, { backgroundColor: palette.surfaceAlt }]}
                      onPress={() => handleQuickSnooze(item, 60)}
                    >
                      <RotateCcw size={11} color={palette.textMuted} />
                      <Text style={[styles.snoozeBtnText, { color: palette.textMuted }]}>+1h</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.snoozeBtn,
                        { marginLeft: 'auto', backgroundColor: palette.primaryMuted },
                      ]}
                      onPress={() => openEditModal(item)}
                    >
                      <Text style={[styles.snoozeBtnText, { color: palette.primary }]}>Edit</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          }}
        />
      )}

      {/* CREATE & EDIT MODAL */}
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
                  <Bell size={18} color={palette.primary} />
                </View>
                <Text style={[styles.modalTitle, { color: palette.text }]}>
                  {editingReminder ? 'Edit Reminder' : 'Create Reminder'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.modalCloseBtn}>
                <X size={20} color={palette.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalScroll}>
              <Text style={[styles.inputLabel, { color: palette.textMuted }]}>Reminder Title *</Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: palette.inputBg,
                    borderColor: palette.border,
                    color: palette.text,
                  },
                ]}
                placeholder="e.g. Call client, Take vitamins, Submit report"
                placeholderTextColor={palette.textSubtle}
                value={title}
                onChangeText={setTitle}
              />

              {/* Scheduled Time Header + Live Clock */}
              <View style={styles.timeSectionHeader}>
                <Text style={[styles.inputLabel, { color: palette.textMuted, marginBottom: 0 }]}>
                  Scheduled Time *
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[styles.currentTimeBadge, { color: palette.textMuted }]}>
                    Now: {currentModalTime}
                  </Text>
                  <TouchableOpacity
                    style={[
                      styles.nowBtn,
                      { backgroundColor: palette.primaryMuted, borderColor: palette.primaryBorder },
                    ]}
                    onPress={() => applyTimePreset('now')}
                  >
                    <Text style={[styles.nowBtnText, { color: palette.primary }]}>Set Now</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Visual Mobile Time Stepper Card */}
              <View
                style={[
                  styles.timeStepperCard,
                  { backgroundColor: palette.inputBg, borderColor: palette.border },
                ]}
              >
                <View style={styles.stepperCol}>
                  <TouchableOpacity
                    style={[styles.stepBtn, { backgroundColor: palette.surface }]}
                    onPress={() => adjustDatetimeBy({ days: 1 })}
                  >
                    <ChevronUp size={16} color={palette.primary} />
                  </TouchableOpacity>
                  <Text style={[styles.stepValue, { color: palette.text }]}>
                    {selectedParsed.toLocaleDateString([], { month: 'short', day: 'numeric' })}
                  </Text>
                  <TouchableOpacity
                    style={[styles.stepBtn, { backgroundColor: palette.surface }]}
                    onPress={() => adjustDatetimeBy({ days: -1 })}
                  >
                    <ChevronDown size={16} color={palette.primary} />
                  </TouchableOpacity>
                  <Text style={[styles.stepLabel, { color: palette.textSubtle }]}>DAY</Text>
                </View>

                <View style={styles.stepperCol}>
                  <TouchableOpacity
                    style={[styles.stepBtn, { backgroundColor: palette.surface }]}
                    onPress={() => adjustDatetimeBy({ hours: 1 })}
                  >
                    <ChevronUp size={16} color={palette.primary} />
                  </TouchableOpacity>
                  <Text style={[styles.stepValue, { color: palette.text }]}>
                    {String(selectedParsed.getHours()).padStart(2, '0')}
                  </Text>
                  <TouchableOpacity
                    style={[styles.stepBtn, { backgroundColor: palette.surface }]}
                    onPress={() => adjustDatetimeBy({ hours: -1 })}
                  >
                    <ChevronDown size={16} color={palette.primary} />
                  </TouchableOpacity>
                  <Text style={[styles.stepLabel, { color: palette.textSubtle }]}>HOUR</Text>
                </View>

                <Text style={[styles.timeColon, { color: palette.text }]}>:</Text>

                <View style={styles.stepperCol}>
                  <TouchableOpacity
                    style={[styles.stepBtn, { backgroundColor: palette.surface }]}
                    onPress={() => adjustDatetimeBy({ minutes: 1 })}
                  >
                    <ChevronUp size={16} color={palette.primary} />
                  </TouchableOpacity>
                  <Text style={[styles.stepValue, { color: palette.text }]}>
                    {String(selectedParsed.getMinutes()).padStart(2, '0')}
                  </Text>
                  <TouchableOpacity
                    style={[styles.stepBtn, { backgroundColor: palette.surface }]}
                    onPress={() => adjustDatetimeBy({ minutes: -1 })}
                  >
                    <ChevronDown size={16} color={palette.primary} />
                  </TouchableOpacity>
                  <Text style={[styles.stepLabel, { color: palette.textSubtle }]}>MIN</Text>
                </View>
              </View>

              {/* Quick Presets */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.presetScroll}
              >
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
                    style={[
                      styles.presetChip,
                      { backgroundColor: palette.inputBg, borderColor: palette.border },
                    ]}
                    onPress={() => applyTimePreset(p.id)}
                  >
                    <Text style={[styles.presetChipText, { color: palette.textSecondary }]}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {renderTimeFeedback()}

              {/* Priority */}
              <Text style={[styles.inputLabel, { color: palette.textMuted, marginTop: 14 }]}>
                Priority
              </Text>
              <View style={styles.selectorRow}>
                {PRIORITIES.map((p) => {
                  const isSelected = priority === p.id;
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
                        setPriority(p.id);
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

              {/* Category */}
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

              {/* Notes */}
              <Text style={[styles.inputLabel, { color: palette.textMuted, marginTop: 14 }]}>
                Notes (Optional)
              </Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    height: 68,
                    textAlignVertical: 'top',
                    backgroundColor: palette.inputBg,
                    borderColor: palette.border,
                    color: palette.text,
                  },
                ]}
                placeholder="Additional context or details..."
                placeholderTextColor={palette.textSubtle}
                multiline
                numberOfLines={3}
                value={notes}
                onChangeText={setNotes}
              />

              <TouchableOpacity
                style={[
                  styles.saveButton,
                  { backgroundColor: palette.primary },
                  saving && { opacity: 0.7 },
                ]}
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
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSubtitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addButtonText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  deviceAlertsBanner: {
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
  },
  deviceAlertsTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    fontWeight: '800',
  },
  deviceAlertsSub: {
    fontSize: 11,
    marginTop: 1,
  },
  bannerBtnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  bannerActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  bannerActionText: {
    fontSize: 11,
    fontWeight: '800',
  },
  bannerActionTextWhite: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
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
    borderRadius: 11,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 16,
    gap: 10,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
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
    lineHeight: 20,
  },
  cardNotes: {
    fontSize: 12,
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
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  timeLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  snoozeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  snoozeLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  snoozeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  snoozeBtnText: {
    fontSize: 11,
    fontWeight: '700',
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
    fontWeight: '800',
  },
  emptySub: {
    fontSize: 12,
    textAlign: 'center',
    maxWidth: 240,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalContainer: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    maxHeight: '90%',
    paddingHorizontal: 18,
  },
  modalHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 10,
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
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalScroll: {
    paddingTop: 14,
    paddingBottom: 20,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 13,
  },
  timeSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 8,
  },
  currentTimeBadge: {
    fontSize: 11,
    fontWeight: '600',
  },
  nowBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
    borderWidth: 1,
  },
  nowBtnText: {
    fontSize: 10,
    fontWeight: '800',
  },
  timeStepperCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  stepperCol: {
    alignItems: 'center',
    gap: 4,
  },
  stepBtn: {
    width: 38,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    fontSize: 18,
    fontWeight: '900',
    minWidth: 44,
    textAlign: 'center',
  },
  stepLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  timeColon: {
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 14,
  },
  presetScroll: {
    gap: 6,
    marginBottom: 8,
  },
  presetChip: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  presetChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  feedbackPastText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#d97706',
    flex: 1,
  },
  feedbackFutureText: {
    fontSize: 11,
    fontWeight: '700',
    flex: 1,
  },
  selectorRow: {
    flexDirection: 'row',
    gap: 8,
  },
  selectorChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
  },
  selectorChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  categoryScroll: {
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 11,
    borderWidth: 1,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  saveButton: {
    marginTop: 18,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
  },
});
