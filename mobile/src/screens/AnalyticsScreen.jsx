import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Award, TrendingUp, CircleCheck, Clock, Flame, Zap } from 'lucide-react-native';
import { api, unpack } from '../api';
import { useTheme } from '../context/ThemeContext';
import { Topbar } from '../components/Topbar';

export default function AnalyticsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();

  const [analytics, setAnalytics] = useState(null);
  const [todos, setTodos] = useState([]);
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchAnalyticsData();
  }, []);

  const fetchAnalyticsData = async () => {
    try {
      const [statsRes, todosRes, habitsRes] = await Promise.all([
        api.getAnalytics().catch(() => ({ data: null })),
        api.getTodos().catch(() => ({ data: [] })),
        api.getHabits().catch(() => ({ data: [] })),
      ]);
      setAnalytics(unpack(statsRes, null));
      setTodos(unpack(todosRes));
      setHabits(unpack(habitsRes));
    } catch (e) {
      console.warn('Analytics fetch error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const score = analytics?.score || 85;
  const completedTasks = todos.filter((t) => t.completed).length;
  const totalTasks = todos.length;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 100;
  const urgentCount = todos.filter((t) => t.priority === 'urgent').length;
  const highCount = todos.filter((t) => t.priority === 'high').length;
  const mediumCount = todos.filter((t) => t.priority === 'medium').length;
  const totalStreak = habits.reduce((acc, h) => acc + (h.streak || 0), 0);

  if (loading && !refreshing) {
    return (
      <View style={[styles.container, { backgroundColor: palette.bg }]}>
        <Topbar
          title="Analytics"
          showBack={navigation?.canGoBack?.()}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <Topbar
        title="Analytics"
        showBack={navigation?.canGoBack?.()}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollBody,
          { paddingBottom: Math.max(insets.bottom, 20) + 28 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchAnalyticsData();
            }}
            tintColor={palette.primary}
          />
        }
      >
        <View
          style={[styles.heroCard, { backgroundColor: palette.card, borderColor: palette.border }]}
        >
          <View style={styles.scoreRow}>
            <View>
              <Text style={[styles.scoreLabel, { color: palette.textSubtle }]}>
                OVERALL PRODUCTIVITY SCORE
              </Text>
              <View style={styles.scoreNumberRow}>
                <Text style={[styles.scoreNumber, { color: palette.text }]}>{score}</Text>
                <Text style={[styles.scoreDenominator, { color: palette.textMuted }]}>/ 100</Text>
              </View>
            </View>
            <View style={[styles.scoreBadge, { backgroundColor: 'rgba(251, 191, 36, 0.14)' }]}>
              <Award size={32} color="#fbbf24" />
            </View>
          </View>

          <View style={[styles.progressBarBg, { backgroundColor: palette.surfaceAlt }]}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${Math.min(100, score)}%`, backgroundColor: palette.primary },
              ]}
            />
          </View>
          <Text style={[styles.scoreFootnote, { color: palette.textMuted }]}>
            Calculated across task completion, focus intervals &amp; habit streaks.
          </Text>
        </View>

        <View style={styles.statsGrid}>
          <View
            style={[styles.statCard, { backgroundColor: palette.card, borderColor: palette.border }]}
          >
            <TrendingUp size={18} color={palette.primary} style={{ marginBottom: 6 }} />
            <Text style={[styles.statValue, { color: palette.text }]}>{completionRate}%</Text>
            <Text style={[styles.statLabel, { color: palette.textMuted }]}>Completion Rate</Text>
          </View>

          <View
            style={[styles.statCard, { backgroundColor: palette.card, borderColor: palette.border }]}
          >
            <CircleCheck size={18} color="#10b981" style={{ marginBottom: 6 }} />
            <Text style={[styles.statValue, { color: '#10b981' }]}>{completedTasks}</Text>
            <Text style={[styles.statLabel, { color: palette.textMuted }]}>Tasks Completed</Text>
          </View>

          <View
            style={[styles.statCard, { backgroundColor: palette.card, borderColor: palette.border }]}
          >
            <Flame size={18} color="#f59e0b" style={{ marginBottom: 6 }} />
            <Text style={[styles.statValue, { color: '#f59e0b' }]}>{totalStreak}</Text>
            <Text style={[styles.statLabel, { color: palette.textMuted }]}>Habit Streak Days</Text>
          </View>

          <View
            style={[styles.statCard, { backgroundColor: palette.card, borderColor: palette.border }]}
          >
            <Clock size={18} color="#0ea5e9" style={{ marginBottom: 6 }} />
            <Text style={[styles.statValue, { color: '#0ea5e9' }]}>
              {totalTasks - completedTasks}
            </Text>
            <Text style={[styles.statLabel, { color: palette.textMuted }]}>Tasks Pending</Text>
          </View>
        </View>

        <View
          style={[
            styles.sectionCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            Task Priority Breakdown
          </Text>
          <View style={styles.priorityGrid}>
            <View style={[styles.priorityCard, { borderColor: 'rgba(239, 68, 68, 0.4)' }]}>
              <Text style={[styles.priorityCount, { color: '#ef4444' }]}>{urgentCount}</Text>
              <Text style={[styles.priorityName, { color: palette.textMuted }]}>Urgent</Text>
            </View>
            <View style={[styles.priorityCard, { borderColor: 'rgba(245, 158, 11, 0.4)' }]}>
              <Text style={[styles.priorityCount, { color: '#f59e0b' }]}>{highCount}</Text>
              <Text style={[styles.priorityName, { color: palette.textMuted }]}>High</Text>
            </View>
            <View style={[styles.priorityCard, { borderColor: 'rgba(99, 102, 241, 0.4)' }]}>
              <Text style={[styles.priorityCount, { color: '#6366f1' }]}>{mediumCount}</Text>
              <Text style={[styles.priorityName, { color: palette.textMuted }]}>Medium</Text>
            </View>
          </View>
        </View>

        <View
          style={[
            styles.weeklyCard,
            { backgroundColor: palette.card, borderColor: palette.primaryBorder },
          ]}
        >
          <Zap size={22} color={palette.primary} style={{ marginBottom: 8 }} />
          <Text style={[styles.weeklyTitle, { color: palette.text }]}>
            Continuous Growth Engine
          </Text>
          <Text style={[styles.weeklyDesc, { color: palette.textMuted }]}>
            Consistent daily execution builds sustainable momentum. Review your progress weekly to
            maintain velocity.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollBody: { padding: 16 },
  heroCard: {
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    marginBottom: 16,
  },
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  scoreLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  scoreNumberRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 4 },
  scoreNumber: { fontSize: 38, fontWeight: '900' },
  scoreDenominator: { fontSize: 16, fontWeight: '700' },
  scoreBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBarBg: { height: 8, borderRadius: 4, overflow: 'hidden', marginBottom: 10 },
  progressBarFill: { height: '100%', borderRadius: 4 },
  scoreFootnote: { fontSize: 11.5 },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  statCard: {
    width: '48.3%',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
  },
  statValue: { fontSize: 22, fontWeight: '900' },
  statLabel: { fontSize: 11.5, fontWeight: '600', marginTop: 2 },
  sectionCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', marginBottom: 12 },
  priorityGrid: { flexDirection: 'row', gap: 10 },
  priorityCard: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  priorityCount: { fontSize: 20, fontWeight: '900' },
  priorityName: { fontSize: 11, fontWeight: '700', marginTop: 2 },
  weeklyCard: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
  },
  weeklyTitle: { fontSize: 15, fontWeight: '800', marginBottom: 4 },
  weeklyDesc: { fontSize: 12.5, lineHeight: 18 },
});
