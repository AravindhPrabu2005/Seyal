import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Animated,
  Dimensions,
  ScrollView,
  Image,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  LayoutDashboard,
  Calendar,
  FileText,
  Bell,
  AlarmClock,
  CheckSquare,
  Flame,
  Timer,
  BarChart3,
  Users,
  Lock,
  LogOut,
  X,
  Volume2,
  ShieldAlert,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { useNavigationDrawer } from '../context/NavigationDrawerContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DRAWER_WIDTH = Math.min(SCREEN_WIDTH * 0.84, 305);

const SIDEBAR_NAV = [
  { route: 'Home', label: 'Dashboard', icon: LayoutDashboard },
  { route: 'Calendar', label: 'Calendar', icon: Calendar },
  { route: 'Notes', label: 'Notes', icon: FileText },
  { route: 'Reminders', label: 'Reminders', icon: Bell },
  { route: 'Alarms', label: 'Alarms', icon: AlarmClock },
  { route: 'To-Do', label: 'To-Do', icon: CheckSquare, countKey: 'todos' },
  { route: 'Habits', label: 'Habit Tracker', icon: Flame, countKey: 'habits' },
  { route: 'Focus', label: 'Focus Timer', icon: Timer },
  { route: 'Analytics', label: 'Analytics', icon: BarChart3 },
  { route: 'Teams', label: 'Team Workspaces', icon: Users },
];

