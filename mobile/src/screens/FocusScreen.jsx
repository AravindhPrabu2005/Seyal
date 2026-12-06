import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Vibration,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Play, Pause, RotateCcw } from 'lucide-react-native';
import { api } from '../api';
import { useTheme } from '../context/ThemeContext';
import { Topbar } from '../components/Topbar';

const MODES = [
  { id: 'pomodoro', label: 'Pomodoro (25m)', duration: 25 * 60 },
  { id: 'shortBreak', label: 'Short Break (5m)', duration: 5 * 60 },
  { id: 'longBreak', label: 'Long Break (15m)', duration: 15 * 60 },
];

export default function FocusScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();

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
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <Topbar
        title="Focus Timer"
        showBack={navigation?.canGoBack?.()}
        onBack={() => navigation.goBack()}
      />

      <View
        style={[
          styles.body,
          { paddingBottom: Math.max(insets.bottom, 20) + 18 },
        ]}
      >
        <View
          style={[
            styles.modeRow,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          {MODES.map((mode) => {
            const isSelected = activeMode === mode.id;
            return (
              <TouchableOpacity
                key={mode.id}
                style={[
                  styles.modePill,
                  isSelected && { backgroundColor: palette.primary },
                ]}
                onPress={() => selectMode(mode)}
              >
                <Text
                  style={[
                    styles.modeText,
                    { color: isSelected ? '#ffffff' : palette.textMuted },
                  ]}
                >
                  {mode.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.timerCircleWrapper}>
          <View
            style={[
              styles.timerCircle,
              {
                backgroundColor: palette.card,
                borderColor: isRunning ? palette.primary : palette.border,
              },
            ]}
          >
            <Text style={[styles.timerDisplay, { color: palette.text }]}>
              {formatTime(timeLeft)}
            </Text>
            <Text style={[styles.sessionStatus, { color: palette.primary }]}>
              {isRunning ? '🎯 IN DEEP FLOW' : 'INTERVAL PAUSED'}
            </Text>
            <Text style={[styles.progressText, { color: palette.textMuted }]}>
              {progressPercent}% Elapsed
            </Text>
          </View>
        </View>

        <View style={styles.controlsRow}>
          <TouchableOpacity
            style={[
              styles.resetBtn,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
            onPress={resetTimer}
          >
            <RotateCcw size={18} color={palette.textMuted} />
            <Text style={[styles.resetText, { color: palette.textMuted }]}>Reset</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.primaryActionBtn,
              { backgroundColor: isRunning ? '#f59e0b' : palette.primary },
            ]}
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

        <View
          style={[
            styles.statsCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.statCol}>
            <Text style={[styles.statNum, { color: palette.text }]}>{completedSessions}</Text>
            <Text style={[styles.statLabel, { color: palette.textMuted }]}>
              Sessions Completed
            </Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
          <View style={styles.statCol}>
            <Text style={[styles.statNum, { color: palette.primary }]}>
              {completedSessions * 25}m
            </Text>
            <Text style={[styles.statLabel, { color: palette.textMuted }]}>
              Total Focus Logged
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  body: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 14,
    justifyContent: 'space-between',
  },
  modeRow: {
    flexDirection: 'row',
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
  },
  modePill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    alignItems: 'center',
  },
  modeText: { fontSize: 11, fontWeight: '700' },
  timerCircleWrapper: { alignItems: 'center', justifyContent: 'center' },
  timerCircle: {
    width: 245,
    height: 245,
    borderRadius: 125,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  timerDisplay: { fontSize: 54, fontWeight: '900', letterSpacing: -1 },
  sessionStatus: { fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  progressText: { fontSize: 12, fontWeight: '600' },
  controlsRow: { flexDirection: 'row', gap: 12 },
  resetBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 15,
    borderRadius: 16,
    borderWidth: 1,
  },
  resetText: { fontSize: 14, fontWeight: '700' },
  primaryActionBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 16,
  },
  primaryActionText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 16,
  },
  statCol: { alignItems: 'center' },
  statNum: { fontSize: 22, fontWeight: '900' },
  statLabel: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  statDivider: { width: 1, height: 32 },
});
