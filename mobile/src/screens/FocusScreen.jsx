import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Vibration,
  Platform,
  Alert,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  Timer,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  ChevronLeft,
  Flame,
  Award,
} from 'lucide-react-native';
import { api, unpack } from '../api';
import { colors } from '../theme/colors';

const MODES = [
  { id: 'pomodoro', label: 'Pomodoro (25m)', duration: 25 * 60 },
  { id: 'shortBreak', label: 'Short Break (5m)', duration: 5 * 60 },
  { id: 'longBreak', label: 'Long Break (15m)', duration: 15 * 60 },
];

export default function FocusScreen({ navigation }) {
  const [activeMode, setActiveMode] = useState('pomodoro');
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [completedSessions, setCompletedSessions] = useState(0);

  useEffect(() => {
    let timer = null;
    if (isRunning && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && isRunning) {
      setIsRunning(false);
      setCompletedSessions((prev) => prev + 1);
      Vibration.vibrate([500, 500, 500]);
      // Log session to backend
      const durationMins = activeMode === 'pomodoro' ? 25 : activeMode === 'shortBreak' ? 5 : 15;
      api.logFocusSession({ duration: durationMins, mode: activeMode }).catch(() => {});
      Alert.alert('Session Complete! 🎉', 'Great work staying in deep flow. Take a mindful breath!');
    }
    return () => clearInterval(timer);
  }, [isRunning, timeLeft, activeMode]);

  const selectMode = (mode) => {
    Haptics.selectionAsync().catch(() => {});
    setIsRunning(false);
    setActiveMode(mode.id);
    setTimeLeft(mode.duration);
  };

  const toggleTimer = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setIsRunning(!isRunning);
  };

  const resetTimer = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setIsRunning(false);
    const m = MODES.find((item) => item.id === activeMode);
    setTimeLeft(m ? m.duration : 25 * 60);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const currentModeObj = MODES.find((m) => m.id === activeMode);
  const progressPercent = Math.round(
    ((currentModeObj.duration - timeLeft) / currentModeObj.duration) * 100
  );

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {navigation?.canGoBack() && (
            <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
              <ChevronLeft size={22} color={colors.text} />
            </TouchableOpacity>
          )}
          <View>
            <Text style={styles.headerSub}>DEEP WORK ENGINE</Text>
            <Text style={styles.headerTitle}>Focus Timer</Text>
          </View>
        </View>
      </View>

      {/* Mode Switcher */}
      <View style={styles.modeRow}>
        {MODES.map((mode) => {
          const isSelected = activeMode === mode.id;
          return (
            <TouchableOpacity
              key={mode.id}
              style={[styles.modePill, isSelected && styles.modePillActive]}
              onPress={() => selectMode(mode)}
            >
              <Text style={[styles.modeText, isSelected && styles.modeTextActive]}>
                {mode.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Circular Timer Display */}
      <View style={styles.timerCircleWrapper}>
        <View
          style={[
            styles.timerCircle,
            isRunning && { borderColor: colors.primary, shadowColor: colors.primary },
          ]}
        >
          <Text style={styles.timerDisplay}>{formatTime(timeLeft)}</Text>
          <Text style={styles.sessionStatus}>
            {isRunning ? '🎯 IN DEEP FLOW' : 'INTERVAL PAUSED'}
          </Text>
          <Text style={styles.progressText}>{progressPercent}% Elapsed</Text>
        </View>
      </View>

      {/* Control Buttons */}
      <View style={styles.controlsRow}>
        <TouchableOpacity style={styles.resetBtn} onPress={resetTimer}>
          <RotateCcw size={18} color={colors.textMuted} />
          <Text style={styles.resetText}>Reset</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.primaryActionBtn, isRunning && styles.pauseBtn]}
          onPress={toggleTimer}
          activeOpacity={0.85}
        >
          {isRunning ? (
            <>
              <Pause size={20} color="#fff" />
              <Text style={styles.primaryActionText}>Pause</Text>
            </>
          ) : (
            <>
              <Play size={20} color="#fff" fill="#fff" />
              <Text style={styles.primaryActionText}>Start Deep Work</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Stats footer */}
      <View style={styles.statsCard}>
        <View style={styles.statCol}>
          <Text style={styles.statNum}>{completedSessions}</Text>
          <Text style={styles.statLabel}>Sessions Completed</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statCol}>
          <Text style={[styles.statNum, { color: colors.primaryLight }]}>
            {completedSessions * 25}m
          </Text>
          <Text style={styles.statLabel}>Total Focus Logged</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: 20,
    justifyContent: 'space-between',
    paddingBottom: 40,
  },
  header: {
    paddingTop: 54,
    paddingBottom: 16,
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
    fontSize: 22,
    fontWeight: '900',
    color: colors.text,
  },
  modeRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 10,
  },
  modePill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  modePillActive: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSubtle,
  },
  modeTextActive: {
    color: colors.text,
    fontWeight: '800',
  },
  timerCircleWrapper: {
    alignItems: 'center',
    marginVertical: 16,
  },
  timerCircle: {
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: colors.card,
    borderWidth: 8,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerDisplay: {
    fontSize: 52,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -1,
  },
  sessionStatus: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primaryLight,
    letterSpacing: 0.8,
    marginTop: 6,
  },
  progressText: {
    fontSize: 12,
    color: colors.textSubtle,
    marginTop: 4,
    fontWeight: '600',
  },
  controlsRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  resetText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textMuted,
  },
  primaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 16,
    borderRadius: 18,
  },
  pauseBtn: {
    backgroundColor: '#f59e0b',
  },
  primaryActionText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
  },
  statsCard: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statCol: {
    alignItems: 'center',
  },
  statNum: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.text,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSubtle,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: colors.border,
  },
});
