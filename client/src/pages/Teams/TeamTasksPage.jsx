import React, { useState, useEffect } from 'react';
import {
  CheckSquare,
  Plus,
  Search,
  Filter,
  Clock,
  MessageSquare,
  Paperclip,
  Trash2,
  Calendar,
  AlertCircle,
  CheckCircle2,
  X,
  Send,
  Upload,
  UserCheck,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { api } from '../../api';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';

export const TeamTasksPage = () => {
  const { activeTeam, activeTeamId } = useWorkspace();
  const { user } = useAuth();
  const { toast } = useNotification();

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('kanban'); // 'kanban' | 'list'
  const [filterAssignee, setFilterAssignee] = useState('all');
  const [filterPriority, setFilterPriority] = useState('all');
  const [search, setSearch] = useState('');

  // Selected Task for Discussion & Details Modal
  const [selectedTask, setSelectedTask] = useState(null);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  // Attachment upload state
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [showAttachmentInput, setShowAttachmentInput] = useState(false);

  // New Task Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newStatus, setNewStatus] = useState('todo');
  const [newPriority, setNewPriority] = useState('medium');
  const [newDeadline, setNewDeadline] = useState('');
  const [newAssigneeEmail, setNewAssigneeEmail] = useState('');
  const [creating, setCreating] = useState(false);

  const fetchTasks = async () => {
    if (!activeTeamId) return;
    try {
      setLoading(true);
      const res = await api.getTeamTasks(activeTeamId);
      setTasks(res.data || []);
      // Refresh selectedTask if open
      if (selectedTask) {
        const updated = (res.data || []).find((t) => t._id === selectedTask._id);
        if (updated) setSelectedTask(updated);
      }
    } catch (err) {
      toast('Failed to load team tasks', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, [activeTeamId]);

  // Create Task
  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    setCreating(true);
    try {
      const targetMember = activeTeam?.members?.find((m) => m.email === newAssigneeEmail);
      await api.createTeamTask(activeTeamId, {
        title: newTitle.trim(),
        description: newDesc.trim(),
        status: newStatus,
        priority: newPriority,
        deadline: newDeadline || null,
        assignedTo: targetMember ? { email: targetMember.email, name: targetMember.name, avatar: targetMember.avatar } : null,
      });

      sounds.playSuccess();
      toast('Task created & assigned! 📋', 'success');
      setNewTitle('');
      setNewDesc('');
      setNewDeadline('');
      setShowCreateModal(false);
      fetchTasks();
    } catch (err) {
      toast(err.message || 'Failed to create task', 'error');
    } finally {
      setCreating(false);
    }
  };

  // Update Status directly
  const handleStatusChange = async (taskId, nextStatus) => {
    sounds.playClick();
    try {
      await api.updateTeamTask(activeTeamId, taskId, { status: nextStatus });
      setTasks((prev) => prev.map((t) => (t._id === taskId ? { ...t, status: nextStatus } : t)));
      if (selectedTask?._id === taskId) {
        setSelectedTask((prev) => ({ ...prev, status: nextStatus }));
      }
    } catch (err) {
      toast('Failed to update status', 'error');
    }
  };

  // Add Comment to Discussion
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || !selectedTask) return;

    setPostingComment(true);
    try {
      const res = await api.addTaskComment(activeTeamId, selectedTask._id, commentText.trim());
      sounds.playSuccess();
      setSelectedTask(res.data);
      setTasks((prev) => prev.map((t) => (t._id === selectedTask._id ? res.data : t)));
      setCommentText('');
      toast('Comment posted! 💬', 'success');
    } catch (err) {
      toast('Failed to post comment', 'error');
    } finally {
      setPostingComment(false);
    }
  };

  // Add Attachment to Task
  const handleAddAttachment = async (e) => {
    e.preventDefault();
    if (!attachmentName.trim() || !attachmentUrl.trim() || !selectedTask) return;

    try {
      const updatedAttachments = [
        ...(selectedTask.attachments || []),
        { name: attachmentName.trim(), url: attachmentUrl.trim(), type: 'link', uploadedAt: new Date() },
      ];

      const res = await api.updateTeamTask(activeTeamId, selectedTask._id, {
        attachments: updatedAttachments,
      });

      setSelectedTask(res.data);
      setTasks((prev) => prev.map((t) => (t._id === selectedTask._id ? res.data : t)));
      setAttachmentName('');
      setAttachmentUrl('');
      setShowAttachmentInput(false);
      toast('Attachment added! 📎', 'success');
      sounds.playClick();
    } catch (err) {
      toast('Failed to add attachment', 'error');
    }
  };

  // Delete Task
  const handleDeleteTask = async (taskId) => {
    sounds.playClick();
    try {
      await api.deleteTeamTask(activeTeamId, taskId);
      setTasks((prev) => prev.filter((t) => t._id !== taskId));
      if (selectedTask?._id === taskId) setSelectedTask(null);
      toast('Task deleted', 'info');
    } catch (err) {
      toast('Failed to delete task', 'error');
    }
  };

  // Filter tasks
  const filteredTasks = tasks.filter((t) => {
    const matchesSearch =
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      (t.description && t.description.toLowerCase().includes(search.toLowerCase()));
    if (!matchesSearch) return false;

    if (filterAssignee !== 'all') {
      if (filterAssignee === 'unassigned') {
        if (t.assignedTo?.email) return false;
      } else if (t.assignedTo?.email !== filterAssignee) {
        return false;
      }
    }

    if (filterPriority !== 'all' && t.priority !== filterPriority) {
      return false;
    }

    return true;
  });

  const COLUMNS = [
    { id: 'todo', title: 'To Do', color: 'border-slate-300 dark:border-zinc-700' },
    { id: 'in_progress', title: 'In Progress', color: 'border-amber-400' },
    { id: 'review', title: 'Under Review', color: 'border-purple-400' },
    { id: 'done', title: 'Done', color: 'border-emerald-500' },
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* 1. TOP HEADER & VIEW TOGGLES */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200/80 dark:border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Team Execution
            </span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Team Tasks & Discussions
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Assign tasks to members, set deadlines & priorities, and track discussions.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* View Mode Toggle */}
          <div className="p-1 rounded-xl bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center gap-1">
            <button
              onClick={() => setViewMode('kanban')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                viewMode === 'kanban'
                  ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-600 dark:text-zinc-400'
              }`}
            >
              Kanban Board
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-600 dark:text-zinc-400'
              }`}
            >
              List View
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5"
          >
            <Plus size={14} />
            <span>Create Task</span>
          </button>
        </div>
      </div>

      {/* 2. FILTER & SEARCH BAR */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1 group">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-600 transition" />
          <input
            type="text"
            placeholder="Search tasks by title, content, or assignee..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-10 sm:h-11 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl pl-10 pr-20 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 shadow-2xs transition"
          />
          {search && (
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md border border-indigo-200 dark:border-indigo-800/60 hidden sm:inline-block">
                {filteredTasks.length} found
              </span>
              <button
                type="button"
                onClick={() => setSearch('')}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                title="Clear search"
              >
                <X size={14} />
              </button>
            </div>
          )}
        </div>

        {/* Assignee Filter */}
        <select
          value={filterAssignee}
          onChange={(e) => setFilterAssignee(e.target.value)}
          className="h-10 sm:h-11 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 text-xs font-semibold text-slate-700 dark:text-zinc-300 outline-none shadow-2xs cursor-pointer"
        >
          <option value="all">Assignee: All Members</option>
          <option value="unassigned">Unassigned</option>
          {(activeTeam?.members || []).map((m) => (
            <option key={m.email} value={m.email}>
              Assignee: {m.name || m.email}
            </option>
          ))}
        </select>

        {/* Priority Filter */}
        <select
          value={filterPriority}
          onChange={(e) => setFilterPriority(e.target.value)}
          className="h-10 sm:h-11 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 text-xs font-semibold text-slate-700 dark:text-zinc-300 outline-none shadow-2xs cursor-pointer"
        >
          <option value="all">Priority: All</option>
          <option value="urgent">Urgent</option>
          <option value="high">High Priority</option>
          <option value="medium">Medium Priority</option>
          <option value="low">Low Priority</option>
        </select>
      </div>

      {/* 3. TASK CONTENT: KANBAN BOARD OR LIST */}
      {viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-start">
          {COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                className="bg-slate-50/80 dark:bg-zinc-900/60 border border-slate-200/80 dark:border-zinc-800 rounded-3xl p-3.5 space-y-3 min-h-[420px] flex flex-col"
              >
                {/* Column Header */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 dark:border-zinc-800 px-1">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-xs text-slate-800 dark:text-zinc-200 uppercase tracking-wider">
                      {col.title}
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-200 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400">
                      {colTasks.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNewStatus(col.id);
                      setShowCreateModal(true);
                    }}
                    className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-700 dark:hover:text-white transition"
                    title={`Add task to ${col.title}`}
                  >
                    <Plus size={13} />
                  </button>
                </div>

                {/* Cards List */}
                <div className="space-y-2.5 flex-1">
                  {colTasks.length === 0 ? (
                    <div className="py-8 text-center text-[11px] text-slate-400">
                      No tasks in {col.title}
                    </div>
                  ) : (
                    colTasks.map((task) => (
                      <div
                        key={task._id}
                        onClick={() => setSelectedTask(task)}
                        className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:border-indigo-400 dark:hover:border-indigo-500 shadow-2xs hover:shadow-sm cursor-pointer transition space-y-2 group"
                      >
                        {/* Priority Badge & Action */}
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded uppercase ${
                              task.priority === 'urgent'
                                ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400'
                                : task.priority === 'high'
                                ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400'
                                : task.priority === 'low'
                                ? 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                                : 'bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-400'
                            }`}
                          >
                            {task.priority}
                          </span>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteTask(task._id);
                            }}
                            className="text-slate-300 hover:text-rose-600 dark:text-zinc-600 dark:hover:text-rose-400 opacity-0 group-hover:opacity-100 transition p-0.5"
                            title="Delete Task"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>

                        {/* Title */}
                        <h4 className="font-bold text-xs text-slate-900 dark:text-white leading-snug group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                          {task.title}
                        </h4>

                        {/* Deadline */}
                        {task.deadline && (
                          <div className="flex items-center gap-1 text-[10px] text-slate-400">
                            <Clock size={11} />
                            <span>Due {new Date(task.deadline).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                          </div>
                        )}

                        {/* Card Footer: Assignee & Comment Count */}
                        <div className="pt-2 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between">
                          {task.assignedTo?.email ? (
                            <div className="flex items-center gap-1.5">
                              <div className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[9px] font-bold flex items-center justify-center shadow-2xs">
                                {task.assignedTo.name?.charAt(0).toUpperCase()}
                              </div>
                              <span className="text-[10px] font-semibold text-slate-600 dark:text-zinc-300 truncate max-w-[90px]">
                                {task.assignedTo.name}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-400 italic">Unassigned</span>
                          )}

                          <div className="flex items-center gap-2 text-slate-400 text-[10px]">
                            {task.attachments?.length > 0 && (
                              <span className="flex items-center gap-0.5" title={`${task.attachments.length} attachment(s)`}>
                                <Paperclip size={11} />
                                <span>{task.attachments.length}</span>
                              </span>
                            )}
                            {task.comments?.length > 0 && (
                              <span className="flex items-center gap-0.5" title={`${task.comments.length} comment(s)`}>
                                <MessageSquare size={11} />
                                <span>{task.comments.length}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* LIST VIEW */
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl overflow-hidden shadow-sm">
          <div className="divide-y divide-slate-100 dark:divide-zinc-800">
            {filteredTasks.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">No tasks found</div>
            ) : (
              filteredTasks.map((task) => (
                <div
                  key={task._id}
                  onClick={() => setSelectedTask(task)}
                  className="p-4 hover:bg-slate-50 dark:hover:bg-zinc-800/50 cursor-pointer transition flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded uppercase shrink-0 ${
                        task.status === 'done'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          : task.status === 'in_progress'
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300'
                      }`}
                    >
                      {task.status.replace('_', ' ')}
                    </span>
                    <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                      {task.title}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 shrink-0 text-xs">
                    {task.deadline && (
                      <span className="text-[11px] text-slate-400">
                        Due {new Date(task.deadline).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                      </span>
                    )}
                    {task.assignedTo?.email ? (
                      <div className="flex items-center gap-1.5">
                        <div className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[9px] font-bold flex items-center justify-center">
                          {task.assignedTo.name?.charAt(0).toUpperCase()}
                        </div>
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-zinc-300">
                          {task.assignedTo.name}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">Unassigned</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 4. TASK DETAILS & DISCUSSION MODAL */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-2xl w-full p-6 shadow-2xl max-h-[90vh] flex flex-col space-y-4">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="space-y-1 min-w-0 pr-4">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded uppercase ${
                      selectedTask.priority === 'urgent'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400'
                        : selectedTask.priority === 'high'
                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400'
                        : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-400'
                    }`}
                  >
                    {selectedTask.priority} Priority
                  </span>
                  <select
                    value={selectedTask.status}
                    onChange={(e) => handleStatusChange(selectedTask._id, e.target.value)}
                    className="text-xs font-bold rounded-lg bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 text-slate-800 dark:text-zinc-200 outline-none"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="review">Under Review</option>
                    <option value="done">Done</option>
                  </select>
                </div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white leading-snug">
                  {selectedTask.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1"
              >
                <X size={18} />
              </button>
            </div>

            {/* Task Info Metadata */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block">Assigned Member</span>
                <span className="font-bold text-slate-800 dark:text-zinc-200">
                  {selectedTask.assignedTo?.name || 'Unassigned'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Deadline</span>
                <span className="font-bold text-slate-800 dark:text-zinc-200">
                  {selectedTask.deadline
                    ? new Date(selectedTask.deadline).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
                    : 'None'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Team Workspace</span>
                <span className="font-bold text-slate-800 dark:text-zinc-200">{activeTeam?.name}</span>
              </div>
            </div>

            {/* Attachments Section */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-zinc-300">
                <span className="flex items-center gap-1.5">
                  <Paperclip size={13} />
                  <span>Shared Attachments ({selectedTask.attachments?.length || 0})</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowAttachmentInput(!showAttachmentInput)}
                  className="text-indigo-600 dark:text-indigo-400 hover:underline text-[11px]"
                >
                  + Add Link / File
                </button>
              </div>

              {showAttachmentInput && (
                <form onSubmit={handleAddAttachment} className="flex gap-2 p-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-xs">
                  <input
                    type="text"
                    required
                    placeholder="File title..."
                    value={attachmentName}
                    onChange={(e) => setAttachmentName(e.target.value)}
                    className="flex-1 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg px-2.5 py-1 text-xs outline-none"
                  />
                  <input
                    type="url"
                    required
                    placeholder="URL (e.g. Figma, Google Doc, link)..."
                    value={attachmentUrl}
                    onChange={(e) => setAttachmentUrl(e.target.value)}
                    className="flex-1 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg px-2.5 py-1 text-xs outline-none"
                  />
                  <button type="submit" className="px-3 py-1 bg-indigo-600 text-white rounded-lg font-bold">
                    Add
                  </button>
                </form>
              )}

              {selectedTask.attachments?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedTask.attachments.map((att, i) => (
                    <a
                      key={i}
                      href={att.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-indigo-600 dark:text-indigo-400 text-xs font-semibold transition"
                    >
                      <Paperclip size={11} />
                      <span className="truncate max-w-[140px]">{att.name}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Discussion Comments Thread */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1 min-h-[160px]">
              <span className="text-xs font-bold text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
                <MessageSquare size={13} />
                <span>Task Discussions ({selectedTask.comments?.length || 0})</span>
              </span>

              {selectedTask.comments?.length === 0 ? (
                <p className="text-center py-6 text-xs text-slate-400">
                  No discussion yet. Leave a comment or update for the team.
                </p>
              ) : (
                selectedTask.comments.map((comm) => (
                  <div key={comm._id} className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-700 space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[9px] font-bold flex items-center justify-center">
                          {comm.name?.charAt(0).toUpperCase()}
                        </div>
                        <span className="font-bold text-slate-900 dark:text-white">{comm.name}</span>
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {new Date(comm.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-zinc-300 whitespace-pre-line pl-7">
                      {comm.content}
                    </p>
                  </div>
                ))
              )}
            </div>

            {/* Comment Composer */}
            <form onSubmit={handleAddComment} className="flex gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
              <input
                type="text"
                required
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a message or status update..."
                className="flex-1 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={postingComment}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition flex items-center gap-1.5"
              >
                <Send size={13} />
                <span>Post</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* CREATE TASK MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              Create & Assign Team Task
            </h3>
            <form onSubmit={handleCreateTask} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Task Title *
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Task title..."
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Additional context or requirements..."
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                  >
                    <option value="low">Low Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="high">High Priority</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Deadline
                  </label>
                  <input
                    type="date"
                    value={newDeadline}
                    onChange={(e) => setNewDeadline(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Assign To Team Member
                </label>
                <select
                  value={newAssigneeEmail}
                  onChange={(e) => setNewAssigneeEmail(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                >
                  <option value="">Unassigned</option>
                  {(activeTeam?.members || []).map((m) => (
                    <option key={m.email} value={m.email}>
                      {m.name || m.email} ({m.role}) — {m.email}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-sm"
                >
                  {creating ? 'Creating...' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
