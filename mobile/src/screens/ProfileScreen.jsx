import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import {
  User,
  ShieldCheck,
  LogOut,
  Cloud,
  Database,
  Smartphone,
  ChevronLeft,
  Sparkles,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/colors';

export default function ProfileScreen({ navigation }) {
  const { user, logout } = useAuth();

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to log out of Seyal?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: logout },
    ]);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.topHeader}>
        <View style={styles.headerLeft}>
          {navigation?.canGoBack() && (
            <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
              <ChevronLeft size={22} color={colors.text} />
            </TouchableOpacity>
          )}
          <View>
            <Text style={styles.headerSub}>ACCOUNT SETTINGS</Text>
            <Text style={styles.headerTitle}>Profile &amp; Workspace</Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollBody}>
        {/* User Card */}
        <View style={styles.userHeroCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(user?.name || user?.email || 'U')[0].toUpperCase()}
            </Text>
          </View>
          <Text style={styles.name}>{user?.name || 'Seyal Member'}</Text>
          <Text style={styles.email}>{user?.email}</Text>
          <View style={styles.planBadge}>
            <ShieldCheck size={14} color="#10b981" />
            <Text style={styles.planText}>
              {(user?.plan || 'PRO WORKSPACE').toUpperCase()} PLAN
            </Text>
          </View>
        </View>

        {/* Platform Info Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>CLOUD &amp; ARCHITECTURE</Text>

          <View style={styles.infoCard}>
            <View style={styles.menuItem}>
              <View style={styles.menuIconBox}>
                <Cloud size={16} color={colors.primaryLight} />
              </View>
              <View style={styles.menuText}>
                <Text style={styles.menuLabel}>Compute Backend</Text>
                <Text style={styles.menuValue}>AWS Lambda (eu-north-1)</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.menuItem}>
              <View style={styles.menuIconBox}>
                <Database size={16} color="#10b981" />
              </View>
              <View style={styles.menuText}>
                <Text style={styles.menuLabel}>Database Cluster</Text>
                <Text style={styles.menuValue}>MongoDB Atlas Enterprise</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.menuItem}>
              <View style={styles.menuIconBox}>
                <Smartphone size={16} color="#f59e0b" />
              </View>
              <View style={styles.menuText}>
                <Text style={styles.menuLabel}>Client Framework</Text>
                <Text style={styles.menuValue}>React Native + Expo SDK 58</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.menuItem}>
              <View style={styles.menuIconBox}>
                <Sparkles size={16} color="#c084fc" />
              </View>
              <View style={styles.menuText}>
                <Text style={styles.menuLabel}>Native Build Version</Text>
                <Text style={styles.menuValue}>v2.0.0 Production</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Sign Out Button */}
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={handleLogout}
            activeOpacity={0.8}
          >
            <LogOut size={18} color="#ef4444" />
            <Text style={styles.logoutText}>Sign Out of Seyal</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  topHeader: {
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
  scrollBody: {
    padding: 18,
    paddingBottom: 40,
  },
  userHeroCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 26,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: {
    fontSize: 30,
    fontWeight: '900',
    color: '#ffffff',
  },
  name: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 2,
  },
  email: {
    fontSize: 13,
    color: colors.textMuted,
    marginBottom: 12,
  },
  planBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  planText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#10b981',
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textSubtle,
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  infoCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
  },
  menuIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  menuText: {
    flex: 1,
  },
  menuLabel: {
    fontSize: 12,
    color: colors.textSubtle,
    fontWeight: '600',
  },
  menuValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderRadius: 18,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ef4444',
  },
});
