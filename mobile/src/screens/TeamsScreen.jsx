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
import {
  Users,
  SquareCheck,
  Clock,
  TrendingUp,
  Plus,
  ChevronDown,
  CircleCheck,
  TriangleExclamationPoint,
  User,
  Zap,
} from 'lucide-react-native';
import { api, unpack } from '../api';
import { colors } from '../theme/colors';

const STAGES = [
  { id: 'all', label: 'All Tasks' },
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'review', label: 'Review' },
  { id: 'done', label: 'Done' },
];

export default function TeamsScreen() {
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
  const [taskPoints, setTaskPoints] = useState('3');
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
      if (list.length > 0) {
        setSelectedTeam(list[0]);
      }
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
    if (selectedTeam?._id) {
      fetchTeamTasks(selectedTeam._id);
    } else {
      fetchTeams();
    }
  };

  const handleCreateTask = async () => {
    if (!taskTitle.trim() || !selectedTeam?._id) return;
    setCreating(true);
    try {
      const res = await api.createTeamTask(selectedTeam._id, {
        title: taskTitle.trim(),
        priority: taskPriority,
        status: taskStatus,
        storyPoints: Number(taskPoints) || 0,
      });
      const created = res?.data || res;
      setTasks([created, ...tasks]);
      setTaskTitle('');
      setCreateModal(false);
      Alert.alert('Success', 'Team task created successfully!');
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to create task');
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateStatus = async (task, nextStatus) => {
    const updated = tasks.map((t) =>
      t._id === task._id ? { ...t, status: nextStatus } : t
    );
    setTasks(updated);
    try {
      await api.updateTeamTask(selectedTeam._id, task._id, { status: nextStatus });
    } catch {
      setTasks(tasks);
    }
  };

  const filteredTasks = tasks.filter((t) => {
    if (activeStage === 'all') return true;
    return t.status === activeStage;
  });

  const stageCounts = {
    all: tasks.length,
    todo: tasks.filter((t) => t.status === 'todo').length,
    in_progress: tasks.filter((t) => t.status === 'in_progress').length,
    review: tasks.filter((t) => t.status === 'review').length,
    done: tasks.filter((t) => t.status === 'done').length,
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerSub}>TEAM WORKSPACE</Text>
          <Text style={styles.headerTitle}>{selectedTeam?.name || 'My Teams'}</Text>
        </View>

        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setCreateModal(true)}
          disabled={!selectedTeam}
        >
          <Plus size={18} color="#fff" />
          <Text style={styles.addBtnText}>Task</Text>
        </TouchableOpacity>
      </View>

      {/* Team Selector Pills */}
      {teams.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.teamSelectorBar}
          contentContainerStyle={{ paddingHorizontal: 16 }}
        >
          {teams.map((team) => (
            <TouchableOpacity
              key={team._id}
              style={[
                styles.teamPill,
                selectedTeam?._id === team._id && styles.teamPillActive,
              ]}
              onPress={() => setSelectedTeam(team)}
            >
              <Users
                size={14}
                color={selectedTeam?._id === team._id ? '#fff' : colors.textMuted}
              />
              <Text
                style={[
                  styles.teamPillText,
                  selectedTeam?._id === team._id && styles.teamPillTextActive,
                ]}
              >
                {team.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Team Velocity Summary Card */}
      {selectedTeam && (
        <View style={styles.statsCard}>
          <View style={styles.statsRow}>
            <View style={styles.statCol}>
              <Text style={styles.statLabel}>VELOCITY</Text>
              <Text style={styles.statValue}>
                {analytics?.completionRate !== undefined ? `${analytics.completionRate}%` : '100%'}
              </Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statLabel}>DELIVERED</Text>
              <Text style={[styles.statValue, { color: '#10b981' }]}>
                {stageCounts.done}
              </Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statLabel}>IN FLIGHT</Text>
              <Text style={[styles.statValue, { color: '#f59e0b' }]}>
                {stageCounts.in_progress + stageCounts.review}
              </Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statLabel}>BACKLOG</Text>
              <Text style={styles.statValue}>{stageCounts.todo}</Text>
            </View>
          </View>
        </View>
      )}

      {/* Stages Segmented Filter Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.stagesBar}
        contentContainerStyle={{ paddingHorizontal: 16 }}
      >
        {STAGES.map((s) => {
          const isActive = activeStage === s.id;
          return (
            <TouchableOpacity
              key={s.id}
              style={[styles.stageTab, isActive && styles.stageTabActive]}
              onPress={() => setActiveStage(s.id)}
            >
              <Text
                style={[styles.stageTabText, isActive && styles.stageTabTextActive]}
              >
                {s.label}
              </Text>
              <View
                style={[
                  styles.stageBadge,
                  isActive && { backgroundColor: 'rgba(255,255,255,0.2)' },
                ]}
              >
                <Text
                  style={[
                    styles.stageBadgeText,
                    isActive && { color: '#fff' },
                  ]}
                >
                  {stageCounts[s.id]}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Tasks List */}
      <ScrollView
        contentContainerStyle={styles.taskList}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        {filteredTasks.length === 0 ? (
          <View style={styles.emptyCard}>
            <SquareCheck size={32} color={colors.textSubtle} style={{ marginBottom: 10 }} />
            <Text style={styles.emptyTitle}>No tasks in this stage</Text>
            <Text style={styles.emptySubtitle}>
              Tap the "+ Task" button to create and assign tasks to your team!
            </Text>
          </View>
        ) : (
          filteredTasks.map((t) => {
            const isDone = t.status === 'done';
            return (
              <View key={t._id} style={styles.taskCard}>
                <View style={styles.taskCardTop}>
                  <View style={styles.taskBadgesRow}>
                    {t.priority === 'urgent' && (
                      <View style={[styles.badge, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}>
                        <Text style={[styles.badgeText, { color: '#ef4444' }]}>URGENT</Text>
                      </View>
                    )}
                    {t.priority === 'high' && (
                      <View style={[styles.badge, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                        <Text style={[styles.badgeText, { color: '#f59e0b' }]}>HIGH</Text>
                      </View>
                    )}
                    {t.priority === 'medium' && (
                      <View style={[styles.badge, { backgroundColor: 'rgba(99, 102, 241, 0.15)' }]}>
                        <Text style={[styles.badgeText, { color: '#818cf8' }]}>MEDIUM</Text>
                      </View>
                    )}
                    {t.storyPoints > 0 && (
                      <View style={[styles.badge, { backgroundColor: colors.border }]}>
                        <Text style={[styles.badgeText, { color: colors.textMuted }]}>
                          {t.storyPoints} pts
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Status Dropdown Trigger */}
                  <TouchableOpacity
                    style={[
                      styles.statusPill,
                      isDone
                        ? { backgroundColor: 'rgba(16, 185, 129, 0.15)', borderColor: '#10b981' }
                        : t.status === 'in_progress'
                        ? { backgroundColor: 'rgba(99, 102, 241, 0.15)', borderColor: '#6366f1' }
                        : { backgroundColor: colors.card, borderColor: colors.border },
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
                        isDone
                          ? { color: '#10b981' }
                          : t.status === 'in_progress'
                          ? { color: '#818cf8' }
                          : { color: colors.textMuted },
                      ]}
                    >
                      {t.status?.replace('_', ' ').toUpperCase()} ▾
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={[styles.taskTitle, isDone && styles.taskTitleDone]}>
                  {t.title}
                </Text>

                <View style={styles.taskFooter}>
                  <View style={styles.assigneeRow}>
                    <View style={styles.avatarCircle}>
                      <Text style={styles.avatarText}>
                        {(t.assignedTo?.name || t.assignedTo?.email || 'T').charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.assigneeName} numberOfLines={1}>
                      {t.assignedTo?.name || t.assignedTo?.email || 'Unassigned'}
                    </Text>
                  </View>

                  {t.deadline && (
                    <Text style={styles.deadlineText}>
                      📅 {new Date(t.deadline).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    </Text>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* CREATE TEAM TASK MODAL */}
      <Modal visible={createModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Add Team Task</Text>

            <TextInput
              style={styles.modalInput}
              placeholder="Task title or milestone objective..."
              placeholderTextColor={colors.textSubtle}
              value={taskTitle}
              onChangeText={setTaskTitle}
              autoFocus
            />

            <Text style={styles.modalLabel}>Initial Stage</Text>
            <View style={styles.priorityRow}>
              {['todo', 'in_progress', 'review'].map((st) => (
                <TouchableOpacity
                  key={st}
                  style={[
                    styles.priorityBtn,
                    taskStatus === st && styles.priorityBtnActive,
                  ]}
                  onPress={() => setTaskStatus(st)}
                >
                  <Text
                    style={[
                      styles.priorityBtnText,
                      taskStatus === st && styles.priorityBtnTextActive,
                    ]}
                  >
                    {st.replace('_', ' ').toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.modalLabel}>Priority</Text>
            <View style={styles.priorityRow}>
              {['low', 'medium', 'high', 'urgent'].map((p) => (
                <TouchableOpacity
                  key={p}
                  style={[
                    styles.priorityBtn,
                    taskPriority === p && styles.priorityBtnActive,
                  ]}
                  onPress={() => setTaskPriority(p)}
                >
                  <Text
                    style={[
                      styles.priorityBtnText,
                      taskPriority === p && styles.priorityBtnTextActive,
                    ]}
                  >
                    {p.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setCreateModal(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveBtn, creating && { opacity: 0.6 }]}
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
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 54,
    paddingBottom: 14,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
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
    letterSpacing: -0.5,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
  },
  addBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  teamSelectorBar: {
    maxHeight: 46,
    marginVertical: 10,
  },
  teamPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    marginRight: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  teamPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  teamPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
  },
  teamPillTextActive: {
    color: '#ffffff',
  },
  statsCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statCol: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.textSubtle,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.text,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: colors.border,
  },
  stagesBar: {
    maxHeight: 44,
    marginBottom: 10,
  },
  stageTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.card,
    marginRight: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stageTabActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  stageTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
  },
  stageTabTextActive: {
    color: '#ffffff',
  },
  stageBadge: {
    backgroundColor: colors.border,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
  },
  stageBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textSubtle,
  },
  taskList: {
    paddingHorizontal: 16,
    paddingBottom: 30,
    gap: 12,
  },
  taskCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  taskCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  taskBadgesRow: {
    flexDirection: 'row',
    gap: 6,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    lineHeight: 20,
    marginBottom: 12,
  },
  taskTitleDone: {
    textDecorationLine: 'line-through',
    color: colors.textMuted,
  },
  taskFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
  },
  assigneeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  avatarCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#fff',
  },
  assigneeName: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
    maxWidth: 120,
  },
  deadlineText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSubtle,
  },
  emptyCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 12,
    color: colors.textSubtle,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 16,
  },
  modalInput: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 14,
    fontSize: 14,
    color: colors.text,
    fontWeight: '600',
    marginBottom: 16,
  },
  modalLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textMuted,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  priorityRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  priorityBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  priorityBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  priorityBtnText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textMuted,
  },
  priorityBtnTextActive: {
    color: '#ffffff',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textMuted,
  },
  saveBtn: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
  },
});
