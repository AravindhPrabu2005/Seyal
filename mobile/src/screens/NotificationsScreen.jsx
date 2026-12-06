import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, CheckCheck, Trash2, ShieldAlert, Volume2 } from 'lucide-react-native';
import { api, unpack } from '../api';
import { useTheme } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import { useNavigationDrawer } from '../context/NavigationDrawerContext';
import { Topbar } from '../components/Topbar';

export default function NotificationsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useTheme();
  const { permissionGranted, requestPermissions, triggerTestAlert } = useNotification();
  const { refreshCounts } = useNavigationDrawer();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await api.getNotifications();
      setNotifications(unpack(res));
      refreshCounts();
    } catch (e) {
      console.warn('Fetch notifications error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleMarkAsRead = async (id) => {
    setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, read: true } : n)));
    try {
      await api.markNotificationAsRead(id);
      refreshCounts();
    } catch {
      fetchNotifications();
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await api.markAllNotificationsAsRead();
      refreshCounts();
    } catch {
      fetchNotifications();
    }
  };

  const handleDeleteNotif = async (id) => {
    setNotifications((prev) => prev.filter((n) => n._id !== id));
    try {
      await api.deleteNotification(id);
      refreshCounts();
    } catch {
      fetchNotifications();
    }
  };

  const filteredNotifs = notifications.filter((n) => (filter === 'unread' ? !n.read : true));
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <Topbar
        title="Notifications"
        showBack={navigation?.canGoBack?.()}
        onBack={() => navigation.goBack()}
      />

      <View style={styles.header}>
        <View>
          <Text style={[styles.headerSub, { color: palette.primary }]}>INBOX &amp; ALERTS</Text>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Notifications</Text>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity
            style={[styles.pillBtn, { backgroundColor: 'rgba(16, 185, 129, 0.14)' }]}
            onPress={() => triggerTestAlert(0)}
          >
            <Volume2 size={14} color="#10b981" />
            <Text style={[styles.pillBtnText, { color: '#10b981' }]}>Test</Text>
          </TouchableOpacity>

          {unreadCount > 0 && (
            <TouchableOpacity
              style={[styles.pillBtn, { backgroundColor: palette.primaryMuted }]}
              onPress={handleMarkAllRead}
            >
              <CheckCheck size={14} color={palette.primary} />
              <Text style={[styles.pillBtnText, { color: palette.primary }]}>Read all</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {!permissionGranted && (
        <TouchableOpacity
          style={[
            styles.permCard,
            {
              backgroundColor: isDark ? 'rgba(245, 158, 11, 0.14)' : '#fffbeb',
              borderColor: isDark ? 'rgba(245, 158, 11, 0.35)' : '#fde68a',
            },
          ]}
          onPress={() => requestPermissions({ interactiveAlert: true })}
        >
          <ShieldAlert size={16} color="#d97706" />
          <Text style={styles.permText}>
            Device notifications are disabled — Tap to allow permissions
          </Text>
        </TouchableOpacity>
      )}

      <View style={styles.filterBar}>
        <TouchableOpacity
          style={[
            styles.filterChip,
            {
              backgroundColor: filter === 'all' ? palette.primary : palette.surface,
              borderColor: filter === 'all' ? palette.primary : palette.border,
            },
          ]}
          onPress={() => setFilter('all')}
        >
          <Text style={[styles.filterText, { color: filter === 'all' ? '#fff' : palette.textMuted }]}>
            All ({notifications.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.filterChip,
            {
              backgroundColor: filter === 'unread' ? palette.primary : palette.surface,
              borderColor: filter === 'unread' ? palette.primary : palette.border,
            },
          ]}
          onPress={() => setFilter('unread')}
        >
          <Text
            style={[styles.filterText, { color: filter === 'unread' ? '#fff' : palette.textMuted }]}
          >
            Unread ({unreadCount})
          </Text>
        </TouchableOpacity>
      </View>

      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      ) : (
        <FlatList
          data={filteredNotifs}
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
                fetchNotifications();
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
              <Bell size={34} color={palette.textSubtle} style={{ marginBottom: 10 }} />
              <Text style={[styles.emptyTitle, { color: palette.text }]}>All caught up!</Text>
              <Text style={[styles.emptySub, { color: palette.textMuted }]}>
                No {filter === 'unread' ? 'unread ' : ''}notifications right now.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[
                styles.notifCard,
                {
                  backgroundColor: !item.read ? palette.primaryMuted : palette.card,
                  borderColor: !item.read ? palette.primaryBorder : palette.border,
                },
              ]}
              onPress={() => handleMarkAsRead(item._id)}
              activeOpacity={0.75}
            >
              <View style={[styles.notifIconBox, { backgroundColor: palette.surfaceAlt }]}>
                <Bell size={17} color={item.read ? palette.textSubtle : palette.primary} />
              </View>

              <View style={styles.notifBody}>
                <Text style={[styles.notifTitle, { color: palette.text }]}>
                  {item.title || 'Notification'}
                </Text>
                <Text style={[styles.notifMessage, { color: palette.textMuted }]} numberOfLines={2}>
                  {item.message || item.content || 'No details provided'}
                </Text>
                <Text style={[styles.notifTime, { color: palette.textSubtle }]}>
                  {new Date(item.createdAt || Date.now()).toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => handleDeleteNotif(item._id)}
              >
                <Trash2 size={16} color={palette.textSubtle} />
              </TouchableOpacity>
            </TouchableOpacity>
          )}
        />
      )}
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
  headerTitle: { fontSize: 22, fontWeight: '900' },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  pillBtnText: { fontSize: 12, fontWeight: '800' },
  permCard: {
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  permText: { fontSize: 11.5, fontWeight: '700', color: '#b45309', flex: 1 },
  filterBar: { flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginBottom: 10 },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 11,
    borderWidth: 1,
  },
  filterText: { fontSize: 12, fontWeight: '700' },
  listContent: { paddingHorizontal: 16, gap: 10 },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    gap: 12,
  },
  notifIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBody: { flex: 1 },
  notifTitle: { fontSize: 14, fontWeight: '800' },
  notifMessage: { fontSize: 12.5, marginTop: 2, lineHeight: 17 },
  notifTime: { fontSize: 10.5, marginTop: 4, fontWeight: '600' },
  deleteBtn: { padding: 4 },
  emptyCard: {
    padding: 32,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    marginTop: 12,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', marginBottom: 4 },
  emptySub: { fontSize: 12, textAlign: 'center' },
});
