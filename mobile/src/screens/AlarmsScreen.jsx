import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { api } from '../api';
import { colors } from '../theme/colors';

export default function AlarmsScreen() {
  const [alarms, setAlarms] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [activeTab, setActiveTab] = useState('alarms');
  const [loading, setLoading] = useState(true);

  // Modal
  const [modalVisible, setModalVisible] = useState(false);
  const [time, setTime] = useState('07:00');
  const [label, setLabel] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [alarmRes, reminderRes] = await Promise.all([
        api.getAlarms().catch(() => ({ alarms: [] })),
        api.getReminders().catch(() => ({ reminders: [] })),
      ]);
      setAlarms(alarmRes?.alarms || (Array.isArray(alarmRes) ? alarmRes : []));
      setReminders(reminderRes?.reminders || (Array.isArray(reminderRes) ? reminderRes : []));
    } finally {
      setLoading(false);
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

  const handleCreate = async () => {
    if (!time.trim()) return;
    setCreating(true);
    try {
      if (activeTab === 'alarms') {
        const res = await api.createAlarm({
          time: time.trim(),
          label: label.trim() || 'Wake up',
          isEnabled: true,
          days: ['mon', 'tue', 'wed', 'thu', 'fri'],
        });
        const created = res?.alarm || res;
        setAlarms([created, ...alarms]);
      } else {
        const res = await api.createReminder({
          title: label.trim() || 'Reminder',
          reminderTime: new Date().toISOString(),
        });
        const created = res?.reminder || res;
        setReminders([created, ...reminders]);
      }
      setLabel('');
      setModalVisible(false);
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to save');
    } finally {
      setCreating(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.screenTitle}>Time & Alerts</Text>
          <Text style={styles.screenSubtitle}>Auditory alarms & scheduled alerts</Text>
        </View>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setModalVisible(true)}
        >
          <Text style={styles.addBtnText}>+ New</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'alarms' && styles.tabActive]}
          onPress={() => setActiveTab('alarms')}
        >
          <Text style={[styles.tabText, activeTab === 'alarms' && styles.tabTextActive]}>
            ⏰ Alarms ({alarms.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'reminders' && styles.tabActive]}
          onPress={() => setActiveTab('reminders')}
        >
          <Text style={[styles.tabText, activeTab === 'reminders' && styles.tabTextActive]}>
            🔔 Reminders ({reminders.length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : activeTab === 'alarms' ? (
        <FlatList
          data={alarms}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View>
                <Text style={styles.alarmTime}>{item.time}</Text>
                <Text style={styles.alarmLabel}>{item.label || 'Alarm'}</Text>
              </View>
              <Switch
                value={item.isEnabled}
                onValueChange={() => handleToggleAlarm(item)}
                trackColor={{ false: '#cbd5e1', true: colors.primary }}
              />
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>⏰</Text>
              <Text style={styles.emptyTitle}>No Alarms Set</Text>
              <Text style={styles.emptySubtitle}>Tap "+ New" to add a morning or study alarm.</Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={reminders}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View>
                <Text style={[styles.alarmLabel, item.completed && styles.doneText]}>
                  {item.title}
                </Text>
                <Text style={styles.subReminderDate}>
                  {new Date(item.reminderTime || item.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              </View>
              <Switch
                value={!item.completed}
                onValueChange={() => handleToggleReminder(item)}
                trackColor={{ false: '#cbd5e1', true: colors.primary }}
              />
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>🔔</Text>
              <Text style={styles.emptyTitle}>No Reminders</Text>
              <Text style={styles.emptySubtitle}>Keep time-sensitive tasks on your radar.</Text>
            </View>
          }
        />
      )}

      {/* Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {activeTab === 'alarms' ? 'Set New Alarm' : 'Set New Reminder'}
            </Text>

            {activeTab === 'alarms' ? (
              <TextInput
                style={styles.modalInput}
                placeholder="Time (e.g. 07:30)"
                placeholderTextColor="#94a3b8"
                value={time}
                onChangeText={setTime}
              />
            ) : null}

            <TextInput
              style={styles.modalInput}
              placeholder="Label or task to remember"
              placeholderTextColor="#94a3b8"
              value={label}
              onChangeText={setLabel}
              autoFocus
            />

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
                <Text style={styles.saveText}>Save</Text>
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
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    margin: 16,
    borderRadius: 12,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 9,
  },
  tabActive: {
    backgroundColor: '#ffffff',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  tabTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  listContent: {
    padding: 16,
    paddingTop: 0,
    paddingBottom: 100,
  },
  card: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    padding: 18,
    borderRadius: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  alarmTime: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0f172a',
  },
  alarmLabel: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
    fontWeight: '600',
  },
  subReminderDate: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
  },
  doneText: {
    textDecorationLine: 'line-through',
    color: '#cbd5e1',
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
    backgroundColor: colors.primary,
  },
  saveText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.6,
  },
});
