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
import {
  AlarmClock,
  Bell,
  Plus,
  Trash,
  ChevronLeft,
  Clock,
  CircleCheck,
  Circle,
} from 'lucide-react-native';
import { api, unpack } from '../api';
import { colors } from '../theme/colors';

export default function AlarmsScreen({ navigation }) {
  const [alarms, setAlarms] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [activeTab, setActiveTab] = useState('alarms'); // 'alarms' | 'reminders'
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
      setAlarms(unpack(alarmRes));
      setReminders(unpack(reminderRes));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleToggleAlarm = async (alarm) => {
    const updated = alarms.map((a) =>
      a._id === alarm._id ? { ...a, isEnabled: !a.isEnabled } : a
    );
    setAlarms(updated);
    try {
      await api.toggleAlarm(alarm._id);
    } catch {
      fetchData();
    }
  };

  const handleToggleReminder = async (rem) => {
    const updated = reminders.map((r) =>
      r._id === rem._id ? { ...r, completed: !r.completed } : r
    );
    setReminders(updated);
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
          setAlarms(alarms.filter((a) => a._id !== id));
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
          setReminders(reminders.filter((r) => r._id !== id));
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
        const res = await api.createAlarm({
          time,
          label: title.trim() || 'Morning Alarm',
          days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
          isEnabled: true,
        });
        const created = res?.data || res;
        setAlarms([created, ...alarms]);
      } else {
        const res = await api.createReminder({
          title: title.trim() || 'Untitled Reminder',
          time,
          priority: 'medium',
        });
        const created = res?.data || res;
        setReminders([created, ...reminders]);
      }
      setTime('07:00');
      setTitle('');
      setModalVisible(false);
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to save');
    } finally {
      setCreating(false);
    }
  };

  const renderAlarmCard = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardLeft}>
        <Text style={[styles.alarmTime, !item.isEnabled && { color: colors.textSubtle }]}>
          {item.time}
        </Text>
        <Text style={styles.cardLabel}>{item.label || item.title || 'Alarm'}</Text>
        <View style={styles.daysRow}>
          {(item.days || ['Daily']).map((d) => (
            <Text key={d} style={styles.dayText}>{d}</Text>
          ))}
        </View>
      </View>

      <View style={styles.cardRight}>
        <Switch
          value={!!item.isEnabled}
          onValueChange={() => handleToggleAlarm(item)}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor="#ffffff"
        />
        <TouchableOpacity style={styles.trashBtn} onPress={() => handleDeleteAlarm(item._id)}>
          <Trash size={16} color={colors.textSubtle} />
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderReminderCard = ({ item }) => {
    const isDone = !!item.completed;
    return (
      <View style={[styles.card, isDone && { opacity: 0.6 }]}>
        <TouchableOpacity style={styles.checkBtn} onPress={() => handleToggleReminder(item)}>
          {isDone ? (
            <CircleCheck size={20} color="#10b981" />
          ) : (
            <Circle size={20} color={colors.textSubtle} />
          )}
        </TouchableOpacity>

        <View style={styles.cardLeft}>
          <Text style={[styles.cardTitle, isDone && styles.cardTitleDone]}>
            {item.title}
          </Text>
          <Text style={styles.reminderTimeText}>⏰ {item.time || 'Today'}</Text>
        </View>

        <TouchableOpacity style={styles.trashBtn} onPress={() => handleDeleteReminder(item._id)}>
          <Trash size={16} color={colors.textSubtle} />
        </TouchableOpacity>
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
            <Text style={styles.headerSub}>TIMING &amp; REMINDERS</Text>
            <Text style={styles.headerTitle}>Alarms &amp; Alerts</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.addBtn} onPress={() => setModalVisible(true)}>
          <Plus size={18} color="#fff" />
          <Text style={styles.addBtnText}>
            {activeTab === 'alarms' ? 'Alarm' : 'Reminder'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Tabs Switcher */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'alarms' && styles.tabBtnActive]}
          onPress={() => setActiveTab('alarms')}
        >
          <AlarmClock size={16} color={activeTab === 'alarms' ? '#fff' : colors.textMuted} />
          <Text style={[styles.tabText, activeTab === 'alarms' && styles.tabTextActive]}>
            Alarms ({alarms.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'reminders' && styles.tabBtnActive]}
          onPress={() => setActiveTab('reminders')}
        >
          <Bell size={16} color={activeTab === 'reminders' ? '#fff' : colors.textMuted} />
          <Text style={[styles.tabText, activeTab === 'reminders' && styles.tabTextActive]}>
            Reminders ({reminders.length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={activeTab === 'alarms' ? alarms : reminders}
          keyExtractor={(item) => item._id}
          renderItem={activeTab === 'alarms' ? renderAlarmCard : renderReminderCard}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchData();
              }}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Clock size={36} color={colors.textSubtle} style={{ marginBottom: 12 }} />
              <Text style={styles.emptyTitle}>
                No {activeTab === 'alarms' ? 'alarms' : 'reminders'} set
              </Text>
              <Text style={styles.emptySubtitle}>
                Stay on track by scheduling wake-up alarms or timed reminders.
              </Text>
            </View>
          }
        />
      )}

      {/* CREATE MODAL */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>
              {activeTab === 'alarms' ? 'Set New Alarm' : 'Set New Reminder'}
            </Text>

            <TextInput
              style={styles.modalInput}
              placeholder="Time (e.g. 07:30 or 14:00)"
              placeholderTextColor={colors.textSubtle}
              value={time}
              onChangeText={setTime}
              autoFocus
            />

            <TextInput
              style={styles.modalInput}
              placeholder={activeTab === 'alarms' ? 'Alarm Label (e.g. Wake Up)' : 'Reminder title...'}
              placeholderTextColor={colors.textSubtle}
              value={title}
              onChangeText={setTitle}
            />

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
                  <Text style={styles.saveBtnText}>Save</Text>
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
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 10,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
  },
  tabTextActive: {
    color: '#ffffff',
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 12,
  },
  card: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardLeft: {
    flex: 1,
  },
  alarmTime: {
    fontSize: 32,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -1,
  },
  cardLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
    marginTop: 2,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  cardTitleDone: {
    textDecorationLine: 'line-through',
    color: colors.textMuted,
  },
  reminderTimeText: {
    fontSize: 12,
    color: '#0ea5e9',
    fontWeight: '700',
  },
  daysRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  dayText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textSubtle,
  },
  cardRight: {
    alignItems: 'flex-end',
    gap: 12,
  },
  checkBtn: {
    padding: 4,
    marginRight: 10,
  },
  trashBtn: {
    padding: 4,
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
    marginBottom: 14,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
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
