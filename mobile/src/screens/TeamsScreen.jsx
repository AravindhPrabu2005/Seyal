import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Users, SquareCheck, Plus, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { api, unpack } from '../api';
import { useTheme } from '../context/ThemeContext';
import { Topbar } from '../components/Topbar';

const STAGES = [
  { id: 'all', label: 'All Tasks' },
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'review', label: 'Review' },
  { id: 'done', label: 'Done' },
];

export default function TeamsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();

  const [teams, setTeams] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [analytics, setAnalytics] = useState(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeStage, setActiveStage] = useState('all');

  // Create Task Modal
  const [createModal, setCreateModal] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState('medium');
  const [taskStatus, setTaskStatus] = useState('todo');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchTeams();
  }, []);

  useEffect(() => {
    if (selectedTeam?._id) {
      fetchTeamTasks(selectedTeam._id);
    }
  }, [selectedTeam]);

  const fetchTeams = async () => {
    try {
      setLoading(true);
      const res = await api.getTeams();
      const list = unpack(res);
      setTeams(list);
      if (list.length > 0) setSelectedTeam(list[0]);
    } catch (e) {
      console.warn('Fetch teams error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchTeamTasks = async (teamId) => {
    try {
      const [tasksRes, statsRes] = await Promise.all([
        api.getTeamTasks(teamId).catch(() => ({ data: [] })),
        api.getTeamAnalytics(teamId).catch(() => ({ data: null })),
      ]);
      setTasks(unpack(tasksRes));
      setAnalytics(unpack(statsRes, null));
    } catch (e) {
      console.warn('Fetch team tasks error', e);
    } finally {
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    if (selectedTeam?._id) fetchTeamTasks(selectedTeam._id);
    else fetchTeams();
  };

  const handleCreateTask = async () => {
    if (!taskTitle.trim() || !selectedTeam?._id) return;
    setCreating(true);
    try {
      const res = await api.createTeamTask(selectedTeam._id, {
        title: taskTitle.trim(),
        priority: taskPriority,
        status: taskStatus,
      });
      const created = unpack(res, res);
      setTasks([created, ...tasks]);
      setTaskTitle('');
      setCreateModal(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to create task');
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateStatus = async (task, nextStatus) => {
    Haptics.selectionAsync().catch(() => {});
    setTasks((prev) =>
      prev.map((t) => (t._id === task._id ? { ...t, status: nextStatus } : t))
    );
    try {
      await api.updateTeamTask(selectedTeam._id, task._id, { status: nextStatus });
    } catch {
      fetchTeamTasks(selectedTeam._id);
    }
  };

  const filteredTasks = tasks.filter((t) =>
    activeStage === 'all' ? true : t.status === activeStage
  );

  const stageCounts = {
    all: tasks.length,
    todo: tasks.filter((t) => t.status === 'todo').length,
    in_progress: tasks.filter((t) => t.status === 'in_progress').length,
    review: tasks.filter((t) => t.status === 'review').length,
    done: tasks.filter((t) => t.status === 'done').length,
  };

  if (loading && !refreshing) {
    return (
      <View style={[styles.container, { backgroundColor: palette.bg }]}>
        <Topbar
          title="Teams"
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
        title="Team Workspaces"
        showBack={navigation?.canGoBack?.()}
        onBack={() => navigation.goBack()}
      />

      <View style={styles.header}>
        <View>
          <Text style={[styles.headerSub, { color: palette.primary }]}>TEAM WORKSPACE</Text>
          <Text style={[styles.headerTitle, { color: palette.text }]}>
            {selectedTeam?.name || 'My Teams'}
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.addBtn,
            { backgroundColor: palette.primary },
            !selectedTeam && { opacity: 0.5 },
          ]}
          onPress={() => setCreateModal(true)}
          disabled={!selectedTeam}
        >
          <Plus size={17} color="#fff" />
          <Text style={styles.addBtnText}>Task</Text>
        </TouchableOpacity>
      </View>

      {teams.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.teamSelectorBar}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        >
          {teams.map((team) => {
            const active = selectedTeam?._id === team._id;
            return (
              <TouchableOpacity
                key={team._id}
                style={[
                  styles.teamPill,
                  {
                    backgroundColor: active ? palette.primary : palette.surface,
                    borderColor: active ? palette.primary : palette.border,
                  },
                ]}
                onPress={() => setSelectedTeam(team)}
              >
                <Users size={13} color={active ? '#fff' : palette.textMuted} />
                <Text
                  style={[
                    styles.teamPillText,
                    { color: active ? '#fff' : palette.textMuted },
                  ]}
                >
                  {team.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {selectedTeam && (
        <View
          style={[
            styles.statsCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.statCol}>
            <Text style={[styles.statLabel, { color: palette.textSubtle }]}>VELOCITY</Text>
            <Text style={[styles.statValue, { color: palette.text }]}>
              {analytics?.completionRate !== undefined ? `${analytics.completionRate}%` : '100%'}
            </Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
          <View style={styles.statCol}>
            <Text style={[styles.statLabel, { color: palette.textSubtle }]}>DELIVERED</Text>
            <Text style={[styles.statValue, { color: '#10b981' }]}>{stageCounts.done}</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
          <View style={styles.statCol}>
            <Text style={[styles.statLabel, { color: palette.textSubtle }]}>IN FLIGHT</Text>
            <Text style={[styles.statValue, { color: '#f59e0b' }]}>
              {stageCounts.in_progress + stageCounts.review}
            </Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
          <View style={styles.statCol}>
            <Text style={[styles.statLabel, { color: palette.textSubtle }]}>BACKLOG</Text>
            <Text style={[styles.statValue, { color: palette.text }]}>{stageCounts.todo}</Text>
          </View>
        </View>
      )}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.stagesBar}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
      >
        {STAGES.map((s) => {
          const isActive = activeStage === s.id;
          return (
            <TouchableOpacity
              key={s.id}
              style={[
                styles.stageTab,
                {
                  backgroundColor: isActive ? palette.primary : palette.surface,
                  borderColor: isActive ? palette.primary : palette.border,
                },
              ]}
              onPress={() => setActiveStage(s.id)}
            >
              <Text
                style={[
                  styles.stageTabText,
                  { color: isActive ? '#fff' : palette.textMuted },
                ]}
              >
                {s.label} ({stageCounts[s.id]})
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView
        contentContainerStyle={[
          styles.taskList,
          { paddingBottom: Math.max(insets.bottom, 20) + 28 },
        ]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.primary} />
        }
      >
        {filteredTasks.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <SquareCheck size={32} color={palette.textSubtle} style={{ marginBottom: 10 }} />
            <Text style={[styles.emptyTitle, { color: palette.text }]}>
              {teams.length === 0 ? 'No Team Workspaces Yet' : 'No tasks in this stage'}
            </Text>
            <Text style={[styles.emptySubtitle, { color: palette.textMuted }]}>
              {teams.length === 0
                ? 'Create or join a team workspace on the web or PWA to collaborate.'
                : 'Tap "+ Task" above to assign tasks to your team.'}
            </Text>
          </View>
        ) : (
          filteredTasks.map((t) => {
            const isDone = t.status === 'done';
            return (
              <View
                key={t._id}
                style={[
                  styles.taskCard,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
              >
                <View style={styles.taskCardTop}>
                  <View style={styles.taskBadgesRow}>
                    <View style={[styles.badge, { backgroundColor: palette.primaryMuted }]}>
                      <Text style={[styles.badgeText, { color: palette.primary }]}>
                        {(t.priority || 'medium').toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.statusPill,
                      {
                        backgroundColor: isDone
                          ? 'rgba(16, 185, 129, 0.14)'
                          : palette.surfaceAlt,
                        borderColor: isDone ? '#10b981' : palette.border,
                      },
                    ]}
                    onPress={() => {
                      const next =
                        t.status === 'todo'
                          ? 'in_progress'
                          : t.status === 'in_progress'
                          ? 'review'
                          : t.status === 'review'
                          ? 'done'
                          : 'todo';
                      handleUpdateStatus(t, next);
                    }}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        { color: isDone ? '#10b981' : palette.textMuted },
                      ]}
                    >
                      {(t.status || 'todo').replace('_', ' ').toUpperCase()} ▾
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text
                  style={[
                    styles.taskTitle,
                    { color: palette.text },
                    isDone && { textDecorationLine: 'line-through', color: palette.textSubtle },
                  ]}
                >
                  {t.title}
                </Text>

                <View style={styles.taskFooter}>
                  <View style={styles.assigneeRow}>
                    <View style={[styles.avatarCircle, { backgroundColor: palette.primary }]}>
                      <Text style={styles.avatarText}>
                        {(t.assignedTo?.name || t.assignedTo?.email || 'T')
                          .charAt(0)
                          .toUpperCase()}
                      </Text>
                    </View>
                    <Text style={[styles.assigneeName, { color: palette.textMuted }]} numberOfLines={1}>
                      {t.assignedTo?.name || t.assignedTo?.email || 'Unassigned'}
                    </Text>
                  </View>

                  {t.deadline && (
                    <Text style={[styles.deadlineText, { color: palette.textMuted }]}>
                      📅 {new Date(t.deadline).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    </Text>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal visible={createModal} animationType="slide" transparent>
        <View style={[styles.modalOverlay, { backgroundColor: palette.backdrop }]}>
          <View
            style={[
              styles.modalSheet,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                paddingBottom: Math.max(insets.bottom, 20) + 12,
              },
            ]}
          >
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>Add Team Task</Text>
              <TouchableOpacity onPress={() => setCreateModal(false)}>
                <X size={20} color={palette.textMuted} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={[
                styles.modalInput,
                {
                  backgroundColor: palette.inputBg,
                  borderColor: palette.border,
                  color: palette.text,
                },
              ]}
              placeholder="Task title or milestone objective..."
              placeholderTextColor={palette.textSubtle}
              value={taskTitle}
              onChangeText={setTaskTitle}
              autoFocus
            />

            <Text style={[styles.modalLabel, { color: palette.textMuted }]}>Initial Stage</Text>
            <View style={styles.priorityRow}>
              {['todo', 'in_progress', 'review'].map((st) => (
                <TouchableOpacity
                  key={st}
                  style={[
                    styles.priorityBtn,
                    {
                      backgroundColor: taskStatus === st ? palette.primaryMuted : palette.inputBg,
                      borderColor: taskStatus === st ? palette.primary : palette.border,
                    },
                  ]}
                  onPress={() => setTaskStatus(st)}
                >
                  <Text
                    style={[
                      styles.priorityBtnText,
                      { color: taskStatus === st ? palette.primary : palette.textMuted },
                    ]}
                  >
                    {st.replace('_', ' ').toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.modalLabel, { color: palette.textMuted }]}>Priority</Text>
            <View style={styles.priorityRow}>
              {['low', 'medium', 'high', 'urgent'].map((p) => (
                <TouchableOpacity
                  key={p}
                  style={[
                    styles.priorityBtn,
                    {
                      backgroundColor: taskPriority === p ? palette.primaryMuted : palette.inputBg,
                      borderColor: taskPriority === p ? palette.primary : palette.border,
                    },
                  ]}
                  onPress={() => setTaskPriority(p)}
                >
                  <Text
                    style={[
                      styles.priorityBtnText,
                      { color: taskPriority === p ? palette.primary : palette.textMuted },
                    ]}
                  >
                    {p.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.cancelBtn, { backgroundColor: palette.surfaceAlt }]}
                onPress={() => setCreateModal(false)}
              >
                <Text style={[styles.cancelBtnText, { color: palette.textMuted }]}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.saveBtn,
                  { backgroundColor: palette.primary },
                  creating && { opacity: 0.6 },
                ]}
                onPress={handleCreateTask}
                disabled={creating}
              >
                {creating ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveBtnText}>Create Task</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  headerSub: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  headerTitle: { fontSize: 22, fontWeight: '900' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  teamSelectorBar: { maxHeight: 42, marginBottom: 10 },
  teamPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 11,
    borderWidth: 1,
  },
  teamPillText: { fontSize: 12, fontWeight: '700' },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 11,
  },
  statCol: { alignItems: 'center' },
  statLabel: { fontSize: 9, fontWeight: '800' },
  statValue: { fontSize: 16, fontWeight: '900', marginTop: 2 },
  statDivider: { width: 1, height: 22 },
  stagesBar: { maxHeight: 40, marginBottom: 10 },
  stageTab: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 11,
    borderWidth: 1,
  },
  stageTabText: { fontSize: 11.5, fontWeight: '700' },
  taskList: { paddingHorizontal: 16, gap: 10 },
  taskCard: { borderRadius: 18, borderWidth: 1, padding: 14 },
  taskCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  taskBadgesRow: { flexDirection: 'row', gap: 6 },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  badgeText: { fontSize: 9.5, fontWeight: '800' },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusPillText: { fontSize: 10, fontWeight: '800' },
  taskTitle: { fontSize: 15, fontWeight: '700', marginBottom: 10 },
  taskFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  assigneeRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  avatarCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  assigneeName: { fontSize: 11.5, fontWeight: '600' },
  deadlineText: { fontSize: 11, fontWeight: '600' },
  emptyCard: {
    padding: 32,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    marginTop: 12,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', marginBottom: 4 },
  emptySubtitle: { fontSize: 12, textAlign: 'center', maxWidth: 240 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    padding: 20,
    gap: 10,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: { fontSize: 17, fontWeight: '800' },
  modalInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
  },
  modalLabel: { fontSize: 11.5, fontWeight: '700', marginTop: 4 },
  priorityRow: { flexDirection: 'row', gap: 7 },
  priorityBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  priorityBtnText: { fontSize: 10, fontWeight: '800' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 13, fontWeight: '700' },
  saveBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveBtnText: { fontSize: 13, fontWeight: '800', color: '#ffffff' },
});