export function SidebarDrawer() {
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useTheme();
  const { user, logout } = useAuth();
  const { permissionGranted, requestPermissions, triggerTestAlert } = useNotification();
  const { drawerOpen, closeDrawer, currentRoute, counts, navigateTo } = useNavigationDrawer();

  const slideAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (drawerOpen) {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 210,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 210,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      slideAnim.setValue(-DRAWER_WIDTH);
      fadeAnim.setValue(0);
    }
  }, [drawerOpen]);

  const handleLogout = () => {
    closeDrawer();
    Alert.alert('Sign Out', 'Are you sure you want to log out of Seyal?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: logout },
    ]);
  };

  if (!drawerOpen) return null;

  const plan = (user?.plan || 'free').toLowerCase();
  const planColors =
    plan === 'enterprise'
      ? { bg: 'rgba(147, 51, 234, 0.12)', text: '#9333ea', border: 'rgba(147, 51, 234, 0.3)' }
      : plan === 'team'
      ? { bg: 'rgba(99, 102, 241, 0.12)', text: '#6366f1', border: 'rgba(99, 102, 241, 0.3)' }
      : { bg: 'rgba(16, 185, 129, 0.12)', text: '#10b981', border: 'rgba(16, 185, 129, 0.3)' };

  return (
    <Modal
      visible={drawerOpen}
      transparent
      animationType="none"
      onRequestClose={closeDrawer}
      statusBarTranslucent
    >
      <View style={styles.root}>
        {/* Backdrop */}
        <Animated.View
          style={[
            styles.backdrop,
            { backgroundColor: palette.backdrop, opacity: fadeAnim },
          ]}
        >
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={closeDrawer} />
        </Animated.View>

        {/* Slide-Over Sidebar Panel (matches PWA Sidebar.jsx) */}
        <Animated.View
          style={[
            styles.drawer,
            {
              width: DRAWER_WIDTH,
              backgroundColor: palette.surface,
              borderRightColor: palette.border,
              paddingTop: Math.max(insets.top, 12) + 6,
              paddingBottom: Math.max(insets.bottom, 14) + 8,
              transform: [{ translateX: slideAnim }],
            },
          ]}
        >
          {/* 1. Brand Header */}
          <View style={styles.brandHeader}>
            <TouchableOpacity
              style={styles.brandLeft}
              onPress={() => navigateTo('Home')}
              activeOpacity={0.7}
            >
              <Image
                source={require('../../assets/logo.png')}
                style={styles.logoImg}
                resizeMode="contain"
              />
              <View>
                <View style={styles.brandTitleRow}>
                  <Text style={[styles.brandName, { color: palette.text }]}>Seyal</Text>
                  <View
                    style={[
                      styles.planBadge,
                      { backgroundColor: planColors.bg, borderColor: planColors.border },
                    ]}
                  >
                    <Text style={[styles.planBadgeText, { color: planColors.text }]}>
                      {plan.toUpperCase()}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.brandSub, { color: palette.textMuted }]}>
                  Productivity Workspace
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: palette.surfaceAlt }]}
              onPress={closeDrawer}
            >
              <X size={19} color={palette.textMuted} />
            </TouchableOpacity>
          </View>

          {/* 2. Multi-Color Brand Hairline Accent */}
          <View style={styles.hairlineRow}>
            <View style={[styles.hairSeg, { backgroundColor: '#ef4444' }]} />
            <View style={[styles.hairSeg, { backgroundColor: '#10b981' }]} />
            <View style={[styles.hairSeg, { backgroundColor: '#f59e0b' }]} />
            <View style={[styles.hairSeg, { backgroundColor: '#3b82f6' }]} />
          </View>

          {/* 3. Workspace Switcher Pill */}
          <View
            style={[
              styles.workspaceCard,
              {
                backgroundColor: isDark ? 'rgba(99, 102, 241, 0.14)' : '#eef2ff',
                borderColor: isDark ? 'rgba(99, 102, 241, 0.35)' : '#c7d2fe',
              },
            ]}
          >
            <View style={styles.workspaceCardLeft}>
              <Lock size={13} color={palette.indigo} />
              <Text style={[styles.workspaceCardTitle, { color: palette.indigo }]}>
                Private Workspace
              </Text>
            </View>
            <Text style={[styles.workspaceCardTag, { color: palette.indigo }]}>Active</Text>
          </View>

          {/* 4. Notification Permission Quick Alert (if not granted) */}
          {!permissionGranted && (
            <TouchableOpacity
              style={[
                styles.permAlert,
                {
                  backgroundColor: isDark ? 'rgba(245, 158, 11, 0.15)' : '#fffbeb',
                  borderColor: isDark ? 'rgba(245, 158, 11, 0.35)' : '#fde68a',
                },
              ]}
              onPress={() => {
                closeDrawer();
                requestPermissions({ interactiveAlert: true });
              }}
            >
              <ShieldAlert size={15} color="#d97706" />
              <Text style={styles.permAlertText}>Enable Device Notifications</Text>
            </TouchableOpacity>
          )}

          {/* 5. Navigation Items List */}
          <ScrollView showsVerticalScrollIndicator={false} style={styles.navScroll}>
            {SIDEBAR_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = currentRoute === item.route;
              const count = item.countKey ? counts?.[item.countKey] || 0 : 0;

              return (
                <TouchableOpacity
                  key={item.route}
                  activeOpacity={0.75}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    navigateTo(item.route);
                  }}
                  style={[
                    styles.navItem,
                    isActive && {
                      backgroundColor: isDark ? 'rgba(139, 92, 246, 0.16)' : '#faf5ff',
                      borderColor: isDark ? 'rgba(139, 92, 246, 0.4)' : '#e9d5ff',
                      borderWidth: 1,
                    },
                  ]}
                >
                  <View style={styles.navItemLeft}>
                    <Icon
                      size={17}
                      color={isActive ? palette.primary : palette.textMuted}
                      strokeWidth={isActive ? 2.3 : 1.9}
                    />
                    <Text
                      style={[
                        styles.navLabel,
                        { color: isActive ? palette.primary : palette.textSecondary },
                        isActive && { fontWeight: '800' },
                      ]}
                    >
                      {item.label}
                    </Text>
                  </View>

                  <View style={styles.navRight}>
                    {count > 0 && (
                      <View
                        style={[
                          styles.countBadge,
                          {
                            backgroundColor: isActive ? palette.primary : palette.surfaceAlt,
                            borderColor: isActive ? palette.primary : palette.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.countText,
                            { color: isActive ? '#ffffff' : palette.textMuted },
                          ]}
                        >
                          {count}
                        </Text>
                      </View>
                    )}
                    {isActive && (
                      <View style={[styles.activeDot, { backgroundColor: palette.primary }]} />
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}

            {/* Test Notification Button right inside Sidebar */}
            <TouchableOpacity
              style={[
                styles.testNotifBtn,
                {
                  backgroundColor: palette.surfaceAlt,
                  borderColor: palette.border,
                },
              ]}
              onPress={() => {
                closeDrawer();
                triggerTestAlert(0);
              }}
            >
              <Volume2 size={15} color="#10b981" />
              <Text style={[styles.testNotifText, { color: palette.textSecondary }]}>
                Test Device Alert
              </Text>
            </TouchableOpacity>
          </ScrollView>

          {/* 6. Workspace Tier Card */}
          <TouchableOpacity
            style={[
              styles.tierCard,
              { backgroundColor: palette.bg, borderColor: palette.border },
            ]}
            onPress={() => navigateTo('Profile')}
          >
            <View style={styles.tierTopRow}>
              <Text style={[styles.tierCaption, { color: palette.textMuted }]}>
                WORKSPACE TIER
              </Text>
              <View style={[styles.tierPill, { backgroundColor: planColors.bg }]}>
                <Text style={[styles.tierPillText, { color: planColors.text }]}>
                  {plan.toUpperCase()}
                </Text>
              </View>
            </View>
            <View style={styles.tierBottomRow}>
              <Text style={[styles.tierTitle, { color: palette.text }]}>
                {plan === 'enterprise'
                  ? 'Enterprise Org'
                  : plan === 'team'
                  ? 'Team Workspace'
                  : 'Individual Plan'}
              </Text>
              <Text style={[styles.tierAction, { color: palette.primary }]}>Profile →</Text>
            </View>
          </TouchableOpacity>

          {/* 7. User Footer Profile */}
          <View style={[styles.footer, { borderTopColor: palette.border }]}>
            <View
              style={[
                styles.userCard,
                { backgroundColor: palette.bg, borderColor: palette.border },
              ]}
            >
              <TouchableOpacity
                style={styles.userLeft}
                onPress={() => navigateTo('Profile')}
              >
                <View style={[styles.userAvatar, { backgroundColor: palette.primary }]}>
                  <Text style={styles.userAvatarText}>
                    {(user?.name || user?.email || 'S').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.userName, { color: palette.text }]} numberOfLines={1}>
                    {user?.name || 'Seyal User'}
                  </Text>
                  <Text style={[styles.userEmail, { color: palette.textMuted }]} numberOfLines={1}>
                    {user?.email || 'member@seyal.app'}
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                <LogOut size={16} color="#f43f5e" />
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  drawer: {
    height: '100%',
    borderRightWidth: 1,
    paddingHorizontal: 14,
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoImg: {
    width: 34,
    height: 34,
    borderRadius: 9,
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandName: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  planBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 5,
    borderWidth: 1,
  },
  planBadgeText: {
    fontSize: 9,
    fontWeight: '800',
  },
  brandSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  closeBtn: {
    padding: 7,
    borderRadius: 10,
  },
  hairlineRow: {
    flexDirection: 'row',
    height: 2,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 12,
    opacity: 0.75,
  },
  hairSeg: {
    flex: 1,
  },
  workspaceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
  },
  workspaceCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  workspaceCardTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  workspaceCardTag: {
    fontSize: 10,
    fontWeight: '800',
  },
  permAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
  },
  permAlertText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#b45309',
  },
  navScroll: {
    flex: 1,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 3,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  navItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  navLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  navRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countBadge: {
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 10,
    borderWidth: 1,
  },
  countText: {
    fontSize: 10,
    fontWeight: '800',
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  testNotifBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  testNotifText: {
    fontSize: 12,
    fontWeight: '700',
  },
  tierCard: {
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 6,
  },
  tierTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  tierCaption: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  tierPill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  tierPillText: {
    fontSize: 9,
    fontWeight: '800',
  },
  tierBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tierTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  tierAction: {
    fontSize: 11,
    fontWeight: '700',
  },
  footer: {
    paddingTop: 10,
    marginTop: 10,
    borderTopWidth: 1,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  userLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  userAvatar: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  userName: {
    fontSize: 12,
    fontWeight: '700',
  },
  userEmail: {
    fontSize: 10,
  },
  logoutBtn: {
    padding: 6,
    borderRadius: 8,
  },
});
