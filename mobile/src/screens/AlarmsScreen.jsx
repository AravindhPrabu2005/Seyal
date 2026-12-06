import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  Switch,
  ActivityIndicator,
  Modal,
  Alert,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlarmClock,
  Bell,
  Plus,
  Trash2,
  Clock,
  CircleCheck,
  Circle,
  Volume2,
  X,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { api, unpack } from '../api';
import { useTheme } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import { Topbar } from '../components/Topbar';

export default function AlarmsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const {
    permissionGranted,
    requestPermissions,
    triggerTestAlert,
    scheduleAlarmNotification,
    cancelAlarmNotification,
  } = useNotification();

  const [alarms, setAlarms] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [activeTab, setActiveTab] = useState('alarms');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal
  const [modalVisible, setModalVisible] = useState(false);
  const [time, setTime] = useState('07:00');
  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [alarmRes, reminderRes] = await Promise.all([
        api.getAlarms().catch(() => ({ data: [] })),
        api.getReminders().catch(() => ({ data: [] })),
      ]);
      const alarmList = unpack(alarmRes);
      setAlarms(alarmList);
      setReminders(unpack(reminderRes));

      // Schedule enabled alarms on device
      alarmList.forEach((a) => {
        if (a.isEnabled) scheduleAlarmNotification(a);
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleToggleAlarm = async (alarm) => {
    Haptics.selectionAsync().catch(() => {});
    const nextEnabled = !alarm.isEnabled;
    setAlarms((prev) =>
      prev.map((a) => (a._id === alarm._id ? { ...a, isEnabled: nextEnabled } : a))
    );

    if (nextEnabled) {
      if (!permissionGranted) await requestPermissions({ interactiveAlert: true });
      scheduleAlarmNotification({ ...alarm, isEnabled: true });
    } else {
      cancelAlarmNotification(alarm._id);
    }

    try {
      await api.toggleAlarm(alarm._id);
    } catch {
      fetchData();
    }
  };

  const handleToggleReminder = async (rem) => {
    Haptics.selectionAsync().catch(() => {});
    setReminders((prev) =>
      prev.map((r) => (r._id === rem._id ? { ...r, isCompleted: !r.isCompleted } : r))
    );
    try {
      await api.toggleReminder(rem._id);
    } catch {
      fetchData();
    }
  };

  const handleDeleteAlarm = (id) => {
    Alert.alert('Delete Alarm', 'Are you sure you want to remove this alarm?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          cancelAlarmNotification(id);
          setAlarms((prev) => prev.filter((a) => a._id !== id));
          try {
            await api.deleteAlarm(id);
          } catch {
            fetchData();
          }
        },
      },
    ]);
  };

  const handleDeleteReminder = (id) => {
    Alert.alert('Delete Reminder', 'Are you sure you want to remove this reminder?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setReminders((prev) => prev.filter((r) => r._id !== id));
          try {
            await api.deleteReminder(id);
          } catch {
            fetchData();
          }
        },
      },
    ]);
  };

  const handleCreate = async () => {
    if (!time.trim()) return;
    setCreating(true);
    try {
      if (activeTab === 'alarms') {
        if (!permissionGranted) {
          await requestPermissions({ interactiveAlert: true });
        }
        const res = await api.createAlarm({
          time: time.trim(),
          label: title.trim() || 'Morning Alarm',
          days: [1, 2, 3, 4, 5],
          isEnabled: true,
        });
        const created = unpack(res, res);
        setAlarms((prev) => [created, ...prev]);
        scheduleAlarmNotification(created);
      } else {
        navigation.navigate('Reminders');
      }
      setTime('07:00');
      setTitle('');
      setModalVisible(false);
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to save alarm');
    } finally {
      setCreating(false);
    }
  };

  const renderAlarmCard = ({ item }) => (
    <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
      <View style={styles.cardLeft}>
        <Text
          style={[
            styles.alarmTime,
            { color: item.isEnabled ? palette.text : palette.textSubtle },
          ]}
        >
          {item.time}
        </Text>
        <Text style={[styles.cardLabel, { color: palette.textMuted }]}>
          {item.label || item.title || 'Alarm'}
        </Text>
      </View>

      <View style={styles.cardRight}>
        <Switch
          value={!!item.isEnabled}
          onValueChange={() => handleToggleAlarm(item)}
          trackColor={{ false: palette.border, true: palette.primary }}
          thumbColor="#ffffff"
        />
        <TouchableOpacity style={styles.trashBtn} onPress={() => handleDeleteAlarm(item._id)}>
          <Trash2 size={16} color={palette.textSubtle} />
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderReminderCard = ({ item }) => {
    const isDone = !!item.isCompleted;
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: palette.card, borderColor: palette.border },
          isDone && { opacity: 0.6 },
        ]}
      >
        <TouchableOpacity style={styles.checkBtn} onPress={() => handleToggleReminder(item)}>
          {isDone ? (
            <CircleCheck size={20} color="#10b981" />
          ) : (
            <Circle size={20} color={palette.textSubtle} />
          )}
        </TouchableOpacity>

        <View style={styles.cardLeft}>
          <Text
            style={[
              styles.cardTitle,
              { color: palette.text },
              isDone && { textDecorationLine: 'line-through', color: palette.textMuted },
            ]}
          >
            {item.title}
          </Text>
          <Text style={styles.reminderTimeText}>
            ⏰ {new Date(item.datetime || Date.now()).toLocaleString([], {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
        </View>

        <TouchableOpacity style={styles.trashBtn} onPress={() => handleDeleteReminder(item._id)}>
          <Trash2 size={16} color={palette.textSubtle} />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <Topbar
        title="Alarms"
        showBack={navigation?.canGoBack?.()}
        onBack={() => navigation.goBack()}
      />

      <View style={styles.header}>
        <View>
          <Text style={[styles.headerSub, { color: palette.primary }]}>TIMING &amp; ALARMS</Text>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Alarms</Text>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity
            style={[styles.testBtn, { backgroundColor: 'rgba(16, 185, 129, 0.14)' }]}
            onPress={() => triggerTestAlert(0)}
          >
            <Volume2 size={15} color="#10b981" />
            <Text style={styles.testBtnText}>Test</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.addBtn, { backgroundColor: palette.primary }]}
            onPress={() => {
              if (activeTab === 'reminders') navigation.navigate('Reminders');
              else setModalVisible(true);
            }}
          >
            <Plus size={16} color="#fff" />
            <Text style={styles.addBtnText}>New</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Tabs Switcher */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[
            styles.tabBtn,
            {
              backgroundColor: activeTab === 'alarms' ? palette.primary : palette.surface,
              borderColor: activeTab === 'alarms' ? palette.primary : palette.border,
            },
          ]}
          onPress={() => setActiveTab('alarms')}
        >
          <AlarmClock size={15} color={activeTab === 'alarms' ? '#fff' : palette.textMuted} />
          <Text
            style={[
              styles.tabText,
              { color: activeTab === 'alarms' ? '#fff' : palette.textMuted },
            ]}
          >
            Alarms ({alarms.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tabBtn,
            {
              backgroundColor: activeTab === 'reminders' ? palette.primary : palette.surface,
              borderColor: activeTab === 'reminders' ? palette.primary : palette.border,
            },
          ]}
          onPress={() => setActiveTab('reminders')}
        >
          <Bell size={15} color={activeTab === 'reminders' ? '#fff' : palette.textMuted} />
          <Text
            style={[
              styles.tabText,
              { color: activeTab === 'reminders' ? '#fff' : palette.textMuted },
            ]}
          >
            Reminders ({reminders.length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      ) : (
        <FlatList
          data={activeTab === 'alarms' ? alarms : reminders}
          keyExtractor={(item) => item._id}
          renderItem={activeTab === 'alarms' ? renderAlarmCard : renderReminderCard}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 24 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchData();
              }}
              tintColor={palette.primary}
            />
          }
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              <Clock size={36} color={palette.textSubtle} style={{ marginBottom: 10 }} />
              <Text style={[styles.emptyTitle, { color: palette.text }]}>
                No {activeTab === 'alarms' ? 'alarms' : 'reminders'} set
              </Text>
              <Text style={[styles.emptySubtitle, { color: palette.textMuted }]}>
                Schedule alarms or timed notifications so you never miss an important block.
              </Text>
            </View>
          }
        />
      )}

      {/* CREATE ALARM MODAL */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={[styles.modalOverlay, { backgroundColor: palette.backdrop }]}>
          <View
            style={[
              styles.modalSheet,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                paddingBottom: Math.max(insets.bottom, 20) + 12,
              },
            ]}
          >
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>Set New Alarm</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <X size={20} color={palette.textMuted} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={[
                styles.modalInput,
                {
                  backgroundColor: palette.inputBg,
                  borderColor: palette.border,
                  color: palette.text,
                },
              ]}
              placeholder="Time (24h HH:mm e.g. 07:30 or 14:00)"
              placeholderTextColor={palette.textSubtle}
              value={time}
              onChangeText={setTime}
              autoFocus
            />

            <TextInput
              style={[
                styles.modalInput,
                {
                  backgroundColor: palette.inputBg,
                  borderColor: palette.border,
                  color: palette.text,
                },
              ]}
              placeholder="Alarm Label (e.g. Morning Deep Work)"
              placeholderTextColor={palette.textSubtle}
              value={title}
              onChangeText={setTitle}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.cancelBtn, { backgroundColor: palette.surfaceAlt }]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={[styles.cancelBtnText, { color: palette.textMuted }]}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.saveBtn,
                  { backgroundColor: palette.primary },
                  creating && { opacity: 0.6 },
                ]}
                onPress={handleCreate}
                disabled={creating}
              >
                {creating ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveBtnText}>Save Alarm</Text>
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
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  headerSub: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  headerTitle: { fontSize: 22, fontWeight: '900', letterSpacing: -0.4 },
  testBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
  },
  testBtnText: { color: '#10b981', fontSize: 12, fontWeight: '800' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 10,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  tabText: { fontSize: 12, fontWeight: '800' },
  listContent: { paddingHorizontal: 16, gap: 12 },
  card: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
  },
  checkBtn: { paddingRight: 10 },
  cardLeft: { flex: 1 },
  alarmTime: { fontSize: 30, fontWeight: '900', letterSpacing: -1 },
  cardLabel: { fontSize: 13, fontWeight: '700', marginTop: 2 },
  cardTitle: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
  reminderTimeText: { fontSize: 12, color: '#0ea5e9', fontWeight: '700' },
  cardRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  trashBtn: { padding: 4 },
  emptyCard: {
    padding: 32,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    marginTop: 12,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', marginBottom: 4 },
  emptySubtitle: { fontSize: 12, textAlign: 'center', maxWidth: 240 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    padding: 20,
    gap: 12,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  modalTitle: { fontSize: 17, fontWeight: '800' },
  modalInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 13, fontWeight: '700' },
  saveBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveBtnText: { fontSize: 13, fontWeight: '800', color: '#ffffff' },
});
