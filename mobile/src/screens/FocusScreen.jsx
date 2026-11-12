import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Vibration,
  Platform,
} from 'react-native';
import { colors } from '../theme/colors';

const MODES = [
  { id: 'pomodoro', label: 'Pomodoro', duration: 25 * 60 },
  { id: 'shortBreak', label: 'Short Break', duration: 5 * 60 },
  { id: 'longBreak', label: 'Long Break', duration: 15 * 60 },
];

export default function FocusScreen() {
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
    }
    return () => clearInterval(timer);
  }, [isRunning, timeLeft]);

  const selectMode = (mode) => {
    setIsRunning(false);
    setActiveMode(mode.id);
    setTimeLeft(mode.duration);
  };

  const toggleTimer = () => {
    setIsRunning(!isRunning);
  };

  const resetTimer = () => {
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
        <Text style={styles.screenTitle}>Deep Focus</Text>
        <Text style={styles.screenSubtitle}>Science-backed Pomodoro intervals</Text>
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
        <View style={styles.timerCircle}>
          <Text style={styles.timerDisplay}>{formatTime(timeLeft)}</Text>
          <Text style={styles.sessionStatus}>
            {isRunning ? '🎯 DEEP FOCUS MODE' : 'PAUSED'}
          </Text>
          <Text style={styles.progressText}>{progressPercent}% Elapsed</Text>
        </View>
      </View>

      {/* Control Buttons */}
      <View style={styles.controlsRow}>
        <TouchableOpacity style={styles.resetBtn} onPress={resetTimer}>
          <Text style={styles.resetText}>Reset</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.primaryActionBtn, isRunning && styles.pauseBtn]}
          onPress={toggleTimer}
          activeOpacity={0.85}
        >
          <Text style={styles.primaryActionText}>
            {isRunning ? 'Pause' : 'Start Focus'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Stats footer */}
      <View style={styles.statsCard}>
        <View style={styles.statCol}>
          <Text style={styles.statNum}>{completedSessions}</Text>
          <Text style={styles.statLabel}>Completed Today</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statCol}>
          <Text style={styles.statNum}>{completedSessions * 25}m</Text>
          <Text style={styles.statLabel}>Total Focus Time</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    padding: 20,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  header: {
    alignItems: 'center',
    paddingTop: 10,
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
  },
  screenSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 4,
  },
  modeRow: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 14,
    padding: 4,
    marginTop: 10,
  },
  modePill: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  modePillActive: {
    backgroundColor: '#ffffff',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
  },
  modeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  modeTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  timerCircleWrapper: {
    marginVertical: 20,
  },
  timerCircle: {
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: '#f8fafc',
    borderWidth: 8,
    borderColor: '#e0e7ff',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#4f46e5',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
  },
  timerDisplay: {
    fontSize: 54,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -1,
  },
  sessionStatus: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
    marginTop: 8,
    letterSpacing: 1,
  },
  progressText: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 4,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    width: '100%',
    paddingHorizontal: 10,
  },
  resetBtn: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
  },
  resetText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748b',
  },
  primaryActionBtn: {
    flex: 2,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    elevation: 3,
  },
  pauseBtn: {
    backgroundColor: '#f59e0b',
  },
  primaryActionText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  statsCard: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    borderRadius: 18,
    padding: 16,
    width: '100%',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 20,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    backgroundColor: '#e2e8f0',
  },
  statNum: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
  },
  statLabel: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
});
