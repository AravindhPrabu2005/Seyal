import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Shield,
  Palette,
  Volume2,
  Download,
  Upload,
  LogOut,
  Save,
  KeyRound,
  Trash2,
  Sun,
  Moon,
  Camera,
  Image as ImageIcon,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  FileText,
  CheckSquare,
  Flame,
  Clock,
  RefreshCw,
  FileUp,
  AlertTriangle,
  X,
  Layers,
  UserX,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';
import { api } from '../../api';

const PRESET_COVERS = [
  { name: 'Alpine Dawn', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1600&q=80' },
  { name: 'Cosmic Nebula', url: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=1600&q=80' },
  { name: 'Sunset Horizon', url: 'https://images.unsplash.com/photo-1518495973542-4542c06a5843?auto=format&fit=crop&w=1600&q=80' },
  { name: 'Minimalist Clean', url: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=1600&q=80' },
  { name: 'Emerald Forest', url: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1600&q=80' },
  { name: 'Tokyo Neon Night', url: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=1600&q=80' },
];

export const ProfilePage = () => {
  const { user, setUser, updateProfile, changePassword, logout } = useAuth();
  const { theme, switchTheme, isDark } = useTheme();
  const { toast, soundEnabled, setSoundEnabled } = useNotification();
  const navigate = useNavigate();

  // Delete Account States
  const [deleteAccountModalOpen, setDeleteAccountModalOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState('Missing features I need');
  const [deleteFeedback, setDeleteFeedback] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [timezone, setTimezone] = useState(user?.timezone || 'UTC');
  const [savingProfile, setSavingProfile] = useState(false);

  // Stats Counters
  const [stats, setStats] = useState({
    notes: 0,
    todos: 0,
    habits: 0,
    focusMinutes: 0,
  });

  // Upload States
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [showCoverPresets, setShowCoverPresets] = useState(false);

  // Restore Modal State
  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [restoreFile, setRestoreFile] = useState(null);
  const [restoreParsedData, setRestoreParsedData] = useState(null);
  const [restoreMode, setRestoreMode] = useState('merge'); // 'merge' | 'replace'
  const [restoring, setRestoring] = useState(false);

  const avatarInputRef = useRef(null);
  const coverInputRef = useRef(null);
  const restoreFileInputRef = useRef(null);

  // Security Form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Pomodoro Defaults
  const [pomodoroWork, setPomodoroWork] = useState(user?.preferences?.pomodoroWorkTime || 25);
  const [pomodoroBreak, setPomodoroBreak] = useState(user?.preferences?.pomodoroShortBreak || 5);

  // Fetch quick metrics on load
  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [n, t, h] = await Promise.allSettled([
          api.getNotes(),
          api.getTodos(),
          api.getHabits(),
        ]);
        setStats({
          notes: n.status === 'fulfilled' ? (n.value?.data?.length || 0) : 0,
          todos: t.status === 'fulfilled' ? (t.value?.data?.filter((x) => x.completed)?.length || 0) : 0,
          habits: h.status === 'fulfilled' ? (h.value?.data?.length || 0) : 0,
          focusMinutes: 45,
        });
      } catch (e) {
        // non-blocking
      }
    };
    fetchStats();
  }, []);

  // Upload Avatar
  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast('Please select an image file (PNG, JPG, WebP)', 'error');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast('Profile picture size must be under 5MB', 'error');
      return;
    }

    setUploadingAvatar(true);
    try {
      const res = await api.uploadImage(file, 'avatar');
      if (res.user) {
        setUser(res.user);
      } else if (res.url) {
        await updateProfile({ avatar: res.url });
      }
      toast('Profile picture updated successfully! ✨', 'success');
      sounds.playSuccess();
    } catch (err) {
      toast(err.message || 'Failed to upload profile picture', 'error');
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  // Upload Cover Image
  const handleCoverFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast('Please select an image file (PNG, JPG, WebP)', 'error');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast('Cover image size must be under 10MB', 'error');
      return;
    }

    setUploadingCover(true);
    try {
      const res = await api.uploadImage(file, 'cover');
      if (res.user) {
        setUser(res.user);
      } else if (res.url) {
        await updateProfile({ coverImage: res.url });
      }
      toast('Cover photo updated successfully! 🌄', 'success');
      sounds.playSuccess();
    } catch (err) {
      toast(err.message || 'Failed to upload cover image', 'error');
    } finally {
      setUploadingCover(false);
      if (coverInputRef.current) coverInputRef.current.value = '';
    }
  };

  const handleSelectPresetCover = async (coverUrl) => {
    try {
      await updateProfile({ coverImage: coverUrl });
      toast('Cover updated to preset!', 'success');
      setShowCoverPresets(false);
    } catch (err) {
      toast('Failed to set cover preset', 'error');
    }
  };

  const handleRemoveCover = async () => {
    try {
      await updateProfile({ coverImage: '' });
      toast('Cover image removed', 'info');
    } catch (err) {
      toast('Failed to remove cover', 'error');
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfile({
        name,
        bio,
        timezone,
        preferences: {
          pomodoroWorkTime: Number(pomodoroWork),
          pomodoroShortBreak: Number(pomodoroBreak),
        },
      });
      toast('Profile updated successfully!', 'success');
    } catch (err) {
      toast(err.message || 'Failed to update profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast('New passwords do not match', 'error');
      return;
    }
    if (newPassword.length < 6) {
      toast('Password must be at least 6 characters', 'error');
      return;
    }

    setSavingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      toast('Password changed successfully!', 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toast(err.message || 'Failed to change password', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  // Export JSON Backup
  const handleExportData = async () => {
    try {
      const data = await api.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `seyal_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast('Export downloaded successfully! 💾', 'success');
    } catch (err) {
      toast('Export failed', 'error');
    }
  };

  // Handle Restore File Selection
  const handleRestoreFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.json')) {
      toast('Please select a valid Seyal JSON backup file (.json)', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Invalid JSON structure');
        }
        setRestoreFile(file);
        setRestoreParsedData(parsed);
        setRestoreModalOpen(true);
      } catch (err) {
        toast('Failed to parse backup file: ' + err.message, 'error');
      }
    };
    reader.readAsText(file);
    if (restoreFileInputRef.current) restoreFileInputRef.current.value = '';
  };

  // Execute Restore
  const handleExecuteRestore = async () => {
    if (!restoreParsedData) return;
    setRestoring(true);
    try {
      const res = await api.restoreData({
        data: restoreParsedData,
        mode: restoreMode,
      });

      toast(res.message || 'Backup restored successfully!', 'success');
      sounds.playSuccess();
      setRestoreModalOpen(false);
      setRestoreFile(null);
      setRestoreParsedData(null);

      // Reload window to refresh all modules after restore
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (err) {
      toast(err.message || 'Failed to restore backup', 'error');
    } finally {
      setRestoring(false);
    }
  };

  const handleClearAllWorkspaceData = async () => {
    if (window.confirm('Are you sure you want to clear all tasks, notes, habits, reminders, and alarms? This resets your workspace to a clean slate.')) {
      try {
        const token = localStorage.getItem('seyal_token');
        await fetch('/api/auth/clear-data', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
        toast('Workspace cleared! Starting with clean slate.', 'success');
        window.location.reload();
      } catch (e) {
        toast('Failed to clear data', 'error');
      }
    }
  };

  // Permanently Delete Entire Account & Data
  const handleDeleteAccount = async (e) => {
    e?.preventDefault?.();
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setDeletingAccount(true);
    try {
      await api.deleteAccount({
        reason: deleteReason,
        feedback: deleteFeedback.trim(),
      });
      sounds.playSuccess();
      toast('Your account and all associated data have been permanently erased.', 'info');
      setDeleteAccountModalOpen(false);
      logout();
      navigate('/auth');
    } catch (err) {
      toast(err.message || 'Failed to delete account', 'error');
    } finally {
      setDeletingAccount(false);
    }
  };

  const coverImageUrl = user?.coverImage || 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1600&q=80';
  const avatarUrl = user?.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${user?.name || 'User'}&backgroundColor=0f172a`;

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      {/* Hidden file inputs */}
      <input
        type="file"
        ref={avatarInputRef}
        onChange={handleAvatarFileChange}
        accept="image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={coverInputRef}
        onChange={handleCoverFileChange}
        accept="image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={restoreFileInputRef}
        onChange={handleRestoreFileSelect}
        accept=".json,application/json"
        className="hidden"
      />

      {/* 1. POLISHED PROFILE BANNER & IDENTITY CARD */}
      <div className="rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm overflow-hidden transition-colors">
        {/* Cover Banner with Generous Height & Gradient Edge */}
        <div className="relative h-56 sm:h-64 md:h-72 w-full bg-slate-900 overflow-hidden group">
          <img
            src={coverImageUrl}
            alt="Profile Cover"
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
          {/* Multi-Color Brand Hairline Accent */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-red-500 via-green-500 via-amber-400 to-blue-500 z-10" />

          {/* Smooth Dark Gradient Overlays */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

          {/* Cover Action Controls (Pill Toolbar) */}
          <div className="absolute top-4 right-4 flex items-center gap-2 z-20">
            <button
              onClick={() => coverInputRef.current?.click()}
              disabled={uploadingCover}
              className="px-3 py-1.5 rounded-xl bg-black/60 hover:bg-black/80 backdrop-blur-md text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition border border-white/20 hover:scale-105"
              title="Upload custom cover photo"
            >
              <Upload size={13} className={uploadingCover ? 'animate-bounce' : ''} />
              <span>{uploadingCover ? 'Uploading...' : 'Change Cover'}</span>
            </button>

            <button
              onClick={() => setShowCoverPresets(!showCoverPresets)}
              className="px-3 py-1.5 rounded-xl bg-black/60 hover:bg-black/80 backdrop-blur-md text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition border border-white/20 hover:scale-105"
            >
              <Sparkles size={13} />
              <span>Presets</span>
            </button>

            {user?.coverImage && (
              <button
                onClick={handleRemoveCover}
                className="p-1.5 rounded-xl bg-black/60 hover:bg-rose-900/80 backdrop-blur-md text-white text-xs font-semibold shadow-sm transition border border-white/20"
                title="Remove cover image"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>

          {/* Cover Preset Drawer */}
          {showCoverPresets && (
            <div className="absolute inset-x-4 top-14 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md p-4 rounded-2xl border border-slate-200 dark:border-zinc-700 shadow-2xl z-30 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                  Select a Curated Cover Preset
                </span>
                <button
                  onClick={() => setShowCoverPresets(false)}
                  className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 font-bold p-1"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                {PRESET_COVERS.map((preset) => (
                  <button
                    key={preset.name}
                    onClick={() => handleSelectPresetCover(preset.url)}
                    className="relative h-20 rounded-xl overflow-hidden border-2 border-transparent hover:border-purple-500 transition group text-left hover:scale-102"
                  >
                    <img src={preset.url} alt={preset.name} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/40 flex items-end p-1.5">
                      <span className="text-[10px] font-bold text-white drop-shadow-sm leading-tight">
                        {preset.name}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Elevated Avatar & Identity Header — Separated completely to prevent overlap */}
        <div className="px-6 sm:px-8 pb-6 pt-0 relative">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-14 sm:-mt-16 mb-4">
            {/* Avatar Squircle Card */}
            <div className="relative group shrink-0">
              <img
                src={avatarUrl}
                alt={user?.name || 'User'}
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-slate-100 dark:bg-zinc-800 object-cover ring-4 ring-white dark:ring-zinc-900 shadow-xl"
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="absolute inset-0 rounded-3xl bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-xs font-semibold backdrop-blur-xs cursor-pointer"
                title="Change Profile Photo"
              >
                <Camera size={22} className={uploadingAvatar ? 'animate-spin' : ''} />
                <span className="text-[10px] mt-1 font-medium">
                  {uploadingAvatar ? 'Uploading...' : 'Change Photo'}
                </span>
              </button>
            </div>

            {/* Quick Actions (Change Avatar / Sign Out) */}
            <div className="flex items-center gap-2 pt-2 sm:pt-0 self-start sm:self-auto">
              <button
                onClick={() => avatarInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <Camera size={14} />
                <span>Change Photo</span>
              </button>
              <button
                onClick={logout}
                className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/20 dark:hover:bg-rose-950/40 dark:text-rose-400 text-xs font-semibold border border-rose-200 dark:border-rose-900/30 flex items-center gap-1.5 transition"
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {/* User Name & Bio — Clean and dashing with crisp white typography in dark mode */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                {user?.name || 'Seyal Maker'}
              </h1>
              <CheckCircle2 size={20} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                {user?.plan || 'Individual'} Tier
              </span>
            </div>

            <p className="text-xs font-semibold text-slate-500 dark:text-zinc-400 flex items-center gap-2">
              <span>{user?.email}</span>
              <span>•</span>
              <span className="font-mono text-[11px] text-slate-400 dark:text-zinc-500">
                Timezone: {user?.timezone || timezone || 'UTC'}
              </span>
            </p>

            <p className="text-xs sm:text-sm text-slate-700 dark:text-zinc-300 max-w-2xl leading-relaxed pt-1">
              {user?.bio || 'Maker, builder, and execution focused on Seyal.'}
            </p>
          </div>

          {/* Quick Metrics Counter Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 mt-5 border-t border-slate-100 dark:border-zinc-800/80">
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 mb-1">
                <FileText size={15} />
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Notes Stored
                </span>
              </div>
              <span className="text-xl font-black text-slate-900 dark:text-white">{stats.notes}</span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400 mb-1">
                <CheckSquare size={15} />
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Tasks Done
                </span>
              </div>
              <span className="text-xl font-black text-slate-900 dark:text-white">{stats.todos}</span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 mb-1">
                <Flame size={15} />
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Active Habits
                </span>
              </div>
              <span className="text-xl font-black text-slate-900 dark:text-white">{stats.habits}</span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 mb-1">
                <Clock size={15} />
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Deep Work
                </span>
              </div>
              <span className="text-xl font-black text-slate-900 dark:text-white">{stats.focusMinutes}m</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. DATA BACKUP, EXPORT & RESTORE CARD */}
      <div className="rounded-3xl p-6 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4 transition-colors">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-zinc-800">
          <Download size={18} className="text-emerald-500" />
          <h3 className="font-bold text-slate-900 dark:text-white text-base">
            Workspace Backup & Restore
          </h3>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {/* Export JSON Card */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700/60 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Download size={16} className="text-emerald-600 dark:text-emerald-400" />
                <p className="font-bold text-xs text-slate-900 dark:text-white">Export Backup (JSON)</p>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
                Download a complete offline archive of all your notes, tasks, habits, events, alarms, and focus sessions.
              </p>
            </div>
            <button
              onClick={handleExportData}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm flex items-center justify-center gap-1.5 transition self-start"
            >
              <Download size={13} />
              <span>Download JSON Backup</span>
            </button>
          </div>

          {/* Restore JSON Card */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700/60 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <FileUp size={16} className="text-purple-600 dark:text-purple-400" />
                <p className="font-bold text-xs text-slate-900 dark:text-white">Restore / Import Backup</p>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
                Restore notes, tasks, and habits from an existing Seyal JSON backup file. Supports merging or full replace.
              </p>
            </div>
            <button
              onClick={() => restoreFileInputRef.current?.click()}
              className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-sm flex items-center justify-center gap-1.5 transition self-start"
            >
              <FileUp size={13} />
              <span>Select Backup File...</span>
            </button>
          </div>
        </div>

        {/* Clean Slate / Reset */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 mt-3">
          <div>
            <p className="font-semibold text-xs text-rose-700 dark:text-rose-300">Clean Slate / Reset All Workspace Data</p>
            <p className="text-[11px] text-rose-600/80 dark:text-rose-400/80">Wipes personal notes, habits, tasks, reminders and alarms so you start 100% fresh</p>
          </div>
          <button
            onClick={handleClearAllWorkspaceData}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-sm flex items-center gap-1.5 self-start sm:self-auto transition"
          >
            <Trash2 size={13} />
            <span>Reset Data</span>
          </button>
        </div>
      </div>

      {/* 3. WORKSPACE PLAN TIER CARD */}
      <div className="rounded-3xl p-6 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4 transition-colors">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <Sparkles size={18} className="text-indigo-600 dark:text-indigo-400" />
            <h3 className="font-bold text-slate-900 dark:text-white text-base">Workspace Plan Tier</h3>
          </div>
          <Link
            to="/pricing"
            className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
          >
            <span>Explore All Plans</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-black text-slate-900 dark:text-white text-base capitalize">
                {user?.plan === 'enterprise'
                  ? 'Enterprise Plan (Multiple Teams)'
                  : user?.plan === 'team'
                  ? 'Team Plan (Single Team)'
                  : 'Individual Plan (Personal Focus)'}
              </span>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                100% Free
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {user?.plan === 'enterprise'
                ? 'Multi-team governance, centralized org dashboard, cross-team analytics, and isolated personal sandbox.'
                : user?.plan === 'team'
                ? 'Single team workspace with email invites, shared dashboard, task assignments, and isolated personal sandbox.'
                : 'Solo focus with private notes, smart to-dos, habits, calendar, alarms, and pomodoro timer.'}
            </p>
          </div>

          <Link
            to="/pricing"
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm transition text-center shrink-0"
          >
            Change Plan
          </Link>
        </div>
      </div>

      {/* 4. THEME & APPEARANCE */}
      <div className="rounded-3xl p-6 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4 transition-colors">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-zinc-800">
          <Palette size={18} className="text-indigo-600 dark:text-indigo-400" />
          <h3 className="font-bold text-slate-900 dark:text-white text-base">Appearance & Theme</h3>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div
            onClick={() => {
              switchTheme('light');
              sounds.playClick();
            }}
            className={`p-4 rounded-2xl border transition cursor-pointer flex items-center gap-4 ${
              theme === 'light'
                ? 'border-indigo-600 bg-indigo-50/50 shadow-sm ring-1 ring-indigo-600'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-amber-500 shadow-sm">
              <Sun size={24} />
            </div>
            <div>
              <p className="font-bold text-slate-900 text-sm">Clean White (Light)</p>
              <p className="text-xs text-slate-500">Crisp white background, high contrast, clean modern workspace</p>
            </div>
          </div>

          <div
            onClick={() => {
              switchTheme('dark');
              sounds.playClick();
            }}
            className={`p-4 rounded-2xl border transition cursor-pointer flex items-center gap-4 ${
              theme === 'dark'
                ? 'border-indigo-500 bg-zinc-800/80 shadow-sm ring-1 ring-indigo-500'
                : 'border-zinc-700 hover:border-zinc-600 bg-zinc-900'
            }`}
          >
            <div className="w-12 h-12 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-indigo-400 shadow-sm">
              <Moon size={24} />
            </div>
            <div>
              <p className="font-bold text-zinc-100 text-sm">Proper Dark (Zinc)</p>
              <p className="text-xs text-zinc-400">Deep obsidian zinc palette with crisp pure-white contrast</p>
            </div>
          </div>
        </div>
      </div>

      {/* 5. PERSONAL DETAILS FORM */}
      <div className="rounded-3xl p-6 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4 transition-colors">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-zinc-800">
          <User size={18} className="text-cyan-600 dark:text-cyan-400" />
          <h3 className="font-bold text-slate-900 dark:text-white text-base">Personal Details</h3>
        </div>

        <form onSubmit={handleUpdateProfile} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Timezone
              </label>
              <input
                type="text"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                placeholder="e.g. UTC, Asia/Kolkata"
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
              Headline / Bio
            </label>
            <input
              type="text"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="What are you building?"
              className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Default Pomodoro Focus (minutes)
              </label>
              <input
                type="number"
                min="5"
                max="90"
                value={pomodoroWork}
                onChange={(e) => setPomodoroWork(e.target.value)}
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Default Short Break (minutes)
              </label>
              <input
                type="number"
                min="1"
                max="30"
                value={pomodoroBreak}
                onChange={(e) => setPomodoroBreak(e.target.value)}
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm flex items-center gap-1.5 transition"
            >
              <Save size={14} />
              <span>{savingProfile ? 'Saving...' : 'Save Profile'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* 6. SECURITY: CHANGE PASSWORD */}
      <div className="rounded-3xl p-6 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4 transition-colors">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-zinc-800">
          <KeyRound size={18} className="text-slate-700 dark:text-zinc-300" />
          <h3 className="font-bold text-slate-900 dark:text-white text-base">Security & Password</h3>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingPassword}
              className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-semibold shadow-sm flex items-center gap-1.5 transition"
            >
              <KeyRound size={14} />
              <span>{savingPassword ? 'Updating...' : 'Update Password'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* 7. DANGER ZONE: PERMANENT ACCOUNT DELETION */}
      <div className="rounded-3xl p-6 bg-white dark:bg-zinc-900 border border-rose-200 dark:border-rose-900/50 shadow-sm space-y-4 transition-colors">
        <div className="flex items-center justify-between pb-3 border-b border-rose-100 dark:border-rose-900/30">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
              <Trash2 size={16} />
            </div>
            <div>
              <h3 className="font-bold text-rose-600 dark:text-rose-400 text-base">Danger Zone: Permanent Account Deletion</h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">Irreversible erasure of your profile and all personal productivity data</p>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <p className="font-bold text-xs text-rose-800 dark:text-rose-200">
              Permanently Delete Your Account & All Stored Records
            </p>
            <p className="text-[11px] text-rose-700/80 dark:text-rose-300/80 leading-relaxed">
              Once initiated, all your notes, tasks, habits, alarms, reminders, calendar schedules, focus sessions, and owned team workspaces will be erased from our database permanently. You cannot recover this data afterwards.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDeleteConfirmText('');
              setDeleteAccountModalOpen(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 shrink-0 transition active:scale-95"
          >
            <Trash2 size={14} />
            <span>Delete Account...</span>
          </button>
        </div>
      </div>

      {/* 7. RESTORE CONFIRMATION MODAL */}
      {restoreModalOpen && restoreParsedData && (
        <div
          onClick={() => setRestoreModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <FileUp className="text-purple-600 dark:text-purple-400" size={20} />
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Restore Workspace Backup
                </h3>
              </div>
              <button
                onClick={() => setRestoreModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Loaded backup file: <strong className="text-slate-800 dark:text-zinc-200">{restoreFile?.name}</strong>
              {restoreParsedData.exportedAt && (
                <span> (Created {new Date(restoreParsedData.exportedAt).toLocaleDateString()})</span>
              )}
            </p>

            {/* Content summary detected */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700/60 space-y-2">
              <span className="text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider block">
                Items found in backup
              </span>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="p-2 rounded-xl bg-white dark:bg-zinc-800 border border-slate-100 dark:border-zinc-700">
                  <span className="text-[10px] text-slate-400 block">Notes</span>
                  <strong className="text-slate-900 dark:text-white">
                    {Array.isArray(restoreParsedData.notes) ? restoreParsedData.notes.length : 0}
                  </strong>
                </div>
                <div className="p-2 rounded-xl bg-white dark:bg-zinc-800 border border-slate-100 dark:border-zinc-700">
                  <span className="text-[10px] text-slate-400 block">Tasks</span>
                  <strong className="text-slate-900 dark:text-white">
                    {Array.isArray(restoreParsedData.todos) ? restoreParsedData.todos.length : 0}
                  </strong>
                </div>
                <div className="p-2 rounded-xl bg-white dark:bg-zinc-800 border border-slate-100 dark:border-zinc-700">
                  <span className="text-[10px] text-slate-400 block">Habits</span>
                  <strong className="text-slate-900 dark:text-white">
                    {Array.isArray(restoreParsedData.habits) ? restoreParsedData.habits.length : 0}
                  </strong>
                </div>
                <div className="p-2 rounded-xl bg-white dark:bg-zinc-800 border border-slate-100 dark:border-zinc-700">
                  <span className="text-[10px] text-slate-400 block">Events</span>
                  <strong className="text-slate-900 dark:text-white">
                    {Array.isArray(restoreParsedData.events) ? restoreParsedData.events.length : 0}
                  </strong>
                </div>
                <div className="p-2 rounded-xl bg-white dark:bg-zinc-800 border border-slate-100 dark:border-zinc-700">
                  <span className="text-[10px] text-slate-400 block">Alarms</span>
                  <strong className="text-slate-900 dark:text-white">
                    {Array.isArray(restoreParsedData.alarms) ? restoreParsedData.alarms.length : 0}
                  </strong>
                </div>
                <div className="p-2 rounded-xl bg-white dark:bg-zinc-800 border border-slate-100 dark:border-zinc-700">
                  <span className="text-[10px] text-slate-400 block">Reminders</span>
                  <strong className="text-slate-900 dark:text-white">
                    {Array.isArray(restoreParsedData.reminders) ? restoreParsedData.reminders.length : 0}
                  </strong>
                </div>
              </div>
            </div>

            {/* Restore Strategy Radio */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-slate-600 dark:text-zinc-300 block">
                Choose Import Strategy
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRestoreMode('merge')}
                  className={`p-3 rounded-2xl border text-left transition ${
                    restoreMode === 'merge'
                      ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200'
                      : 'border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/40 text-slate-600 dark:text-zinc-400'
                  }`}
                >
                  <p className="font-bold text-xs mb-0.5">Merge (Recommended)</p>
                  <p className="text-[10px] opacity-75">Keep your existing records and add backup items</p>
                </button>

                <button
                  type="button"
                  onClick={() => setRestoreMode('replace')}
                  className={`p-3 rounded-2xl border text-left transition ${
                    restoreMode === 'replace'
                      ? 'border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200'
                      : 'border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/40 text-slate-600 dark:text-zinc-400'
                  }`}
                >
                  <p className="font-bold text-xs mb-0.5">Replace All</p>
                  <p className="text-[10px] opacity-75">Clean slate: overwrite existing items with backup</p>
                </button>
              </div>
            </div>

            {/* Action buttons */}
            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setRestoreModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteRestore}
                disabled={restoring}
                className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw size={14} className={restoring ? 'animate-spin' : ''} />
                <span>{restoring ? 'Restoring Workspace...' : 'Restore Now'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. DELETE ACCOUNT CONFIRMATION MODAL */}
      {deleteAccountModalOpen && (
        <div
          onClick={() => setDeleteAccountModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white dark:bg-zinc-900 border border-rose-200 dark:border-rose-900/60 rounded-3xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                    Permanently Delete Account?
                  </h3>
                  <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
                    Warning: This action is permanent and cannot be undone
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteAccountModalOpen(false)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 transition"
              >
                <X size={18} />
              </button>
            </div>

            {/* Data loss summary warning */}
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 space-y-2">
              <p className="text-xs font-bold text-rose-800 dark:text-rose-200">
                The following records tied to {user?.email} will be permanently erased:
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                <div className="p-2 rounded-xl bg-white dark:bg-zinc-800 border border-rose-100 dark:border-rose-900/30">
                  <span className="text-[10px] text-slate-400 block">Notes</span>
                  <strong className="text-rose-700 dark:text-rose-300 font-mono text-sm">{stats.notes || 0}</strong>
                </div>
                <div className="p-2 rounded-xl bg-white dark:bg-zinc-800 border border-rose-100 dark:border-rose-900/30">
                  <span className="text-[10px] text-slate-400 block">Tasks</span>
                  <strong className="text-rose-700 dark:text-rose-300 font-mono text-sm">{stats.todos || 0}</strong>
                </div>
                <div className="p-2 rounded-xl bg-white dark:bg-zinc-800 border border-rose-100 dark:border-rose-900/30">
                  <span className="text-[10px] text-slate-400 block">Habits</span>
                  <strong className="text-rose-700 dark:text-rose-300 font-mono text-sm">{stats.habits || 0}</strong>
                </div>
                <div className="p-2 rounded-xl bg-white dark:bg-zinc-800 border border-rose-100 dark:border-rose-900/30">
                  <span className="text-[10px] text-slate-400 block">Focus Log</span>
                  <strong className="text-rose-700 dark:text-rose-300 font-mono text-sm">{stats.focusMinutes || 0}m</strong>
                </div>
              </div>
            </div>

            {/* Reason for Deleting */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300">
                Why are you deleting your account? <span className="text-rose-500">*</span>
              </label>
              <select
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-rose-500 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-zinc-100 font-semibold outline-none"
              >
                <option value="Missing features I need">Missing features I need</option>
                <option value="Too complicated / difficult to use">Too complicated / difficult to use</option>
                <option value="Switching to an alternative tool">Switching to an alternative tool</option>
                <option value="Temporary break / no longer needed">Temporary break / no longer needed</option>
                <option value="Performance issues or bugs">Performance issues or bugs</option>
                <option value="Pricing / too expensive">Pricing / too expensive</option>
                <option value="Privacy or data concerns">Privacy or data concerns</option>
                <option value="Other">Other reason</option>
              </select>
            </div>

            {/* Optional Feedback */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300">
                What could we have done better? (Optional feedback)
              </label>
              <textarea
                rows={3}
                placeholder="Share your thoughts or what we could improve..."
                value={deleteFeedback}
                onChange={(e) => setDeleteFeedback(e.target.value)}
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-rose-500 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
              />
            </div>

            {/* Confirm by typing DELETE */}
            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-zinc-800">
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300">
                To confirm, type <span className="font-mono text-rose-600 dark:text-rose-400 font-black">DELETE</span> below:
              </label>
              <input
                type="text"
                placeholder="DELETE"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-rose-500 rounded-xl px-3.5 py-2 text-xs font-mono font-bold text-slate-900 dark:text-zinc-100 outline-none tracking-wider"
              />
            </div>

            {/* Action buttons */}
            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setDeleteAccountModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
              >
                Keep My Account
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE' || deletingAccount}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Trash2 size={14} className={deletingAccount ? 'animate-spin' : ''} />
                <span>{deletingAccount ? 'Erasing Everything...' : 'Permanently Delete Account'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfilePage;
