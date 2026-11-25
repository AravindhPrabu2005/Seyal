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
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Plus,
  Trash,
  CalendarCheck,
  ChevronLeft,
} from 'lucide-react-native';
import { api, unpack } from '../api';
import { colors } from '../theme/colors';

export default function CalendarScreen({ navigation }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // New Event Modal
  const [modalVisible, setModalVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [dateStr, setDateStr] = useState(new Date().toISOString().slice(0, 10));
  const [timeStr, setTimeStr] = useState('10:00 AM');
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
      const res = await api.createEvent({
        title: title.trim(),
        location: location.trim() || undefined,
        start: `${dateStr}T10:00:00.000Z`,
        allDay: false,
      });
      const created = res?.data || res;
      setEvents([created, ...events]);
      setTitle('');
      setLocation('');
      setModalVisible(false);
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
          setEvents(events.filter((e) => e._id !== id));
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
      <View style={styles.eventCard}>
        <View style={styles.dateBox}>
          <Text style={styles.monthText}>{month.toUpperCase()}</Text>
          <Text style={styles.dayText}>{day}</Text>
        </View>

        <View style={styles.eventDetails}>
          <Text style={styles.eventTitle}>{item.title}</Text>
          <View style={styles.eventMeta}>
            <View style={styles.metaRow}>
              <Clock size={12} color={colors.textSubtle} />
              <Text style={styles.metaText}>
                {item.allDay ? 'All Day' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
            {item.location && (
              <View style={styles.metaRow}>
                <MapPin size={12} color={colors.textSubtle} />
                <Text style={styles.metaText}>{item.location}</Text>
              </View>
            )}
          </View>
        </View>

        <TouchableOpacity
          style={styles.deleteBtn}
          onPress={() => handleDeleteEvent(item._id)}
        >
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
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <ChevronLeft size={22} color={colors.text} />
          </TouchableOpacity>
          <View>
            <Text style={styles.headerSub}>SCHEDULE &amp; TIME</Text>
            <Text style={styles.headerTitle}>Calendar Agenda</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.addBtn} onPress={() => setModalVisible(true)}>
          <Plus size={18} color="#fff" />
          <Text style={styles.addBtnText}>Event</Text>
        </TouchableOpacity>
      </View>

      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={events}
          keyExtractor={(item) => item._id}
          renderItem={renderEventItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchEvents();
              }}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <CalendarCheck size={36} color={colors.textSubtle} style={{ marginBottom: 12 }} />
              <Text style={styles.emptyTitle}>No scheduled events</Text>
              <Text style={styles.emptySubtitle}>
                Schedule meetings, sprint reviews, and appointments in your agenda.
              </Text>
            </View>
          }
        />
      )}

      {/* CREATE EVENT MODAL */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Schedule Event</Text>

            <TextInput
              style={styles.modalInput}
              placeholder="Event title or meeting..."
              placeholderTextColor={colors.textSubtle}
              value={title}
              onChangeText={setTitle}
              autoFocus
            />

            <TextInput
              style={styles.modalInput}
              placeholder="Location or video call link (optional)"
              placeholderTextColor={colors.textSubtle}
              value={location}
              onChangeText={setLocation}
            />

            <TextInput
              style={styles.modalInput}
              placeholder="Date (YYYY-MM-DD)"
              placeholderTextColor={colors.textSubtle}
              value={dateStr}
              onChangeText={setDateStr}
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
  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 14,
  },
  dateBox: {
    width: 50,
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.3)',
  },
  monthText: {
    fontSize: 10,
    fontWeight: '900',
    color: colors.primaryLight,
  },
  dayText: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.text,
  },
  eventDetails: {
    flex: 1,
  },
  eventTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 6,
  },
  eventMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: colors.textSubtle,
    fontWeight: '600',
  },
  deleteBtn: {
    padding: 6,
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
