import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import {
  ChartBar,
  Award,
  TrendingUp,
  CircleCheck,
  Clock,
  Flame,
  ChevronLeft,
  Zap,
} from 'lucide-react-native';
import { api, unpack } from '../api';
import { colors } from '../theme/colors';

export default function AnalyticsScreen({ navigation }) {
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
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <ChevronLeft size={22} color={colors.text} />
          </TouchableOpacity>
          <View>
            <Text style={styles.headerSub}>PERFORMANCE TELEMETRY</Text>
            <Text style={styles.headerTitle}>Productivity Velocity</Text>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollBody}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchAnalyticsData();
            }}
            tintColor={colors.primary}
          />
        }
      >
        {/* Score Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.scoreRow}>
            <View>
              <Text style={styles.scoreLabel}>OVERALL PRODUCTIVITY SCORE</Text>
              <View style={styles.scoreNumberRow}>
                <Text style={styles.scoreNumber}>{score}</Text>
                <Text style={styles.scoreDenominator}>/ 100</Text>
              </View>
            </View>
            <View style={styles.scoreBadge}>
              <Award size={32} color="#fbbf24" />
            </View>
          </View>

          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${Math.min(100, score)}%` }]} />
          </View>
          <Text style={styles.scoreFootnote}>Calculated across task completion, focus intervals &amp; habit streaks.</Text>
        </View>

        {/* 4 Stat Cards */}
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <TrendingUp size={18} color={colors.primaryLight} style={{ marginBottom: 6 }} />
            <Text style={styles.statValue}>{completionRate}%</Text>
            <Text style={styles.statLabel}>Completion Rate</Text>
          </View>

          <View style={styles.statCard}>
            <CircleCheck size={18} color="#10b981" style={{ marginBottom: 6 }} />
            <Text style={[styles.statValue, { color: '#10b981' }]}>{completedTasks}</Text>
            <Text style={styles.statLabel}>Tasks Completed</Text>
          </View>

          <View style={styles.statCard}>
            <Flame size={18} color="#f59e0b" style={{ marginBottom: 6 }} />
            <Text style={[styles.statValue, { color: '#f59e0b' }]}>{totalStreak}</Text>
            <Text style={styles.statLabel}>Habit Streak Days</Text>
          </View>

          <View style={styles.statCard}>
            <Clock size={18} color="#0ea5e9" style={{ marginBottom: 6 }} />
            <Text style={[styles.statValue, { color: '#0ea5e9' }]}>{totalTasks - completedTasks}</Text>
            <Text style={styles.statLabel}>Tasks In-Flight</Text>
          </View>
        </View>

        {/* Priority Severity Breakdown */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Task Priority Breakdown</Text>
          <View style={styles.priorityGrid}>
            <View style={[styles.priorityCard, { borderColor: 'rgba(239, 68, 68, 0.4)' }]}>
              <Text style={[styles.priorityCount, { color: '#ef4444' }]}>{urgentCount}</Text>
              <Text style={styles.priorityName}>Urgent</Text>
            </View>
            <View style={[styles.priorityCard, { borderColor: 'rgba(245, 158, 11, 0.4)' }]}>
              <Text style={[styles.priorityCount, { color: '#f59e0b' }]}>{highCount}</Text>
              <Text style={styles.priorityName}>High</Text>
            </View>
            <View style={[styles.priorityCard, { borderColor: 'rgba(99, 102, 241, 0.4)' }]}>
              <Text style={[styles.priorityCount, { color: '#818cf8' }]}>{mediumCount}</Text>
              <Text style={styles.priorityName}>Medium</Text>
            </View>
          </View>
        </View>

        {/* Weekly Wrap Card */}
        <View style={styles.weeklyCard}>
          <Zap size={22} color="#c084fc" style={{ marginBottom: 8 }} />
          <Text style={styles.weeklyTitle}>Continuous Growth Engine</Text>
          <Text style={styles.weeklyDesc}>
            Consistent daily execution builds sustainable momentum. Review your progress weekly to maintain velocity.
          </Text>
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
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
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
  scrollBody: {
    padding: 18,
    paddingBottom: 40,
  },
  heroCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 18,
  },
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  scoreLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textSubtle,
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  scoreNumberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  scoreNumber: {
    fontSize: 44,
    fontWeight: '900',
    color: colors.text,
  },
  scoreDenominator: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textSubtle,
  },
  scoreBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressBarBg: {
    height: 8,
    backgroundColor: colors.border,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  scoreFootnote: {
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 18,
  },
  statCard: {
    width: '48%',
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.text,
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSubtle,
  },
  sectionCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 18,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 14,
  },
  priorityGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  priorityCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
  },
  priorityCount: {
    fontSize: 20,
    fontWeight: '900',
    marginBottom: 2,
  },
  priorityName: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  weeklyCard: {
    backgroundColor: 'rgba(168, 85, 247, 0.1)',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.3)',
  },
  weeklyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#c084fc',
    marginBottom: 4,
  },
  weeklyDesc: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 18,
  },
});
