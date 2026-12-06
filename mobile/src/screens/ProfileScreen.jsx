import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  Switch,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ShieldCheck,
  LogOut,
  Cloud,
  Database,
  Smartphone,
  Sparkles,
  Bell,
  Moon,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import { Topbar } from '../components/Topbar';

export default function ProfileScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const { palette, isDark, toggleTheme } = useTheme();
  const { permissionGranted, requestPermissions, triggerTestAlert } = useNotification();

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to log out of Seyal?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: logout },
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <Topbar
        title="Profile"
        showBack={navigation?.canGoBack?.()}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollBody,
          { paddingBottom: Math.max(insets.bottom, 20) + 28 },
        ]}
      >
        <View
          style={[
            styles.userHeroCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={[styles.avatar, { backgroundColor: palette.primary }]}>
            <Text style={styles.avatarText}>
              {(user?.name || user?.email || 'U')[0].toUpperCase()}
            </Text>
          </View>
          <Text style={[styles.name, { color: palette.text }]}>
            {user?.name || 'Seyal Member'}
          </Text>
          <Text style={[styles.email, { color: palette.textMuted }]}>{user?.email}</Text>
          <View style={styles.planBadge}>
            <ShieldCheck size={14} color="#10b981" />
            <Text style={styles.planText}>
              {(user?.plan || 'FREE').toUpperCase()} PLAN
            </Text>
          </View>
        </View>

        {/* Preferences Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: palette.textSubtle }]}>PREFERENCES</Text>
          <View
            style={[
              styles.infoCard,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <View style={styles.menuItem}>
              <View style={[styles.menuIconBox, { backgroundColor: palette.primaryMuted }]}>
                <Moon size={16} color={palette.primary} />
              </View>
              <View style={styles.menuText}>
                <Text style={[styles.menuLabel, { color: palette.text }]}>Dark Appearance</Text>
                <Text style={[styles.menuValue, { color: palette.textMuted }]}>
                  {isDark ? 'Zinc Dark Mode' : 'Clean Light Mode (PWA Default)'}
                </Text>
              </View>
              <Switch
                value={isDark}
                onValueChange={toggleTheme}
                trackColor={{ false: palette.border, true: palette.primary }}
                thumbColor="#ffffff"
              />
            </View>

            <View style={[styles.divider, { backgroundColor: palette.border }]} />

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() =>
                permissionGranted
                  ? triggerTestAlert(0)
                  : requestPermissions({ interactiveAlert: true })
              }
            >
              <View style={[styles.menuIconBox, { backgroundColor: 'rgba(16, 185, 129, 0.14)' }]}>
                <Bell size={16} color="#10b981" />
              </View>
              <View style={styles.menuText}>
                <Text style={[styles.menuLabel, { color: palette.text }]}>
                  Device Notifications
                </Text>
                <Text style={[styles.menuValue, { color: palette.textMuted }]}>
                  {permissionGranted ? 'Enabled — Tap to test alert' : 'Disabled — Tap to enable'}
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* Architecture */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: palette.textSubtle }]}>
            CLOUD &amp; ARCHITECTURE
          </Text>
          <View
            style={[
              styles.infoCard,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <View style={styles.menuItem}>
              <View style={[styles.menuIconBox, { backgroundColor: palette.primaryMuted }]}>
                <Cloud size={16} color={palette.primary} />
              </View>
              <View style={styles.menuText}>
                <Text style={[styles.menuLabel, { color: palette.text }]}>Compute Backend</Text>
                <Text style={[styles.menuValue, { color: palette.textMuted }]}>
                  AWS Lambda (eu-north-1)
                </Text>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: palette.border }]} />

            <View style={styles.menuItem}>
              <View style={[styles.menuIconBox, { backgroundColor: 'rgba(16, 185, 129, 0.14)' }]}>
                <Database size={16} color="#10b981" />
              </View>
              <View style={styles.menuText}>
                <Text style={[styles.menuLabel, { color: palette.text }]}>Database Cluster</Text>
                <Text style={[styles.menuValue, { color: palette.textMuted }]}>
                  MongoDB Atlas Enterprise
                </Text>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: palette.border }]} />

            <View style={styles.menuItem}>
              <View style={[styles.menuIconBox, { backgroundColor: 'rgba(245, 158, 11, 0.14)' }]}>
                <Smartphone size={16} color="#f59e0b" />
              </View>
              <View style={styles.menuText}>
                <Text style={[styles.menuLabel, { color: palette.text }]}>Client Framework</Text>
                <Text style={[styles.menuValue, { color: palette.textMuted }]}>
                  React Native + Expo SDK 58
                </Text>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: palette.border }]} />

            <View style={styles.menuItem}>
              <View style={[styles.menuIconBox, { backgroundColor: 'rgba(192, 132, 252, 0.14)' }]}>
                <Sparkles size={16} color="#9333ea" />
              </View>
              <View style={styles.menuText}>
                <Text style={[styles.menuLabel, { color: palette.text }]}>Release Build</Text>
                <Text style={[styles.menuValue, { color: palette.textMuted }]}>
                  v2.0.0 Production
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.8}>
            <LogOut size={18} color="#ef4444" />
            <Text style={styles.logoutText}>Sign Out of Seyal</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollBody: { padding: 16 },
  userHeroCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
    marginBottom: 20,
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarText: { color: '#ffffff', fontSize: 28, fontWeight: '900' },
  name: { fontSize: 20, fontWeight: '900' },
  email: { fontSize: 13, marginTop: 2, marginBottom: 10 },
  planBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  planText: { fontSize: 11, fontWeight: '800', color: '#10b981' },
  section: { marginBottom: 18 },
  sectionTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  infoCard: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  menuIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuText: { flex: 1 },
  menuLabel: { fontSize: 13.5, fontWeight: '700' },
  menuValue: { fontSize: 11.5, marginTop: 1 },
  divider: { height: 1 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.25)',
  },
  logoutText: { color: '#ef4444', fontSize: 14, fontWeight: '800' },
});
