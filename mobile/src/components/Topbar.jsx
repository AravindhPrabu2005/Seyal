import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Menu,
  ChevronRight,
  ChevronLeft,
  Lock,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Bell,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { useNavigationDrawer } from '../context/NavigationDrawerContext';

/**
 * Topbar matching PWA's Topbar.jsx:
 * - Hamburger menu trigger (or Back arrow on sub-pages + menu trigger)
 * - Breadcrumb: Private Space > Active Section
 * - Theme toggle, Sound toggle, Notifications Inbox Bell with badge, Profile avatar
 */
export function Topbar({ title = 'Dashboard', showBack = false, onBack }) {
  const insets = useSafeAreaInsets();
  const { isDark, toggleTheme, palette } = useTheme();
  const { user } = useAuth();
  const { soundEnabled, setSoundEnabled, permissionGranted } = useNotification();
  const { openDrawer, counts, navigateTo } = useNavigationDrawer();

  const initial = (user?.name || user?.email || 'U').charAt(0).toUpperCase();

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: Math.max(insets.top, 10) + 4,
          backgroundColor: palette.surface,
          borderBottomColor: palette.border,
        },
      ]}
    >
      {/* Left: Hamburger + Optional Back + Breadcrumb */}
      <View style={styles.left}>
        {showBack && onBack ? (
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: palette.surfaceAlt }]}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onBack();
            }}
            accessibilityLabel="Go back"
          >
            <ChevronLeft size={19} color={palette.text} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: palette.surfaceAlt }]}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              openDrawer();
            }}
            accessibilityLabel="Open Navigation Sidebar"
          >
            <Menu size={19} color={palette.text} />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.breadcrumbWrap}
          onPress={() => openDrawer()}
          activeOpacity={0.7}
        >
          <View style={styles.workspaceNode}>
            <Lock size={11} color={palette.primary} />
            <Text style={[styles.workspaceText, { color: palette.textMuted }]} numberOfLines={1}>
              Personal
            </Text>
          </View>
          <ChevronRight size={12} color={palette.textSubtle} />
          <View
            style={[
              styles.sectionPill,
              {
                backgroundColor: palette.surfaceAlt,
                borderColor: palette.border,
              },
            ]}
          >
            <Text style={[styles.sectionText, { color: palette.text }]} numberOfLines={1}>
              {title}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Right: Theme Toggle, Sound Toggle, Notifications Bell, Avatar */}
      <View style={styles.right}>
        <TouchableOpacity
          style={[
            styles.actionBtn,
            { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
          ]}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            toggleTheme();
          }}
          accessibilityLabel="Toggle Light or Dark Theme"
        >
          {isDark ? (
            <Sun size={16} color="#fbbf24" />
          ) : (
            <Moon size={16} color="#4f46e5" />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.actionBtn,
            { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
          ]}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setSoundEnabled(!soundEnabled);
          }}
          accessibilityLabel="Toggle Alert Sound"
        >
          {soundEnabled ? (
            <Volume2 size={16} color="#0ea5e9" />
          ) : (
            <VolumeX size={16} color={palette.textSubtle} />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.actionBtn,
            { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
          ]}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            navigateTo('Notifications');
          }}
          accessibilityLabel="Notifications Inbox"
        >
          <Bell size={16} color={palette.primary} />
          {(counts?.unreadNotifs > 0 || !permissionGranted) && (
            <View
              style={[
                styles.badge,
                { backgroundColor: !permissionGranted ? '#f59e0b' : '#e11d48' },
              ]}
            >
              <Text style={styles.badgeText}>
                {counts?.unreadNotifs > 0
                  ? counts.unreadNotifs > 9
                    ? '9+'
                    : counts.unreadNotifs
                  : '!'}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.avatarBtn,
            { backgroundColor: palette.primary, borderColor: palette.border },
          ]}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            navigateTo('Profile');
          }}
          accessibilityLabel="Profile"
        >
          {user?.avatar ? (
            <Image source={{ uri: user.avatar }} style={styles.avatarImg} />
          ) : (
            <Text style={styles.avatarText}>{initial}</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  breadcrumbWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
    minWidth: 0,
  },
  workspaceNode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  workspaceText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
    borderWidth: 1,
    flexShrink: 1,
  },
  sectionText: {
    fontSize: 12,
    fontWeight: '800',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '900',
  },
  avatarBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
});
