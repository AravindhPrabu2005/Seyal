import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/colors';

export default function ProfileScreen() {
  const { user, logout } = useAuth();

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to log out of Seyal?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: logout },
    ]);
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(user?.name || user?.email || 'U')[0].toUpperCase()}
          </Text>
        </View>
        <Text style={styles.name}>{user?.name || 'Seyal Member'}</Text>
        <Text style={styles.email}>{user?.email}</Text>
        <View style={styles.planBadge}>
          <Text style={styles.planText}>
            {(user?.plan || 'Free Personal').toUpperCase()} PLAN
          </Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>WORKSPACE & PLATFORM</Text>

        <View style={styles.menuItem}>
          <Text style={styles.menuLabel}>Cloud Sync Server</Text>
          <Text style={styles.menuValue}>AWS Lambda (eu-north-1)</Text>
        </View>

        <View style={styles.menuItem}>
          <Text style={styles.menuLabel}>Database Engine</Text>
          <Text style={styles.menuValue}>MongoDB Atlas Enterprise</Text>
        </View>

        <View style={styles.menuItem}>
          <Text style={styles.menuLabel}>Cross-Platform Build</Text>
          <Text style={styles.menuValue}>React Native + Expo SDK 58</Text>
        </View>

        <View style={styles.menuItem}>
          <Text style={styles.menuLabel}>App Version</Text>
          <Text style={styles.menuValue}>v2.0.0 Native</Text>
        </View>
      </View>

      <View style={styles.section}>
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <Text style={styles.logoutText}>Sign Out of Seyal</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    backgroundColor: '#ffffff',
    alignItems: 'center',
    paddingVertical: 32,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: '800',
    color: '#ffffff',
  },
  name: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
  },
  email: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
  },
  planBadge: {
    marginTop: 10,
    backgroundColor: '#dcfce7',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  planText: {
    color: '#15803d',
    fontSize: 11,
    fontWeight: '800',
  },
  section: {
    marginTop: 20,
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e2e8f0',
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
    letterSpacing: 0.5,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  menuLabel: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '600',
  },
  menuValue: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  logoutBtn: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  logoutText: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '700',
  },
});
