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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Clock,
  MapPin,
  Plus,
  Trash2,
  CalendarCheck,
  X,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { api, unpack } from '../api';
import { useTheme } from '../context/ThemeContext';
import { Topbar } from '../components/Topbar';

export default function CalendarScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // New Event Modal
  const [modalVisible, setModalVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [dateStr, setDateStr] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    try {
      const res = await api.getEvents();
      setEvents(unpack(res));
    } catch (e) {
      console.warn('Fetch events error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleCreateEvent = async () => {
    if (!title.trim()) return;
    setCreating(true);
    try {
      const [y, m, d] = dateStr.split('-').map(Number);
      const localDate = y && m && d ? new Date(y, m - 1, d, 10, 0, 0) : new Date();
      const res = await api.createEvent({
        title: title.trim(),
        location: location.trim() || undefined,
        start: localDate.toISOString(),
        allDay: false,
      });
      const created = unpack(res, res);
      setEvents([created, ...events]);
      setTitle('');
      setLocation('');
      setModalVisible(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to create event');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteEvent = (id) => {
    Alert.alert('Delete Event', 'Are you sure you want to remove this event?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setEvents((prev) => prev.filter((e) => e._id !== id));
          try {
            await api.deleteEvent(id);
          } catch {
            fetchEvents();
          }
        },
      },
    ]);
  };

  const renderEventItem = ({ item }) => {
    const d = item.start ? new Date(item.start) : new Date();
    const day = d.getDate();
    const month = d.toLocaleDateString('en-US', { month: 'short' });

    return (
      <View
        style={[
          styles.eventCard,
          { backgroundColor: palette.card, borderColor: palette.border },
        ]}
      >
        <View style={[styles.dateBox, { backgroundColor: palette.primaryMuted }]}>
          <Text style={[styles.monthText, { color: palette.primary }]}>
            {month.toUpperCase()}
          </Text>
          <Text style={[styles.dayText, { color: palette.text }]}>{day}</Text>
        </View>

        <View style={styles.eventDetails}>
          <Text style={[styles.eventTitle, { color: palette.text }]}>{item.title}</Text>
          <View style={styles.eventMeta}>
            <View style={styles.metaRow}>
              <Clock size={12} color={palette.textSubtle} />
              <Text style={[styles.metaText, { color: palette.textMuted }]}>
                {item.allDay
                  ? 'All Day'
                  : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
            {item.location && (
              <View style={styles.metaRow}>
                <MapPin size={12} color={palette.textSubtle} />
                <Text style={[styles.metaText, { color: palette.textMuted }]}>
                  {item.location}
                </Text>
              </View>
            )}
          </View>
        </View>

        <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDeleteEvent(item._id)}>
          <Trash2 size={16} color={palette.textSubtle} />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <Topbar
        title="Calendar"
        showBack={navigation?.canGoBack?.()}
        onBack={() => navigation.goBack()}
      />

      <View style={styles.header}>
        <View>
          <Text style={[styles.headerSub, { color: palette.primary }]}>SCHEDULE &amp; TIME</Text>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Calendar Agenda</Text>
        </View>

        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: palette.primary }]}
          onPress={() => setModalVisible(true)}
        >
          <Plus size={17} color="#fff" />
          <Text style={styles.addBtnText}>Event</Text>
        </TouchableOpacity>
      </View>

      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      ) : (
        <FlatList
          data={events}
          keyExtractor={(item) => item._id}
          renderItem={renderEventItem}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 24 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchEvents();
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
              <CalendarCheck size={36} color={palette.textSubtle} style={{ marginBottom: 10 }} />
              <Text style={[styles.emptyTitle, { color: palette.text }]}>No scheduled events</Text>
              <Text style={[styles.emptySubtitle, { color: palette.textMuted }]}>
                Schedule meetings, sprint reviews, and appointments in your agenda.
              </Text>
            </View>
          }
        />
      )}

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
              <Text style={[styles.modalTitle, { color: palette.text }]}>Schedule Event</Text>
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
              placeholder="Event title or meeting..."
              placeholderTextColor={palette.textSubtle}
              value={title}
              onChangeText={setTitle}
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
              placeholder="Location or video link (optional)"
              placeholderTextColor={palette.textSubtle}
              value={location}
              onChangeText={setLocation}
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
              placeholder="Date (YYYY-MM-DD)"
              placeholderTextColor={palette.textSubtle}
              value={dateStr}
              onChangeText={setDateStr}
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
                onPress={handleCreateEvent}
                disabled={creating}
              >
                {creating ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveBtnText}>Save Event</Text>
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
    paddingBottom: 12,
  },
  headerSub: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  headerTitle: { fontSize: 22, fontWeight: '900' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  listContent: { paddingHorizontal: 16, gap: 12 },
  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    gap: 12,
  },
  dateBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthText: { fontSize: 9, fontWeight: '800' },
  dayText: { fontSize: 18, fontWeight: '900' },
  eventDetails: { flex: 1 },
  eventTitle: { fontSize: 15, fontWeight: '800', marginBottom: 4 },
  eventMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 11.5, fontWeight: '600' },
  deleteBtn: { padding: 4 },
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
