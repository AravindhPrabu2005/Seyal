import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Pin,
  Trash2,
  FileText,
  CheckSquare,
  List,
  Heading1,
  Heading2,
  Heading3,
  Quote,
  Minus,
  Copy,
  Download,
  Share2,
  ExternalLink,
  Smile,
  Image as ImageIcon,
  Check,
  Globe,
  X,
  Folder,
  FolderPlus,
  FolderOpen,
  ChevronDown,
  ChevronRight,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Highlighter,
  Code as CodeIcon,
  Table as TableIcon,
  Link2,
  ListOrdered,
  Sparkles,
  AlertTriangle,
  MoveRight,
  PanelLeftClose,
  PanelLeftOpen,
  Maximize2,
  Minimize2,
  Printer,
  Undo2,
  Redo2,
  Clock,
  BookOpen,
  Tag,
  Palette,
  FileDown,
  MoreVertical,
  Sliders,
  CheckCircle2,
  Upload,
  Crop,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  RotateCw,
  ChevronLeft,
  Info,
  User,
  Users,
  UserPlus,
  Eye,
  Crown,
  Lock,
  ArrowLeft,
  RefreshCw,
  LayoutGrid,
  Mic,
  Volume2,
  Square,
  Paperclip,
  ListTree,
  Expand,
  Shrink,
} from 'lucide-react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { sounds } from '../../utils/audio';
import { SlashCommandMenu, SLASH_COMMANDS } from '../../components/Notes/SlashCommandMenu';
import { LinkPickerMenu } from '../../components/Notes/LinkPickerMenu';
import { htmlToMarkdown, downloadMarkdown, downloadHtml, printDocument } from '../../utils/exportUtils';

const EMOJI_PALETTE = ['📝', '💡', '🚀', '🎯', '⚡', '📚', '☕', '🔬', '🧠', '🎨', '📌', '🔥', '🏆', '✨', '💼', '💻', '🌟', '🛠️', '🌿', '🧭', '🔮', '🎉', '🧩', '📈'];

const COVER_PRESETS = [
  { name: 'None', value: 'none', bg: '#e2e8f0' },
  { name: 'Aurora Indigo', value: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', bg: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' },
  { name: 'Emerald Wave', value: 'linear-gradient(135deg, #0ba360 0%, #3cba92 100%)', bg: 'linear-gradient(135deg, #0ba360 0%, #3cba92 100%)' },
  { name: 'Sunset Horizon', value: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)', bg: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)' },
  { name: 'Cyber Blue', value: 'linear-gradient(135deg, #2af598 0%, #009efd 100%)', bg: 'linear-gradient(135deg, #2af598 0%, #009efd 100%)' },
  { name: 'Alpine Peak', value: 'url("https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1600&q=80") center/cover', bg: '#475569' },
  { name: 'Cosmic Nebula', value: 'url("https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=1600&q=80") center/cover', bg: '#0f172a' },
  { name: 'Minimalist Slate', value: 'url("https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=1600&q=80") center/cover', bg: '#94a3b8' },
];

const HIGHLIGHT_COLORS = [
  { name: 'Yellow', color: '#fef08a' },
  { name: 'Green', color: '#bbf7d0' },
  { name: 'Blue', color: '#bfdbfe' },
  { name: 'Pink', color: '#fbcfe8' },
  { name: 'Purple', color: '#e9d5ff' },
];

const TEMPLATES = [
  {
    name: '📋 Meeting Notes',
    icon: '📋',
    title: 'Team Sync Meeting',
    content: `<h1>Team Sync Meeting</h1><p><strong>Date:</strong> ${new Date().toLocaleDateString()}<br/><strong>Attendees:</strong> Alex, Jordan, Sam</p><h2>Agenda</h2><ol><li>Review sprint deliverables</li><li>Key blockers &amp; priorities</li><li>Next steps</li></ol><h2>Action Items</h2><div class="checklist-item"><input type="checkbox"/> <span>Finalize design review</span></div><div class="checklist-item"><input type="checkbox"/> <span>Deploy release candidate</span></div><blockquote>"Execution is everything."</blockquote>`,
  },
  {
    name: '🚀 Project Plan',
    icon: '🚀',
    title: 'Project Roadmap & Goals',
    content: `<h1>Project Roadmap</h1><p><strong>Objective:</strong> Launch feature v2.0 on schedule</p><h2>Key Milestones</h2><ul><li>Milestone 1: Core Architecture</li><li>Milestone 2: User Testing</li><li>Milestone 3: Production Rollout</li></ul><h2>Deliverables</h2><div class="checklist-item"><input type="checkbox"/> <span>Database schemas &amp; models</span></div><div class="checklist-item"><input type="checkbox"/> <span>Frontend responsive UI</span></div><div class="callout-box"><span>💡</span><div>Make sure all accessibility checks pass before launch!</div></div>`,
  },
  {
    name: '💡 Brainstorm Canvas',
    icon: '💡',
    title: 'Brainstorm & Ideation Canvas',
    content: `<h1>Brainstorm Canvas</h1><p><strong>Topic / Problem Statement:</strong> How might we elevate team productivity by 10x?</p><h2>Core Hypotheses</h2><ul><li>Hypothesis A: Seamless real-time cross-team collaboration</li><li>Hypothesis B: Automated sprint velocity dashboards</li></ul><h2>Crazy Ideas</h2><ul><li>AI-assisted notes summaries</li><li>Voice chimes for task handoffs</li></ul><h2>Next Experiment</h2><div class="checklist-item"><input type="checkbox"/> <span>Build interactive prototype &amp; interview 5 users</span></div>`,
  },
  {
    name: '📚 Technical Spec',
    icon: '📚',
    title: 'Architecture & Technical Spec',
    content: `<h1>Technical Specification</h1><p><strong>System:</strong> Distributed Collaboration Engine</p><h2>Overview</h2><p>High-level description of data models, synchronization logic, and API endpoints.</p><h2>API Endpoints</h2><ul><li><code>POST /api/teams/:id/tasks</code> — Assign and broadcast team tasks</li><li><code>POST /api/organizations/:id/assign-lead</code> — Designate squad leadership</li></ul><h2>Security &amp; Privacy</h2><p>Personal workspaces must remain strictly isolated and isolated from team-wide queries.</p>`,
  },
  {
    name: '🧠 Daily Journal',
    icon: '🧠',
    title: 'Daily Reflection',
    content: `<h1>Daily Reflection — ${new Date().toLocaleDateString()}</h1><h2>3 Wins Today</h2><ol><li>Completed priority tasks</li><li>25-minute deep focus block</li><li>Maintained habit streak</li></ol><h2>What did I learn today?</h2><p>Write key thoughts here...</p><h2>Tomorrow's Wildly Important Goal</h2><div class="checklist-item"><input type="checkbox"/> <span>Focus on the #1 leverage activity</span></div>`,
  },
];

// Fast note enricher for instant 0ms search & snippet rendering
const enrichNote = (n) => {
  if (!n) return n;
  if (n._plainText !== undefined && n._snippet !== undefined) return n;
  const rawContent = n.content || '';
  const clean = rawContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const plainText = clean.toLowerCase();
  const snippet = clean.slice(0, 110) + (clean.length > 110 ? '...' : '');
  const wordCount = clean ? clean.split(' ').filter(Boolean).length : 0;
  return {
    ...n,
    _clean: clean,
    _plainText: plainText,
    _snippet: snippet || 'No additional text...',
    _wordCount: wordCount,
  };
};

const getNotesCacheKey = (workspaceType, activeTeamId) => {
  const isTeam = workspaceType === 'team' || workspaceType === 'enterprise';
  const targetTeamId = isTeam
    ? activeTeamId || (typeof window !== 'undefined' ? localStorage.getItem('seyal_active_team_id') : 'team_default')
    : 'personal';
  return `seyal_notes_cache_${targetTeamId}`;
};

const getCachedNotes = (workspaceType, activeTeamId) => {
  if (typeof window === 'undefined') return [];
  try {
    const key = getNotesCacheKey(workspaceType, activeTeamId);
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map(enrichNote);
      }
    }
  } catch (e) {}
  return [];
};

export const NotesPage = () => {
  const { toast } = useNotification();
  const { user: currentUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // Team Workspaces & Space Separation (Strictly Isolated by Workspace Context)
  const { workspaceType, activeTeamId, activeTeam, teams: contextTeams } = useWorkspace();
  const [teams, setTeams] = useState([]);
  const [sharingTeam, setSharingTeam] = useState(false);

  const isTeamWorkspace = workspaceType === 'team' || workspaceType === 'enterprise';
  const activeSpace = isTeamWorkspace ? 'team' : 'personal';
  const selectedTeamId = isTeamWorkspace ? (activeTeamId || teams[0]?._id || null) : null;

  // Instant 0ms Cache Loading from localStorage
  const [notes, setNotes] = useState(() => getCachedNotes(workspaceType, activeTeamId));
  const [loading, setLoading] = useState(() => getCachedNotes(workspaceType, activeTeamId).length === 0);
  const [selectedNoteId, setSelectedNoteId] = useState(null);
  const activeNote = notes.find((n) => n._id === selectedNoteId) || null;
  const canEditNote = activeNote ? activeNote.access?.canEdit !== false : true;
  const canShareNote = activeNote ? activeNote.access?.canShare !== false : true;
  const canDeleteNote = activeNote ? activeNote.access?.canDelete !== false : true;
  const isOwner = activeNote ? activeNote.access?.isOwner !== false : true;
  const [search, setSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isComfortableWidth, setIsComfortableWidth] = useState(true);

  // Popover controls
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const [showHighlightPicker, setShowHighlightPicker] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareTab, setShareTab] = useState('team'); // 'team' | 'people' | 'web'
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('edit'); // 'full' | 'edit' | 'view'
  const [inviting, setInviting] = useState(false);
  const [copiedPageLink, setCopiedPageLink] = useState(false);
  const [showNewFolderModal, setShowNewFolderModal] = useState(false);
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [saveStatus, setSaveStatus] = useState('Saved');
  const [mobileActionsOpen, setMobileActionsOpen] = useState(false);

  useEffect(() => {
    if (contextTeams && contextTeams.length > 0) {
      setTeams(contextTeams);
    }
  }, [contextTeams]);

  // Synchronize when switching workspaces in sidebar: 0ms instant display from cache + background revalidation
  useEffect(() => {
    setSelectedNoteId(null);
    const cached = getCachedNotes(workspaceType, activeTeamId);
    if (cached.length > 0) {
      setNotes(cached);
      setLoading(false);
    } else {
      setNotes([]);
      setLoading(true);
    }
    fetchNotes(cached.length > 0);
  }, [workspaceType, activeTeamId]);

  // Persist notes cache to localStorage on updates
  useEffect(() => {
    if (!loading && notes) {
      try {
        const key = getNotesCacheKey(workspaceType, activeTeamId);
        localStorage.setItem(key, JSON.stringify(notes));
      } catch (e) {}
    }
  }, [notes, loading, workspaceType, activeTeamId]);

  // Search Engine & Spotlight (Ctrl+K)
  const [searchScope, setSearchScope] = useState('all'); // 'all' | 'title' | 'content'
  const [showSpotlight, setShowSpotlight] = useState(false);
  const [spotlightQuery, setSpotlightQuery] = useState('');
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const searchInputRef = useRef(null);
  const spotlightInputRef = useRef(null);

  // Confirmation Modals
  const [noteToDelete, setNoteToDelete] = useState(null);
  const [folderToDelete, setFolderToDelete] = useState(null);

  // Floating Selection Bubble (Bold, Italic, Underline on highlighted text)
  const [selectionBubble, setSelectionBubble] = useState({ visible: false, x: 0, y: 0 });
  const savedRangeRef = useRef(null);

  // Custom Banner & Note Image Upload & Cropper State
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropTarget, setCropTarget] = useState({ type: 'cover' }); // { type: 'cover' } | { type: 'note-image', cardId: '...' }
  const [rawImageSrc, setRawImageSrc] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [uploadingCover, setUploadingCover] = useState(false);

  const coverFileInputRef = useRef(null);
  const cropContainerRef = useRef(null);
  const cropImageRef = useRef(null);

  // Folder states
  const [newFolderName, setNewFolderName] = useState('');
  const [customFolders, setCustomFolders] = useState(() => {
    try {
      const saved = localStorage.getItem('seyal_note_folders');
      return saved ? JSON.parse(saved) : ['Work', 'Personal', 'Ideas', 'Projects'];
    } catch (e) {
      return ['Work', 'Personal', 'Ideas', 'Projects'];
    }
  });
  const [selectedFolderFilter, setSelectedFolderFilter] = useState('all');
  const [expandedFolders, setExpandedFolders] = useState({ Work: true, Personal: true, Projects: true, Ideas: true });

  const editorRef = useRef(null);
  const saveTimeoutRef = useRef(null);
  const isUpdatingFromState = useRef(false);
  const exportMenuRef = useRef(null);

  // Notion-style slash commands menu state
  const [slashMenu, setSlashMenu] = useState({
    visible: false,
    position: null,
    query: '',
    selectedIndex: 0,
  });
  const [showExportMenu, setShowExportMenu] = useState(false);

  // Zen / Distraction-Free Mode & Floating Table of Contents (ToC)
  const [zenMode, setZenMode] = useState(false);
  const [showToC, setShowToC] = useState(false);

  const toggleZenMode = useCallback(() => {
    sounds.playClick();
    setZenMode((prev) => {
      const next = !prev;
      window.dispatchEvent(new CustomEvent('seyal_zen_mode_changed', { detail: { active: next } }));
      return next;
    });
  }, []);

  useEffect(() => {
    const handleZen = (e) => {
      setZenMode(Boolean(e.detail?.active));
    };
    window.addEventListener('seyal_zen_mode_changed', handleZen);
    return () => window.removeEventListener('seyal_zen_mode_changed', handleZen);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'Z' || e.key === 'z')) {
        e.preventDefault();
        toggleZenMode();
      } else if (e.key === 'Escape' && zenMode) {
        e.preventDefault();
        toggleZenMode();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [zenMode, toggleZenMode]);

  // Extract headings (h1, h2, h3) from the live editor DOM
  const tocHeadings = useMemo(() => {
    if (!editorRef.current) return [];
    const elements = Array.from(editorRef.current.querySelectorAll('h1, h2, h3'));
    return elements
      .map((el) => {
        const tag = el.tagName.toLowerCase();
        const level = tag === 'h1' ? 1 : tag === 'h2' ? 2 : 3;
        const text = el.innerText?.trim() || '';
        return { element: el, level, text };
      })
      .filter((h) => h.text.length > 0);
  }, [activeNote?._id, activeNote?.content, showToC]);

  const scrollToHeading = (element) => {
    if (!element) return;
    sounds.playClick();
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    element.classList.add('ring-2', 'ring-purple-500', 'rounded-lg', 'transition-all', 'duration-500');
    setTimeout(() => {
      element.classList.remove('ring-2', 'ring-purple-500', 'rounded-lg');
    }, 1500);
  };

  // Media Inputs & Inline Voice Note Recording
  const noteAudioInputRef = useRef(null);
  const noteImageInputRef = useRef(null);
  const noteAttachmentInputRef = useRef(null);
  const [isRecordingNoteAudio, setIsRecordingNoteAudio] = useState(false);
  const [noteRecordingDuration, setNoteRecordingDuration] = useState(0);
  const noteMediaRecorderRef = useRef(null);
  const noteRecordingTimerRef = useRef(null);

  // Full View Lightbox Modal for Attachments & Images
  const [fullViewModal, setFullViewModal] = useState({
    isOpen: false,
    items: [],
    currentIndex: 0,
    zoom: 1,
    rotation: 0,
    pan: { x: 0, y: 0 },
  });
  const [isFullViewDragging, setIsFullViewDragging] = useState(false);
  const [fullViewDragStart, setFullViewDragStart] = useState({ x: 0, y: 0 });

  // Note link ([[) and Task mention (@) state
  const [linkPicker, setLinkPicker] = useState({
    visible: false,
    type: 'note', // 'note' | 'task'
    position: null,
    query: '',
    selectedIndex: 0,
  });
  const [availableTasks, setAvailableTasks] = useState([]);

  const [hubViewMode, setHubViewMode] = useState('grid'); // 'grid' | 'list'
  const [hubSortOrder, setHubSortOrder] = useState('recent'); // 'recent' | 'newest' | 'az' | 'za'
  const [isSyncing, setIsSyncing] = useState(false);

  // Card Action Popover & Modals
  const [activeMenuNoteId, setActiveMenuNoteId] = useState(null);
  const [noteToRename, setNoteToRename] = useState(null);
  const [renameTitle, setRenameTitle] = useState('');
  const [noteToMove, setNoteToMove] = useState(null);
  const [targetMoveFolder, setTargetMoveFolder] = useState('');

  // Close card action menus on clicking anywhere outside
  useEffect(() => {
    const handleGlobalClick = () => setActiveMenuNoteId(null);
    if (activeMenuNoteId) {
      window.addEventListener('click', handleGlobalClick);
    }
    return () => window.removeEventListener('click', handleGlobalClick);
  }, [activeMenuNoteId]);

  // Relative time formatter helper
  const getRelativeTime = (timestamp) => {
    if (!timestamp) return 'Recently';
    const diffMs = Date.now() - new Date(timestamp).getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHour / 24);

    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHour < 24) return `${diffHour}h ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    return new Date(timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  const fetchTeams = async () => {
    try {
      const res = await api.getTeams();
      const list = res.data || [];
      setTeams(list);
      if (list.length > 0 && !selectedTeamId) {
        setSelectedTeamId(list[0]._id);
      }
    } catch (err) {
      console.error('Failed to load teams:', err);
    }
  };

  const fetchNotes = async (silent = false) => {
    try {
      const isTeam = workspaceType === 'team' || workspaceType === 'enterprise';
      const targetTeamId = isTeam ? (activeTeamId || teams[0]?._id) : null;
      const params = isTeam
        ? { space: 'team', ...(targetTeamId ? { teamId: targetTeamId } : {}) }
        : { space: 'personal' };

      if (!silent && notes.length === 0) {
        setLoading(true);
      }

      const res = await api.getNotes(params);
      let list = (res.data || []).map(enrichNote);

      // Support opening specific note via URL param e.g. /notes?id=xyz or /notes?share=n_xyz
      const urlParams = new URLSearchParams(window.location.search);
      const paramId = urlParams.get('id');
      const shareParam = urlParams.get('share');

      if (paramId || shareParam) {
        let targetNote = list.find(
          (n) => (paramId && n._id === paramId) || (shareParam && n.shareId === shareParam)
        );

        // If not in personal/team list, load external shared note directly
        if (!targetNote) {
          try {
            let externalRes = null;
            if (shareParam) {
              externalRes = await api.getPublicNote(shareParam);
            } else if (paramId) {
              externalRes = await api.getNote(paramId);
            }
            if (externalRes?.success && externalRes?.data) {
              targetNote = enrichNote(externalRes.data);
              targetNote.isExternalShared = true;
              list = [targetNote, ...list];
            }
          } catch (e) {
            console.warn('Failed to load shared note:', e.message);
          }
        }

        if (targetNote) {
          setSelectedNoteId(targetNote._id);
        }
      }

      setNotes(list);
      try {
        const key = getNotesCacheKey(workspaceType, activeTeamId);
        localStorage.setItem(key, JSON.stringify(list));
      } catch (e) {}
    } catch (err) {
      if (notes.length === 0) toast('Failed to load notes', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleShareNoteWithTeam = async (noteId, targetTeamId) => {
    setSharingTeam(true);
    sounds.playClick();
    try {
      const res = await api.shareNoteWithTeam(noteId, targetTeamId);
      const updatedNote = res.data;
      setNotes((prev) => prev.map((n) => (n._id === noteId ? updatedNote : n)));
      toast(
        targetTeamId
          ? 'Note shared with entire team workspace! 👥'
          : 'Note moved to your Personal Space (Private). 🔒',
        'success'
      );
      sounds.playSuccess();
    } catch (err) {
      toast(err.message || 'Failed to update team sharing', 'error');
    } finally {
      setSharingTeam(false);
    }
  };

  useEffect(() => {
    fetchTeams();
    const handleUpdate = () => fetchNotes(true);
    window.addEventListener('seyal_notes_updated', handleUpdate);
    return () => window.removeEventListener('seyal_notes_updated', handleUpdate);
  }, []);

  // Return to Notes Homepage when touching Notes in main sidebar or browser back
  useEffect(() => {
    const handleResetHome = () => {
      setSelectedNoteId(null);
      setSidebarOpen(false);
      navigate('/notes');
    };

    window.addEventListener('seyal_reset_notes_home', handleResetHome);
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      setSelectedNoteId(params.get('id') || null);
    };
    window.addEventListener('popstate', handlePopState);

    const handleSpotlightEvent = () => {
      setShowSpotlight(true);
      setSpotlightQuery('');
      setSpotlightIndex(0);
    };
    window.addEventListener('seyal_open_spotlight', handleSpotlightEvent);
    window.addEventListener('open-notes-spotlight', handleSpotlightEvent);

    return () => {
      window.removeEventListener('seyal_reset_notes_home', handleResetHome);
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('seyal_open_spotlight', handleSpotlightEvent);
      window.removeEventListener('open-notes-spotlight', handleSpotlightEvent);
    };
  }, [navigate]);

  // Global Keyboard Shortcuts: Ctrl+K / Cmd+K (Spotlight Palette) or "/" (Inline search)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = e.target.tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowSpotlight(false);
        window.dispatchEvent(new CustomEvent('seyal_open_global_search'));
      } else if (e.key === 'Escape') {
        if (showSpotlight) {
          setShowSpotlight(false);
        } else if (search) {
          setSearch('');
        }
      } else if (e.key === '/' && !isInput && !activeNote && !showSpotlight) {
        e.preventDefault();
        if (searchInputRef.current) {
          searchInputRef.current.focus();
          searchInputRef.current.select();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showSpotlight, search, activeNote]);

  // Auto-focus spotlight input when modal opens
  useEffect(() => {
    if (showSpotlight && spotlightInputRef.current) {
      setTimeout(() => {
        spotlightInputRef.current?.focus();
      }, 50);
    }
  }, [showSpotlight]);

  // Load available tasks for @task mentions
  useEffect(() => {
    const loadTasks = async () => {
      try {
        const res = await api.getTodos();
        if (res && res.data) {
          setAvailableTasks(res.data);
        }
      } catch (e) {
        // Fallback silently if offline or unauthenticated
      }
    };
    loadTasks();

    return () => {
      if (noteRecordingTimerRef.current) clearInterval(noteRecordingTimerRef.current);
      if (noteMediaRecorderRef.current && noteMediaRecorderRef.current.state !== 'inactive') {
        try {
          noteMediaRecorderRef.current.stop();
        } catch (e) {
          // ignore
        }
      }
    };
  }, []);

  // Listen to router location changes: if /notes without ?id=... and without ?share=..., reset to home
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const id = params.get('id');
    const share = params.get('share');

    if (!id && !share && selectedNoteId) {
      setSelectedNoteId(null);
    } else if (id && id !== selectedNoteId) {
      const found = notes.find((n) => n._id === id);
      if (found) {
        setSelectedNoteId(id);
      } else {
        api.getNote(id).then((res) => {
          if (res?.success && res.data) {
            const fetched = res.data;
            setNotes((prev) => (prev.some((n) => n._id === fetched._id) ? prev : [fetched, ...prev]));
            setSelectedNoteId(fetched._id);
          }
        }).catch(() => {});
      }
    } else if (share) {
      const found = notes.find((n) => n.shareId === share);
      if (found) {
        if (found._id !== selectedNoteId) setSelectedNoteId(found._id);
      } else {
        api.getPublicNote(share).then((res) => {
          if (res?.success && res.data) {
            const fetched = res.data;
            fetched.isExternalShared = true;
            setNotes((prev) => (prev.some((n) => n._id === fetched._id) ? prev : [fetched, ...prev]));
            setSelectedNoteId(fetched._id);
          }
        }).catch(() => {});
      }
    }
  }, [location.search, notes]);

  const handleOpenNote = (noteId) => {
    sounds.playClick();
    setSelectedNoteId(noteId);
    navigate(`/notes?id=${noteId}`);
  };

  const handleBackToHub = () => {
    sounds.playClick();
    setSelectedNoteId(null);
    setSidebarOpen(false);
    navigate('/notes');
  };

  // Sync / Refresh handler for collaborative edits
  const handleSyncNote = async () => {
    if (!activeNote) return;
    setIsSyncing(true);
    try {
      const res = await api.getNotes();
      const list = res.data || [];
      setNotes(list);

      const latest = list.find((n) => n._id === activeNote._id);
      if (latest) {
        if (editorRef.current && editorRef.current.innerHTML !== (latest.content || '')) {
          isUpdatingFromState.current = true;
          editorRef.current.innerHTML = latest.content || '';
          isUpdatingFromState.current = false;
        }
        setSaveStatus('Saved');
        toast('Synced latest collaborator edits! 🔄', 'success');
        sounds.playClick();
      }
    } catch (err) {
      toast('Failed to sync note', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  // Notion Collaborators Management Handlers
  const handleInviteCollaborator = async (e) => {
    if (e) e.preventDefault();
    if (!activeNote || !inviteEmail.trim()) return;

    const emailToInvite = inviteEmail.trim().toLowerCase();
    if (!emailToInvite.includes('@') || !emailToInvite.includes('.')) {
      toast('Please enter a valid email address', 'error');
      return;
    }

    setInviting(true);
    try {
      const res = await api.inviteCollaborator(activeNote._id, emailToInvite, inviteRole);
      if (res.success && res.data) {
        setNotes((prev) =>
          prev.map((n) => (n._id === activeNote._id ? { ...n, collaborators: res.data.collaborators } : n))
        );
        setInviteEmail('');
        const roleLabel = inviteRole === 'full' ? 'Full access' : inviteRole === 'edit' ? 'Can edit' : 'Can view';
        toast(res.message || `Collaborator invited with "${roleLabel}"! 🎉`, 'success');
        sounds.playSuccess();
      }
    } catch (err) {
      toast(err.message || 'Failed to invite collaborator', 'error');
    } finally {
      setInviting(false);
    }
  };

  const handleUpdateCollaboratorRole = async (email, newRole) => {
    if (!activeNote) return;
    try {
      const res = await api.updateCollaboratorRole(activeNote._id, email, newRole);
      if (res.success && res.data) {
        setNotes((prev) =>
          prev.map((n) => (n._id === activeNote._id ? { ...n, collaborators: res.data.collaborators } : n))
        );
        const roleLabel = newRole === 'full' ? 'Full access' : newRole === 'edit' ? 'Can edit' : 'Can view';
        toast(`Access permissions updated to "${roleLabel}"`, 'info');
        sounds.playClick();
      }
    } catch (err) {
      toast(err.message || 'Failed to update access role', 'error');
    }
  };

  const handleRemoveCollaborator = async (email) => {
    if (!activeNote) return;
    try {
      const res = await api.removeCollaborator(activeNote._id, email);
      if (res.success && res.data) {
        setNotes((prev) =>
          prev.map((n) => (n._id === activeNote._id ? { ...n, collaborators: res.data.collaborators } : n))
        );
        toast(`Removed collaborator access for ${email}`, 'info');
        sounds.playClick();
      }
    } catch (err) {
      toast(err.message || 'Failed to remove collaborator', 'error');
    }
  };

  const handleCopyInternalLink = () => {
    const noteLink = `${window.location.origin}/notes?id=${activeNote?._id}`;
    navigator.clipboard.writeText(noteLink);
    setCopiedPageLink(true);
    toast('Internal note link copied! 📋', 'success');
    setTimeout(() => setCopiedPageLink(false), 2000);
  };

  // Sync content into contentEditable editor
  useEffect(() => {
    if (editorRef.current && activeNote) {
      const currentHtml = editorRef.current.innerHTML;
      const noteHtml = activeNote.content || '';
      if (currentHtml !== noteHtml) {
        isUpdatingFromState.current = true;
        editorRef.current.innerHTML = noteHtml;
        isUpdatingFromState.current = false;
      }
    }
  }, [selectedNoteId]);

  // Handle interactive checkboxes
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    const handleCheckboxClick = (e) => {
      if (e.target && e.target.type === 'checkbox') {
        sounds.playClick();
        const span = e.target.nextElementSibling;
        if (span) {
          if (e.target.checked) {
            span.style.textDecoration = 'line-through';
            span.style.opacity = '0.6';
          } else {
            span.style.textDecoration = 'none';
            span.style.opacity = '1';
          }
        }
        updateActiveNoteField('content', editor.innerHTML);
      }
    };

    editor.addEventListener('change', handleCheckboxClick);
    return () => editor.removeEventListener('change', handleCheckboxClick);
  }, [activeNote]);

  // Handle Custom Banner File Selection
  const handleCoverFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast('Please upload an image file (PNG, JPG, WebP)', 'error');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      toast('Image file exceeds 15MB limit', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setCropTarget({ type: 'cover' });
      setRawImageSrc(reader.result);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setCropModalOpen(true);
      setShowCoverPicker(false);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Open Image Cropper for an image in the note body
  const openImageCropperForNote = (cardId, src) => {
    setCropTarget({ type: 'note-image', cardId });
    setRawImageSrc(src);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setCropModalOpen(true);
  };

  // Dragging logic for image cropper
  const handleCropMouseDown = (e) => {
    e.preventDefault();
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleCropMouseMove = (e) => {
    if (!isDragging) return;
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleCropMouseUp = () => {
    setIsDragging(false);
  };

  // Crop & Apply Banner or Note Image
  const handleApplyCroppedBanner = async () => {
    if (!rawImageSrc) return;
    setUploadingCover(true);

    try {
      const container = cropContainerRef.current;
      const img = cropImageRef.current;
      if (!container || !img) throw new Error('Cropper is not ready');

      const isNoteImg = cropTarget?.type === 'note-image';
      const targetWidth = isNoteImg ? 1200 : 1500;
      const targetHeight = isNoteImg ? Math.round(1200 * (container.clientHeight / container.clientWidth)) : 500;

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');

      const containerRect = container.getBoundingClientRect();
      const imgRect = img.getBoundingClientRect();

      // Ratio between canvas and container
      const scaleFactor = targetWidth / containerRect.width;

      // Calculate where image is located relative to container
      const drawX = (imgRect.left - containerRect.left) * scaleFactor;
      const drawY = (imgRect.top - containerRect.top) * scaleFactor;
      const drawW = imgRect.width * scaleFactor;
      const drawH = imgRect.height * scaleFactor;

      // Draw onto canvas
      ctx.fillStyle = isNoteImg ? '#ffffff' : '#0f172a';
      ctx.fillRect(0, 0, targetWidth, targetHeight);
      ctx.drawImage(img, drawX, drawY, drawW, drawH);

      // Handle Note Image replacement
      if (isNoteImg) {
        canvas.toBlob(
          async (blob) => {
            try {
              let finalUrl = '';
              if (blob) {
                try {
                  const file = new File([blob], `note-img-${Date.now()}.jpg`, { type: 'image/jpeg' });
                  const res = await api.uploadMedia(file);
                  finalUrl = res.data?.url || res.url;
                } catch (e) {
                  console.warn('Cropped upload fallback to dataUrl:', e);
                }
              }
              if (!finalUrl) finalUrl = canvas.toDataURL('image/jpeg', 0.92);

              const card = document.getElementById(cropTarget.cardId);
              if (card) {
                const imgEl = card.querySelector('img');
                if (imgEl) imgEl.src = finalUrl;
                if (editorRef.current) updateActiveNoteField('content', editorRef.current.innerHTML);
              }
              toast('Image cropped & updated in note! ✂️', 'success');
              sounds.playSuccess();
              setCropModalOpen(false);
            } catch (err) {
              const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
              const card = document.getElementById(cropTarget.cardId);
              if (card) {
                const imgEl = card.querySelector('img');
                if (imgEl) imgEl.src = dataUrl;
                if (editorRef.current) updateActiveNoteField('content', editorRef.current.innerHTML);
              }
              toast('Image cropped locally! ✂️', 'info');
              setCropModalOpen(false);
            } finally {
              setUploadingCover(false);
            }
          },
          'image/jpeg',
          0.92
        );
        return;
      }

      // Generate Blob and upload Cover Banner
      canvas.toBlob(
        async (blob) => {
          try {
            if (!blob) throw new Error('Crop processing failed');
            const file = new File([blob], `banner-${Date.now()}.jpg`, { type: 'image/jpeg' });
            const res = await api.uploadImage(file, 'general');
            const coverUrl = `url("${res.url}") center/cover`;
            updateActiveNoteField('cover', coverUrl);
            toast('Custom banner cropped and uploaded! 🌄', 'success');
            sounds.playSuccess();
            setCropModalOpen(false);
          } catch (err) {
            console.error('Upload error:', err);
            // Fallback to base64
            const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
            updateActiveNoteField('cover', `url("${dataUrl}") center/cover`);
            toast('Custom banner cropped and applied locally!', 'success');
            setCropModalOpen(false);
          } finally {
            setUploadingCover(false);
          }
        },
        'image/jpeg',
        0.92
      );
    } catch (err) {
      toast(err.message || 'Failed to crop image', 'error');
      setUploadingCover(false);
    }
  };

  // Create Note
  const handleCreateNewPage = async (folderName = '') => {
    sounds.playClick();
    const folderToUse = folderName || (selectedFolderFilter !== 'all' && selectedFolderFilter !== 'unfiled' && selectedFolderFilter !== 'pinned' ? selectedFolderFilter : '');
    const isTeamNote = activeSpace === 'team' && (selectedTeamId || activeTeamId);
    try {
      const res = await api.createNote({
        title: 'Untitled',
        content: '<p></p>',
        icon: '📝',
        cover: '',
        folder: folderToUse,
        category: folderToUse || 'General',
        color: '#8b5cf6',
        teamId: isTeamNote ? (selectedTeamId || activeTeamId) : null,
      });
      setNotes((prev) => [res.data, ...prev]);
      setSelectedNoteId(res.data._id);
      navigate(`/notes?id=${res.data._id}`);
      const activeTeam = teams.find((t) => t._id === selectedTeamId);
      toast(
        isTeamNote
          ? `Created document in "${activeTeam?.name || 'Team'}" workspace 👥`
          : folderToUse
          ? `Created in "${folderToUse}"`
          : 'New private note created 🔒',
        'success'
      );
    } catch (err) {
      toast('Failed to create page', 'error');
    }
  };

  // Create from Template
  const handleCreateFromTemplate = async (template) => {
    sounds.playClick();
    const folderToUse = selectedFolderFilter !== 'all' && selectedFolderFilter !== 'unfiled' && selectedFolderFilter !== 'pinned' ? selectedFolderFilter : '';
    const isTeamNote = activeSpace === 'team' && (selectedTeamId || activeTeamId);
    try {
      const res = await api.createNote({
        title: template.title,
        content: template.content,
        icon: template.icon,
        folder: folderToUse,
        color: '#8b5cf6',
        teamId: isTeamNote ? (selectedTeamId || activeTeamId) : null,
      });
      setNotes((prev) => [res.data, ...prev]);
      setSelectedNoteId(res.data._id);
      navigate(`/notes?id=${res.data._id}`);
      setShowTemplatesModal(false);
      toast(`Created note from "${template.name}"`, 'success');
    } catch (e) {
      toast('Failed to create template', 'error');
    }
  };

  // Create Note with custom title (e.g. from search term)
  const handleCreateNewPageWithTitle = async (titleText = 'Untitled') => {
    sounds.playClick();
    const isTeamNote = activeSpace === 'team' && (selectedTeamId || activeTeamId);
    try {
      const res = await api.createNote({
        title: titleText.trim() || 'Untitled',
        content: '<p></p>',
        icon: '📝',
        cover: '',
        folder: '',
        category: 'General',
        color: '#8b5cf6',
        teamId: isTeamNote ? (selectedTeamId || activeTeamId) : null,
      });
      setNotes((prev) => [res.data, ...prev]);
      setSelectedNoteId(res.data._id);
      navigate(`/notes?id=${res.data._id}`);
      toast(`Created note "${titleText}"! ✨`, 'success');
    } catch (err) {
      toast('Failed to create note', 'error');
    }
  };

  // Add Custom Folder
  const handleCreateFolder = (e) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    const trimmed = newFolderName.trim();
    if (!customFolders.includes(trimmed)) {
      const updated = [...customFolders, trimmed];
      setCustomFolders(updated);
      localStorage.setItem('seyal_note_folders', JSON.stringify(updated));
      setExpandedFolders((prev) => ({ ...prev, [trimmed]: true }));
      toast(`Folder "${trimmed}" created!`, 'success');
    }
    setNewFolderName('');
    setShowNewFolderModal(false);
  };

  // Delete Folder Action
  const handleConfirmDeleteFolder = async (deleteNotesInside = false) => {
    if (!folderToDelete) return;

    try {
      const notesInFolder = notes.filter((n) => n.folder === folderToDelete);

      if (deleteNotesInside) {
        for (const n of notesInFolder) {
          await api.deleteNote(n._id);
        }
        setNotes((prev) => prev.filter((n) => n.folder !== folderToDelete));
        if (activeNote && activeNote.folder === folderToDelete) {
          setSelectedNoteId(null);
        }
        toast(`Deleted folder "${folderToDelete}" and all its notes`, 'success');
      } else {
        for (const n of notesInFolder) {
          await api.updateNote(n._id, { folder: '' });
        }
        setNotes((prev) =>
          prev.map((n) => (n.folder === folderToDelete ? { ...n, folder: '' } : n))
        );
        toast(`Folder "${folderToDelete}" removed. Notes moved to Unfiled.`, 'info');
      }

      const updatedFolders = customFolders.filter((f) => f !== folderToDelete);
      setCustomFolders(updatedFolders);
      localStorage.setItem('seyal_note_folders', JSON.stringify(updatedFolders));
      if (selectedFolderFilter === folderToDelete) {
        setSelectedFolderFilter('all');
      }
    } catch (err) {
      toast('Failed to delete folder', 'error');
    } finally {
      setFolderToDelete(null);
    }
  };

  // Delete Note Action
  const handleConfirmDeleteNote = async () => {
    if (!noteToDelete) return;
    try {
      await api.deleteNote(noteToDelete._id);
      const remaining = notes.filter((n) => n._id !== noteToDelete._id);
      setNotes(remaining);
      if (selectedNoteId === noteToDelete._id) {
        setSelectedNoteId(null);
        navigate('/notes');
      }
      toast('Note deleted permanently', 'success');
      sounds.playClick();
    } catch (err) {
      toast('Failed to delete note', 'error');
    } finally {
      setNoteToDelete(null);
    }
  };

  // Pin Note Toggle
  const handleTogglePinNote = async (noteId, e) => {
    if (e) e.stopPropagation();
    try {
      const res = await api.togglePinNote(noteId);
      setNotes((prev) =>
        prev.map((n) => (n._id === noteId ? { ...n, isPinned: res.data.isPinned } : n))
      );
      toast(res.data.isPinned ? 'Note pinned to top 📌' : 'Note unpinned', 'info');
      sounds.playClick();
    } catch (e) {
      toast('Failed to toggle pin', 'error');
    }
  };

  // Duplicate Note Action
  const handleDuplicateNote = async (note, e) => {
    if (e) e.stopPropagation();
    setActiveMenuNoteId(null);
    sounds.playClick();
    try {
      const res = await api.createNote({
        title: `${note.title || 'Untitled'} (Copy)`,
        content: note.content || '<p></p>',
        icon: note.icon || '📝',
        cover: note.cover || '',
        folder: note.folder || '',
        category: note.category || 'General',
      });
      setNotes((prev) => [res.data, ...prev]);
      sounds.playSuccess();
      toast(`Duplicated "${note.title || 'Untitled'}"! 📄`, 'success');
    } catch (err) {
      toast('Failed to duplicate note', 'error');
    }
  };

  // Rename Note Submit
  const handleConfirmRenameNote = async (e) => {
    if (e) e.preventDefault();
    if (!noteToRename || !renameTitle.trim()) return;
    try {
      await api.updateNote(noteToRename._id, { title: renameTitle.trim() });
      setNotes((prev) =>
        prev.map((n) => (n._id === noteToRename._id ? { ...n, title: renameTitle.trim() } : n))
      );
      sounds.playSuccess();
      toast('Note title updated! ✏️', 'success');
      setNoteToRename(null);
    } catch (err) {
      toast('Failed to rename note', 'error');
    }
  };

  // Move Note Submit
  const handleConfirmMoveNote = async (e) => {
    if (e) e.preventDefault();
    if (!noteToMove) return;
    try {
      await api.updateNote(noteToMove._id, { folder: targetMoveFolder });
      setNotes((prev) =>
        prev.map((n) => (n._id === noteToMove._id ? { ...n, folder: targetMoveFolder } : n))
      );
      sounds.playSuccess();
      toast(targetMoveFolder ? `Moved to "${targetMoveFolder}" 📁` : 'Moved to Direct / Unfiled', 'success');
      setNoteToMove(null);
    } catch (err) {
      toast('Failed to move note', 'error');
    }
  };

  // Auto-save changes with debouncing
  const updateActiveNoteField = (field, value) => {
    if (!activeNote) return;

    setNotes((prev) =>
      prev.map((n) => (n._id === activeNote._id ? { ...n, [field]: value } : n))
    );

    setSaveStatus('Saving...');
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);

    saveTimeoutRef.current = setTimeout(async () => {
      try {
        await api.updateNote(activeNote._id, { [field]: value });
        setSaveStatus('Saved');
      } catch (e) {
        setSaveStatus('Error saving');
      }
    }, 600);
  };

  const handleEditorInput = () => {
    if (isUpdatingFromState.current || !editorRef.current) return;
    const html = editorRef.current.innerHTML;
    updateActiveNoteField('content', html);
    checkSlashTrigger();
  };

  // Selection preservation & Floating Bubble detection
  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current && editorRef.current.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
  };

  const restoreSelection = () => {
    if (!savedRangeRef.current) return;
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(savedRangeRef.current);
  };

  const handleSelectionChange = () => {
    saveSelection();
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !editorRef.current) {
      setSelectionBubble((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }

    if (editorRef.current.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (rect.width > 0) {
        setSelectionBubble({
          visible: true,
          x: rect.left + rect.width / 2,
          y: Math.max(12, rect.top - 10),
        });
        return;
      }
    }
    setSelectionBubble((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  };

  // WYSIWYG COMMAND EXECUTIONS (Maintains selection and applies styles instantly)
  const executeCmd = (command, value = null) => {
    sounds.playClick();
    if (editorRef.current) {
      editorRef.current.focus();
    }
    const sel = window.getSelection();
    if (savedRangeRef.current && (!sel.rangeCount || sel.isCollapsed)) {
      restoreSelection();
    }
    document.execCommand(command, false, value);
    saveSelection();
    if (editorRef.current) {
      updateActiveNoteField('content', editorRef.current.innerHTML);
    }
    handleSelectionChange();
  };

  const insertChecklistItem = () => {
    sounds.playClick();
    if (editorRef.current) {
      editorRef.current.focus();
    }
    const checkHtml = `<div class="checklist-item"><input type="checkbox" /> <span>To-do item...</span></div><p></p>`;
    document.execCommand('insertHTML', false, checkHtml);
    if (editorRef.current) {
      updateActiveNoteField('content', editorRef.current.innerHTML);
    }
  };

  const insertCallout = () => {
    sounds.playClick();
    if (editorRef.current) {
      editorRef.current.focus();
    }
    const calloutHtml = `<div class="callout-box"><span>💡</span><div>Important takeaway or key idea...</div></div><p></p>`;
    document.execCommand('insertHTML', false, calloutHtml);
    if (editorRef.current) {
      updateActiveNoteField('content', editorRef.current.innerHTML);
    }
  };

  const insertTable = () => {
    sounds.playClick();
    if (editorRef.current) {
      editorRef.current.focus();
    }
    const tableHtml = `
      <table class="w-full my-3 border-collapse">
        <thead>
          <tr class="bg-slate-100 dark:bg-zinc-800">
            <th class="border border-slate-300 dark:border-zinc-700 p-2 text-left font-bold text-xs">Deliverable</th>
            <th class="border border-slate-300 dark:border-zinc-700 p-2 text-left font-bold text-xs">Owner</th>
            <th class="border border-slate-300 dark:border-zinc-700 p-2 text-left font-bold text-xs">Status</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="border border-slate-300 dark:border-zinc-700 p-2 text-xs">Architecture Review</td>
            <td class="border border-slate-300 dark:border-zinc-700 p-2 text-xs">Lead</td>
            <td class="border border-slate-300 dark:border-zinc-700 p-2 text-xs">Completed</td>
          </tr>
          <tr>
            <td class="border border-slate-300 dark:border-zinc-700 p-2 text-xs">Production Rollout</td>
            <td class="border border-slate-300 dark:border-zinc-700 p-2 text-xs">Team</td>
            <td class="border border-slate-300 dark:border-zinc-700 p-2 text-xs">In Progress</td>
          </tr>
        </tbody>
      </table>
      <p></p>
    `;
    document.execCommand('insertHTML', false, tableHtml);
    if (editorRef.current) {
      updateActiveNoteField('content', editorRef.current.innerHTML);
    }
  };

  const insertLink = () => {
    const url = prompt('Enter link URL (e.g. https://google.com):');
    if (url) {
      executeCmd('createLink', url);
    }
  };

  const insertCodeBlock = () => {
    sounds.playClick();
    if (editorRef.current) {
      editorRef.current.focus();
    }
    const codeHtml = `<pre class="code-box"><code>// Enter clean code snippet here\nconst result = "Seyal Peak Productivity";</code></pre><p></p>`;
    document.execCommand('insertHTML', false, codeHtml);
    if (editorRef.current) {
      updateActiveNoteField('content', editorRef.current.innerHTML);
    }
  };

  // Close export menu on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) {
        setShowExportMenu(false);
      }
    };
    if (showExportMenu) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [showExportMenu]);

  // Export note as Markdown, HTML, or Print/PDF
  const handleExport = (type) => {
    sounds.playClick();
    setShowExportMenu(false);
    if (!activeNote) return;
    const title = activeNote.title || 'Untitled Note';
    const html = editorRef.current ? editorRef.current.innerHTML : activeNote.content || '';

    if (type === 'markdown') {
      downloadMarkdown(title, html);
      toast('Note exported as Markdown (.md)! 📄', 'success');
    } else if (type === 'html') {
      downloadHtml(title, html, activeNote.cover);
      toast('Note exported as HTML webpage! 🌐', 'success');
    } else if (type === 'pdf') {
      printDocument(title, html);
      toast('Opening Print / Save as PDF dialog... 🖨️', 'info');
    } else if (type === 'copy-link') {
      if (!activeNote.isPublic) {
        handleToggleShare().then(() => {
          if (activeNote.shareId) {
            navigator.clipboard.writeText(`${window.location.origin}/share/note/${activeNote.shareId}`);
            toast('Public link activated & copied to clipboard! 📋', 'success');
          }
        });
      } else {
        navigator.clipboard.writeText(publicUrl);
        toast('Public web link copied to clipboard! 📋', 'success');
      }
    }
  };

  // Connected App Bridge: Create Kanban Task directly from Note
  const handleCreateTaskFromNote = async () => {
    if (!activeNote) return;
    sounds.playClick();
    try {
      if (isTeamWorkspace && selectedTeamId) {
        const res = await api.createTeamTask(selectedTeamId, {
          title: activeNote.title || 'Untitled Spec Task',
          description: `Living Spec created from Team Note: "${activeNote.title}"`,
          priority: 'high',
          status: 'todo',
          linkedNotes: [{ noteId: activeNote._id, title: activeNote.title || 'Document Spec' }],
          labels: [{ name: 'Spec', color: 'indigo' }],
        });

        if (res.data?._id) {
          sounds.playSuccess();
          confetti({ particleCount: 35, spread: 60, origin: { y: 0.7 } });
          toast(`Task created on Team Kanban: "${activeNote.title}"! 🚀`, 'success');
          window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
        }
      } else {
        const res = await api.createTodo({
          title: activeNote.title || 'Untitled Note Task',
          category: activeNote.category || 'General',
          priority: 'high',
          linkedNoteId: activeNote._id,
          notes: `Created from Note: "${activeNote.title}"`,
        });

        if (res.data?._id) {
          sounds.playSuccess();
          confetti({ particleCount: 35, spread: 60, origin: { y: 0.7 } });
          toast(`Task created in Kanban: "${activeNote.title}"! 🚀`, 'success');
          window.dispatchEvent(new CustomEvent('seyal_todos_updated'));
          window.dispatchEvent(new CustomEvent('seyal_dashboard_updated'));
        }
      }
    } catch (err) {
      toast('Failed to create task from note', 'error');
    }
  };

  // Connected App Bridge: Convert Highlighted Selection to Live Task & Embed
  const handleConvertSelectionToTask = async () => {
    sounds.playClick();
    const sel = window.getSelection();
    const selectedText = sel ? sel.toString().trim() : '';
    if (!selectedText) {
      toast('Please highlight some text first to convert to task', 'warning');
      return;
    }

    try {
      let createdTask = null;
      let isTeam = false;

      if (isTeamWorkspace && selectedTeamId) {
        isTeam = true;
        const res = await api.createTeamTask(selectedTeamId, {
          title: selectedText,
          description: `Extracted from note: "${activeNote?.title || 'Document'}"`,
          priority: 'high',
          status: 'todo',
          linkedNotes: activeNote ? [{ noteId: activeNote._id, title: activeNote.title || 'Document' }] : [],
          labels: [{ name: 'ActionItem', color: 'indigo' }],
        });
        createdTask = res.data;
      } else {
        const res = await api.createTodo({
          title: selectedText,
          category: activeNote?.category || 'General',
          priority: 'high',
          linkedNoteId: activeNote?._id,
          notes: `Extracted from note: "${activeNote?.title || 'Document'}"`,
        });
        createdTask = res.data;
      }

      if (createdTask && createdTask._id) {
        sounds.playSuccess();
        confetti({ particleCount: 30, spread: 50, origin: { y: 0.6 } });
        toast(`Task created: "${selectedText}"! 🚀`, 'success');

        const taskId = createdTask._id;
        const taskTitle = (createdTask.title || selectedText).replace(/"/g, '&quot;');
        const taskEmbedHtml = `<div class="interactive-task-embed my-3 p-3 rounded-2xl border border-indigo-200/90 dark:border-indigo-900/70 bg-gradient-to-r from-indigo-50/60 via-white to-purple-50/40 dark:from-indigo-950/40 dark:via-zinc-900/70 dark:to-purple-950/30 shadow-xs flex items-center justify-between gap-3 group select-none" data-task-embed="true" data-task-id="${taskId}" data-task-completed="false" contenteditable="false"><div class="flex items-center gap-3 min-w-0"><button type="button" data-action="toggle-task-embed" data-task-id="${taskId}" class="task-checkbox-btn w-5 h-5 rounded-lg border-2 border-slate-300 dark:border-zinc-600 hover:border-purple-500 flex items-center justify-center transition bg-white dark:bg-zinc-800 text-transparent font-black text-xs hover:scale-105 active:scale-95" title="Toggle task completion">✓</button><div class="min-w-0"><div class="flex items-center gap-2"><span class="task-title-text text-xs font-bold text-slate-800 dark:text-zinc-200 truncate">${taskTitle}</span><span class="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">High</span></div><div class="flex items-center gap-2 text-[10px] text-slate-400 dark:text-zinc-500 mt-0.5"><span>${isTeam ? '👥 Team Task' : '👤 Personal Task'}</span><span>• Live Connected Embed</span></div></div></div><div class="flex items-center gap-1.5 shrink-0"><button type="button" data-action="open-task-modal" data-task-id="${taskId}" class="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-white/90 dark:bg-zinc-800/90 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:text-purple-600 hover:border-purple-300 transition shadow-2xs">Open ↗</button></div></div>&nbsp;`;

        if (savedRangeRef.current) {
          restoreSelection();
        }
        document.execCommand('insertHTML', false, taskEmbedHtml);
        setSelectionBubble((prev) => ({ ...prev, visible: false }));

        if (editorRef.current) {
          updateActiveNoteField('content', editorRef.current.innerHTML);
        }

        window.dispatchEvent(new CustomEvent('seyal_todos_updated'));
        window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
        window.dispatchEvent(new CustomEvent('seyal_dashboard_updated'));
      }
    } catch (err) {
      console.error(err);
      toast('Failed to create task from selection', 'error');
    }
  };

  // Slash Command Selection Handler
  const handleSelectSlashCommand = (item) => {
    sounds.playClick();
    setSlashMenu({ visible: false, position: null, query: '', selectedIndex: 0 });

    if (editorRef.current) {
      editorRef.current.focus();
    }

    // Erase the typed '/' and query from contentEditable
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      const node = range.startContainer;
      if (node && node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent;
        const offset = range.startOffset;
        const slashIdx = text.lastIndexOf('/', offset - 1);
        if (slashIdx !== -1) {
          range.setStart(node, slashIdx);
          range.setEnd(node, offset);
          range.deleteContents();
        }
      }
    }

    // Execute corresponding Notion-style block insertion
    switch (item.action) {
      case 'p':
        document.execCommand('formatBlock', false, 'p');
        break;
      case 'h1':
        document.execCommand('formatBlock', false, 'h1');
        break;
      case 'h2':
        document.execCommand('formatBlock', false, 'h2');
        break;
      case 'h3':
        document.execCommand('formatBlock', false, 'h3');
        break;
      case 'todo':
        insertChecklistItem();
        break;
      case 'kanban_task':
        handleCreateTaskFromNote();
        break;
      case 'ul':
        document.execCommand('insertUnorderedList');
        break;
      case 'ol':
        document.execCommand('insertOrderedList');
        break;
      case 'callout':
        insertCallout();
        break;
      case 'code':
        insertCodeBlock();
        break;
      case 'quote':
        document.execCommand('formatBlock', false, 'blockquote');
        break;
      case 'divider':
        document.execCommand('insertHorizontalRule');
        break;
      case 'table':
        insertTable();
        break;
      case 'voice':
        startNoteAudioRecording();
        break;
      case 'audio':
        noteAudioInputRef.current?.click();
        break;
      case 'image':
        noteImageInputRef.current?.click();
        break;
      case 'attachment':
        noteAttachmentInputRef.current?.click();
        break;
      case 'linkNote':
        {
          const coords = getCursorCoordinates() || { x: 300, y: 220 };
          setLinkPicker({
            visible: true,
            type: 'note',
            position: coords,
            query: '',
            selectedIndex: 0,
          });
        }
        break;
      case 'mentionTask':
        {
          const coords = getCursorCoordinates() || { x: 300, y: 220 };
          setLinkPicker({
            visible: true,
            type: 'task',
            position: coords,
            query: '',
            selectedIndex: 0,
          });
        }
        break;
      case 'task_embed':
        {
          const coords = getCursorCoordinates() || { x: 300, y: 220 };
          setLinkPicker({
            visible: true,
            type: 'task_embed',
            position: coords,
            query: '',
            selectedIndex: 0,
          });
        }
        break;
      default:
        break;
    }

    if (editorRef.current) {
      updateActiveNoteField('content', editorRef.current.innerHTML);
    }
  };

  // Inline Voice Note Recording Handlers
  const startNoteAudioRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        stream.getTracks().forEach((track) => track.stop());
        setIsRecordingNoteAudio(false);
        if (noteRecordingTimerRef.current) clearInterval(noteRecordingTimerRef.current);
        setNoteRecordingDuration(0);

        toast('Uploading voice note... 🎙️', 'info');
        try {
          const res = await api.uploadAudio(blob);
          const url = res.data?.url || res.data?.audioUrl || res.url;
          if (url) {
            insertAudioPlayer(url, 'Voice Memo');
            toast('Voice note embedded in document! 🎙️', 'success');
          } else {
            const localUrl = URL.createObjectURL(blob);
            insertAudioPlayer(localUrl, 'Voice Memo');
            toast('Voice note attached locally 🎙️', 'info');
          }
        } catch (err) {
          const localUrl = URL.createObjectURL(blob);
          insertAudioPlayer(localUrl, 'Voice Memo');
          toast('Voice memo attached locally 🎙️', 'info');
        }
      };
      recorder.start();
      noteMediaRecorderRef.current = recorder;
      setIsRecordingNoteAudio(true);
      setNoteRecordingDuration(0);
      noteRecordingTimerRef.current = setInterval(() => {
        setNoteRecordingDuration((prev) => prev + 1);
      }, 1000);
      toast('Recording voice note... Click Stop when done 🔴', 'info');
    } catch (err) {
      console.error('Microphone access denied:', err);
      toast('Microphone access denied or unavailable', 'error');
    }
  };

  const stopNoteAudioRecording = () => {
    if (noteMediaRecorderRef.current && noteMediaRecorderRef.current.state !== 'inactive') {
      noteMediaRecorderRef.current.stop();
    }
  };

  const cancelNoteAudioRecording = () => {
    if (noteMediaRecorderRef.current && noteMediaRecorderRef.current.state !== 'inactive') {
      noteMediaRecorderRef.current.onstop = () => {
        if (noteMediaRecorderRef.current.stream) {
          noteMediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
        }
      };
      noteMediaRecorderRef.current.stop();
    }
    setIsRecordingNoteAudio(false);
    if (noteRecordingTimerRef.current) clearInterval(noteRecordingTimerRef.current);
    setNoteRecordingDuration(0);
    toast('Voice note recording cancelled', 'info');
  };

  const insertAudioPlayer = (audioUrl, title = 'Audio Recording') => {
    if (editorRef.current) {
      editorRef.current.focus();
    }
    const cleanTitle = title || 'Audio Recording';
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const audioBlock = `<div class="note-audio-card my-4 p-4 rounded-2xl bg-gradient-to-r from-violet-500/10 via-indigo-500/10 to-purple-500/10 dark:from-violet-950/40 dark:to-indigo-950/40 border border-violet-200 dark:border-violet-800/60 shadow-xs flex flex-col gap-2.5 max-w-lg" contenteditable="false"><div class="flex items-center justify-between text-xs font-bold text-violet-800 dark:text-violet-300"><span class="flex items-center gap-2"><span class="w-2.5 h-2.5 rounded-full bg-violet-600 animate-pulse"></span>🎙️ ${cleanTitle}</span><span class="text-[11px] font-mono text-slate-400 dark:text-zinc-500">${nowStr}</span></div><audio controls class="w-full h-9 rounded-xl outline-none" src="${audioUrl}"></audio></div><p></p>`;
    document.execCommand('insertHTML', false, audioBlock);
    if (editorRef.current) {
      updateActiveNoteField('content', editorRef.current.innerHTML);
    }
  };

  const placeCaretIn = (el) => {
    if (!el) return;
    try {
      const range = document.createRange();
      const sel = window.getSelection();
      range.selectNodeContents(el);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
      el.focus();
    } catch (e) {
      // ignore
    }
  };

  // Helper to discover all embedded images and attachments in active note editor
  const scanAttachmentsInNote = () => {
    if (!editorRef.current) return [];
    const items = [];
    const elements = editorRef.current.querySelectorAll('.note-image-card, img, .note-file-attachment');
    const seenUrls = new Set();

    elements.forEach((el, idx) => {
      if (el.classList.contains('note-file-attachment')) {
        const url = el.getAttribute('data-file-url');
        const name = el.getAttribute('data-file-name') || 'Attachment';
        const fileType = el.getAttribute('data-file-type') || '';
        if (url && !seenUrls.has(url)) {
          seenUrls.add(url);
          items.push({
            id: el.id || `file-${idx}`,
            type: 'file',
            url,
            title: name,
            fileType,
          });
        }
      } else {
        const img = el.tagName === 'IMG' ? el : el.querySelector('img');
        if (img && img.src && !seenUrls.has(img.src)) {
          seenUrls.add(img.src);
          const figure = el.closest('figure');
          const figcaption = figure ? figure.querySelector('figcaption') : null;
          items.push({
            id: (figure && figure.id) || `img-${idx}`,
            type: 'image',
            url: img.src,
            title: figcaption ? figcaption.innerText : (img.alt || 'Note Image'),
            fileType: 'image',
          });
        }
      }
    });
    return items;
  };

  const openFullViewForMedia = (targetUrl, targetTitle = '', targetType = 'image', fileType = '') => {
    sounds.playClick();
    const allAttachments = scanAttachmentsInNote();
    let index = allAttachments.findIndex((item) => item.url === targetUrl);
    if (index === -1) {
      allAttachments.push({
        id: `att-${Date.now()}`,
        type: targetType,
        url: targetUrl,
        title: targetTitle || (targetType === 'image' ? 'Note Image' : 'Attachment'),
        fileType,
      });
      index = allAttachments.length - 1;
    }
    setFullViewModal({
      isOpen: true,
      items: allAttachments,
      currentIndex: index,
      zoom: 1,
      rotation: 0,
      pan: { x: 0, y: 0 },
    });
  };

  const closeFullView = () => {
    setFullViewModal((prev) => ({ ...prev, isOpen: false, zoom: 1, rotation: 0, pan: { x: 0, y: 0 } }));
  };

  const nextFullViewItem = () => {
    setFullViewModal((prev) => {
      if (prev.items.length <= 1) return prev;
      const nextIdx = (prev.currentIndex + 1) % prev.items.length;
      return { ...prev, currentIndex: nextIdx, zoom: 1, rotation: 0, pan: { x: 0, y: 0 } };
    });
  };

  const prevFullViewItem = () => {
    setFullViewModal((prev) => {
      if (prev.items.length <= 1) return prev;
      const prevIdx = (prev.currentIndex - 1 + prev.items.length) % prev.items.length;
      return { ...prev, currentIndex: prevIdx, zoom: 1, rotation: 0, pan: { x: 0, y: 0 } };
    });
  };

  const handleFullViewZoomIn = () => {
    setFullViewModal((prev) => ({ ...prev, zoom: Math.min(4, Number((prev.zoom + 0.25).toFixed(2))) }));
  };

  const handleFullViewZoomOut = () => {
    setFullViewModal((prev) => ({
      ...prev,
      zoom: Math.max(0.5, Number((prev.zoom - 0.25).toFixed(2))),
      pan: prev.zoom <= 1.25 ? { x: 0, y: 0 } : prev.pan,
    }));
  };

  const handleFullViewResetZoom = () => {
    setFullViewModal((prev) => ({ ...prev, zoom: 1, rotation: 0, pan: { x: 0, y: 0 } }));
  };

  const handleFullViewRotate = () => {
    setFullViewModal((prev) => ({ ...prev, rotation: (prev.rotation + 90) % 360 }));
  };

  const handleFullViewWheel = (e) => {
    e.preventDefault();
    if (e.deltaY < 0) {
      handleFullViewZoomIn();
    } else {
      handleFullViewZoomOut();
    }
  };

  const handleFullViewMouseDown = (e) => {
    if (fullViewModal.zoom <= 1) return;
    setIsFullViewDragging(true);
    setFullViewDragStart({ x: e.clientX - fullViewModal.pan.x, y: e.clientY - fullViewModal.pan.y });
  };

  const handleFullViewMouseMove = (e) => {
    if (!isFullViewDragging) return;
    setFullViewModal((prev) => ({
      ...prev,
      pan: {
        x: e.clientX - fullViewDragStart.x,
        y: e.clientY - fullViewDragStart.y,
      },
    }));
  };

  const handleFullViewMouseUp = () => {
    setIsFullViewDragging(false);
  };

  // Lightbox keyboard shortcuts
  useEffect(() => {
    if (!fullViewModal.isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeFullView();
      } else if (e.key === 'ArrowRight') {
        nextFullViewItem();
      } else if (e.key === 'ArrowLeft') {
        prevFullViewItem();
      } else if (e.key === '+' || e.key === '=') {
        handleFullViewZoomIn();
      } else if (e.key === '-') {
        handleFullViewZoomOut();
      } else if (e.key === '0') {
        handleFullViewResetZoom();
      } else if (e.key.toLowerCase() === 'r') {
        handleFullViewRotate();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [fullViewModal.isOpen, fullViewModal.items.length]);

  const formatFileSize = (bytes) => {
    if (!bytes || isNaN(bytes)) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getFileIconBadge = (mimetype = '', filename = '') => {
    const ext = (filename || '').split('.').pop().toLowerCase();
    if (mimetype.includes('pdf') || ext === 'pdf') return '📄 PDF';
    if (mimetype.includes('word') || ext === 'doc' || ext === 'docx') return '📝 DOC';
    if (mimetype.includes('sheet') || mimetype.includes('excel') || ext === 'xls' || ext === 'xlsx' || ext === 'csv') return '📊 XLS';
    if (mimetype.includes('presentation') || ext === 'ppt' || ext === 'pptx') return '📽️ PPT';
    if (mimetype.includes('zip') || mimetype.includes('rar') || ext === 'zip' || ext === 'tar' || ext === 'gz') return '🗜️ ZIP';
    if (mimetype.includes('text') || ext === 'txt' || ext === 'md') return '📃 TXT';
    if (mimetype.includes('json') || mimetype.includes('javascript') || ext === 'json' || ext === 'js' || ext === 'ts') return '💻 CODE';
    return '📎 FILE';
  };

  const insertFileAttachmentBlock = (fileUrl, fileName, fileSize = 0, fileType = '') => {
    if (editorRef.current) {
      editorRef.current.focus();
    }
    const fileId = `note-file-${Date.now()}`;
    const nextPId = `next-p-${Date.now()}`;
    const badge = getFileIconBadge(fileType, fileName);
    const sizeStr = formatFileSize(fileSize);

    const fileBlock = `
      <figure id="${fileId}" class="note-file-attachment my-3 p-3.5 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 shadow-2xs hover:border-purple-300 dark:hover:border-purple-800 hover:shadow-sm transition-all flex items-center justify-between gap-3 select-none group max-w-xl mx-auto" data-file-url="${fileUrl}" data-file-name="${fileName}" data-file-type="${fileType}" contenteditable="false">
        <div class="flex items-center gap-3 min-w-0 flex-1 cursor-pointer" data-action="preview-attachment">
          <div class="w-11 h-11 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold text-xs shrink-0 border border-purple-200/60 dark:border-purple-800/40">
            ${badge}
          </div>
          <div class="min-w-0 flex-1">
            <h5 class="text-xs sm:text-sm font-bold text-slate-900 dark:text-zinc-100 truncate group-hover:text-purple-600 dark:group-hover:text-purple-400 transition">
              ${fileName}
            </h5>
            <p class="text-[11px] text-slate-400 dark:text-zinc-500 flex items-center gap-2 mt-0.5">
              ${sizeStr ? `<span>${sizeStr}</span><span>•</span>` : ''}
              <span class="text-purple-600 dark:text-purple-400 font-semibold hover:underline">Click for Full View ↗</span>
            </p>
          </div>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" data-action="preview-attachment" title="Full View / Preview" class="p-2 rounded-xl text-slate-500 hover:text-purple-600 dark:text-zinc-400 dark:hover:text-purple-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition">
            🔍
          </button>
          <a href="${fileUrl}" download="${fileName}" target="_blank" rel="noreferrer" title="Download File" class="p-2 rounded-xl text-slate-500 hover:text-emerald-600 dark:text-zinc-400 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition">
            ⬇️
          </a>
          <button type="button" data-action="delete-attachment" title="Remove Attachment" class="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition">
            🗑️
          </button>
        </div>
      </figure>
      <p id="${nextPId}"><br></p>
    `;
    document.execCommand('insertHTML', false, fileBlock);

    setTimeout(() => {
      const nextP = document.getElementById(nextPId);
      if (nextP) {
        placeCaretIn(nextP);
      } else if (editorRef.current) {
        editorRef.current.focus();
      }
      if (editorRef.current) {
        updateActiveNoteField('content', editorRef.current.innerHTML);
      }
    }, 60);
  };

  const insertImageBlock = (imageUrl, caption = '') => {
    if (editorRef.current) {
      editorRef.current.focus();
    }
    const imgId = `note-img-${Date.now()}`;
    const nextPId = `next-p-${Date.now()}`;
    const imgBlock = `
      <figure id="${imgId}" class="note-image-card my-4 relative group rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/60 shadow-xs transition-all mx-auto max-w-md block select-none" data-align="center" data-size="medium" contenteditable="false">
        <div class="note-image-toolbar absolute top-2 right-2 z-20 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity bg-slate-900/95 backdrop-blur-md text-white rounded-xl shadow-xl p-1 flex items-center gap-1 border border-white/10" contenteditable="false">
          <button type="button" data-action="preview-image" title="Full View (Zoom, Rotate & Inspect)" class="p-1 hover:bg-white/20 rounded-lg text-xs transition">🔍</button>
          <div class="w-px h-3 bg-white/20 my-auto"></div>
          <button type="button" data-action="align-left" title="Align Left" class="p-1 hover:bg-white/20 rounded-lg text-xs transition">⬅️</button>
          <button type="button" data-action="align-center" title="Align Center" class="p-1 hover:bg-white/20 rounded-lg text-xs transition">⏹️</button>
          <button type="button" data-action="align-right" title="Align Right" class="p-1 hover:bg-white/20 rounded-lg text-xs transition">➡️</button>
          <div class="w-px h-3 bg-white/20 my-auto"></div>
          <button type="button" data-action="size-small" title="Small (25%)" class="px-1.5 py-0.5 hover:bg-white/20 rounded-md text-[10px] font-bold transition">S</button>
          <button type="button" data-action="size-medium" title="Medium (50%)" class="px-1.5 py-0.5 hover:bg-white/20 rounded-md text-[10px] font-bold transition">M</button>
          <button type="button" data-action="size-full" title="Full Width (100%)" class="px-1.5 py-0.5 hover:bg-white/20 rounded-md text-[10px] font-bold transition">L</button>
          <div class="w-px h-3 bg-white/20 my-auto"></div>
          <button type="button" data-action="crop-image" title="Crop & Adjust" class="p-1 hover:bg-white/20 rounded-lg text-xs transition">✂️</button>
          <button type="button" data-action="delete-image" title="Delete Image" class="p-1 hover:bg-rose-600 rounded-lg text-xs text-rose-300 hover:text-white transition">🗑️</button>
        </div>
        <div class="relative overflow-hidden rounded-xl cursor-zoom-in group/img" data-action="preview-image">
          <img src="${imageUrl}" alt="${caption || 'Embedded note visual'}" class="note-image-el w-full h-auto object-cover rounded-xl transition duration-200 group-hover/img:scale-[1.01]" loading="lazy" />
          <div class="absolute inset-0 bg-black/0 group-hover/img:bg-black/15 transition-colors flex items-center justify-center pointer-events-none">
            <span class="opacity-0 group-hover/img:opacity-100 transition-opacity bg-black/75 backdrop-blur-md text-white text-[11px] font-bold px-2.5 py-1 rounded-full shadow-lg flex items-center gap-1.5">
              🔍 Click for Full View
            </span>
          </div>
        </div>
        ${caption ? `<figcaption class="p-2 text-center text-xs text-slate-500 dark:text-zinc-400 font-medium italic border-t border-slate-100 dark:border-zinc-800">${caption}</figcaption>` : ''}
      </figure>
      <p id="${nextPId}"><br></p>
    `;
    document.execCommand('insertHTML', false, imgBlock);

    // Place caret in the newly created next line paragraph so user can type immediately
    setTimeout(() => {
      const nextP = document.getElementById(nextPId);
      if (nextP) {
        placeCaretIn(nextP);
      } else if (editorRef.current) {
        editorRef.current.focus();
      }
      if (editorRef.current) {
        updateActiveNoteField('content', editorRef.current.innerHTML);
      }
    }, 60);
  };

  const handleNoteAttachmentFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const isImg = file.type.startsWith('image/');
    toast(isImg ? 'Uploading image... 🖼️' : 'Uploading attachment... 📎', 'info');
    try {
      const res = await api.uploadMedia(file);
      const url = res.data?.url || res.url;
      if (url) {
        if (isImg) {
          insertImageBlock(url, file.name);
          toast('Image embedded in document! 🖼️', 'success');
        } else {
          insertFileAttachmentBlock(url, file.name, file.size, file.type);
          toast('File attached to document! 📎', 'success');
        }
      } else {
        const localUrl = URL.createObjectURL(file);
        if (isImg) {
          insertImageBlock(localUrl, file.name);
        } else {
          insertFileAttachmentBlock(localUrl, file.name, file.size, file.type);
        }
        toast('Attachment added locally! 📎', 'info');
      }
    } catch (err) {
      const localUrl = URL.createObjectURL(file);
      if (isImg) {
        insertImageBlock(localUrl, file.name);
      } else {
        insertFileAttachmentBlock(localUrl, file.name, file.size, file.type);
      }
      toast('Attachment added locally! 📎', 'info');
    }
  };

  const handleNoteImageFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    toast('Uploading image... 🖼️', 'info');
    try {
      const res = await api.uploadMedia(file);
      const url = res.data?.url || res.url;
      if (url) {
        insertImageBlock(url, file.name);
        toast('Image embedded in document! 🖼️', 'success');
      } else {
        const reader = new FileReader();
        reader.onload = () => {
          insertImageBlock(reader.result, file.name);
          toast('Image embedded locally 🖼️', 'info');
        };
        reader.readAsDataURL(file);
      }
    } catch (err) {
      const reader = new FileReader();
      reader.onload = () => {
        insertImageBlock(reader.result, file.name);
        toast('Image embedded locally 🖼️', 'info');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleNoteAudioFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    toast('Uploading audio file... 🎵', 'info');
    try {
      const res = await api.uploadAudio(file);
      const url = res.data?.url || res.data?.audioUrl || res.url;
      if (url) {
        insertAudioPlayer(url, file.name);
        toast('Audio attached to document! 🎵', 'success');
      } else {
        const localUrl = URL.createObjectURL(file);
        insertAudioPlayer(localUrl, file.name);
        toast('Audio attached locally 🎵', 'info');
      }
    } catch (err) {
      const localUrl = URL.createObjectURL(file);
      insertAudioPlayer(localUrl, file.name);
      toast('Audio attached locally 🎵', 'info');
    }
  };

  const handleEditorPaste = (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.indexOf('image') !== -1) {
        e.preventDefault();
        const file = item.getAsFile();
        if (file) {
          toast('Pasting clipboard image... 🖼️', 'info');
          api.uploadMedia(file)
            .then((res) => {
              const url = res.data?.url || res.url;
              if (url) {
                insertImageBlock(url, 'Pasted Image');
                toast('Pasted image uploaded! 🖼️', 'success');
              } else {
                const reader = new FileReader();
                reader.onload = () => insertImageBlock(reader.result, 'Pasted Image');
                reader.readAsDataURL(file);
              }
            })
            .catch(() => {
              const reader = new FileReader();
              reader.onload = () => insertImageBlock(reader.result, 'Pasted Image');
              reader.readAsDataURL(file);
            });
        }
        return;
      }
    }
  };

  const handleSelectNoteLink = (targetNote) => {
    sounds.playClick();
    setLinkPicker({ visible: false, type: 'note', position: null, query: '', selectedIndex: 0 });
    if (editorRef.current) {
      editorRef.current.focus();
    }
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      const node = range.startContainer;
      if (node && node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent;
        const offset = range.startOffset;
        const bracketIdx = text.lastIndexOf('[[', offset - 1);
        if (bracketIdx !== -1) {
          range.setStart(node, bracketIdx);
          range.setEnd(node, offset);
          range.deleteContents();
        }
      }
    }
    const pill = `<a href="#note-${targetNote._id}" data-note-id="${targetNote._id}" class="note-link-pill inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 font-semibold border border-indigo-200 dark:border-indigo-800/70 text-xs no-underline hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition align-baseline mx-0.5 cursor-pointer shadow-2xs" contenteditable="false">📄 ${targetNote.title || 'Untitled Note'}</a>&nbsp;`;
    document.execCommand('insertHTML', false, pill);
    if (editorRef.current) {
      updateActiveNoteField('content', editorRef.current.innerHTML);
    }
    toast(`Linked to note "${targetNote.title || 'Untitled'}"! 🔗`, 'success');
  };

  const handleSelectTaskMention = (targetTask) => {
    sounds.playClick();
    const isEmbedMode = linkPicker.type === 'task_embed';
    setLinkPicker({ visible: false, type: 'task', position: null, query: '', selectedIndex: 0 });
    if (editorRef.current) {
      editorRef.current.focus();
    }
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      const node = range.startContainer;
      if (node && node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent;
        const offset = range.startOffset;
        const atIdx = text.lastIndexOf('@', offset - 1);
        if (atIdx !== -1) {
          range.setStart(node, atIdx);
          range.setEnd(node, offset);
          range.deleteContents();
        }
      }
    }

    if (isEmbedMode) {
      const isCompleted = Boolean(targetTask.completed || targetTask.status === 'done');
      const isTeam = Boolean(targetTask.team);
      const safeTitle = (targetTask.title || 'Task').replace(/"/g, '&quot;');
      const priorityText = (targetTask.priority || 'medium').toUpperCase();
      const embedHtml = `<div class="interactive-task-embed my-3 p-3 rounded-2xl border border-indigo-200/90 dark:border-indigo-900/70 bg-gradient-to-r from-indigo-50/60 via-white to-purple-50/40 dark:from-indigo-950/40 dark:via-zinc-900/70 dark:to-purple-950/30 shadow-xs flex items-center justify-between gap-3 group select-none" data-task-embed="true" data-task-id="${targetTask._id}" data-task-completed="${isCompleted}" contenteditable="false"><div class="flex items-center gap-3 min-w-0"><button type="button" data-action="toggle-task-embed" data-task-id="${targetTask._id}" class="task-checkbox-btn w-5 h-5 rounded-lg border-2 ${isCompleted ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 dark:border-zinc-600 hover:border-purple-500 bg-white dark:bg-zinc-800 text-transparent'} flex items-center justify-center transition font-black text-xs hover:scale-105 active:scale-95" title="Toggle task completion">✓</button><div class="min-w-0"><div class="flex items-center gap-2"><span class="task-title-text text-xs font-bold ${isCompleted ? 'line-through text-slate-400 dark:text-zinc-500' : 'text-slate-800 dark:text-zinc-200'} truncate">${safeTitle}</span><span class="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">${priorityText}</span></div><div class="flex items-center gap-2 text-[10px] text-slate-400 dark:text-zinc-500 mt-0.5"><span>${isTeam ? '👥 Team Task' : '👤 Personal Task'}</span><span>• Live Connected Embed</span></div></div></div><div class="flex items-center gap-1.5 shrink-0"><button type="button" data-action="open-task-modal" data-task-id="${targetTask._id}" class="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-white/90 dark:bg-zinc-800/90 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:text-purple-600 hover:border-purple-300 transition shadow-2xs">Open ↗</button></div></div>&nbsp;`;
      document.execCommand('insertHTML', false, embedHtml);
      toast(`Embedded interactive task "${targetTask.title}"! ⚡`, 'success');
    } else {
      const pill = `<span data-task-id="${targetTask._id}" class="task-mention-pill inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-400 font-semibold border border-emerald-200 dark:border-emerald-800/70 text-xs no-underline align-baseline mx-0.5 shadow-2xs cursor-pointer hover:border-emerald-400" contenteditable="false">☑️ ${targetTask.title || 'Task'}</span>&nbsp;`;
      document.execCommand('insertHTML', false, pill);
      toast(`Mentioned task "${targetTask.title}"! ☑️`, 'success');
    }

    if (editorRef.current) {
      updateActiveNoteField('content', editorRef.current.innerHTML);
    }
  };

  const handleEditorClick = (e) => {
    // 1. Note Links
    const noteLink = e.target.closest('[data-note-id]');
    if (noteLink) {
      e.preventDefault();
      const noteId = noteLink.getAttribute('data-note-id');
      if (noteId && noteId !== selectedNoteId) {
        handleOpenNote(noteId);
      }
      return;
    }

    // 2. Interactive Task Embed: Toggle Completion
    const toggleTaskBtn = e.target.closest('[data-action="toggle-task-embed"]');
    if (toggleTaskBtn) {
      e.preventDefault();
      e.stopPropagation();
      const card = toggleTaskBtn.closest('[data-task-embed]');
      const taskId = toggleTaskBtn.getAttribute('data-task-id');
      if (card && taskId) {
        sounds.playClick();
        const currentlyDone = card.getAttribute('data-task-completed') === 'true';
        const nextDone = !currentlyDone;
        card.setAttribute('data-task-completed', String(nextDone));

        const titleElem = card.querySelector('.task-title-text');
        if (titleElem) {
          if (nextDone) {
            titleElem.classList.add('line-through', 'text-slate-400', 'dark:text-zinc-500');
            titleElem.classList.remove('text-slate-800', 'dark:text-zinc-200');
          } else {
            titleElem.classList.remove('line-through', 'text-slate-400', 'dark:text-zinc-500');
            titleElem.classList.add('text-slate-800', 'dark:text-zinc-200');
          }
        }

        if (nextDone) {
          toggleTaskBtn.classList.add('bg-emerald-500', 'border-emerald-500', 'text-white');
          toggleTaskBtn.classList.remove('border-slate-300', 'dark:border-zinc-600', 'text-transparent', 'bg-white', 'dark:bg-zinc-800');
          sounds.playSuccess();
          toast('Task marked complete! 🎉', 'success');
        } else {
          toggleTaskBtn.classList.remove('bg-emerald-500', 'border-emerald-500', 'text-white');
          toggleTaskBtn.classList.add('border-slate-300', 'dark:border-zinc-600', 'text-transparent', 'bg-white', 'dark:bg-zinc-800');
          toast('Task marked incomplete', 'info');
        }

        // Call backend API in background
        if (isTeamWorkspace && selectedTeamId) {
          api.updateTeamTask(selectedTeamId, taskId, { status: nextDone ? 'done' : 'todo' })
            .catch(() => {});
        } else {
          api.updateTodo(taskId, { completed: nextDone })
            .catch(() => {});
        }

        if (editorRef.current) {
          updateActiveNoteField('content', editorRef.current.innerHTML);
        }

        window.dispatchEvent(new CustomEvent('seyal_todos_updated'));
        window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
      }
      return;
    }

    // 3. Interactive Task Embed: Open Task Modal
    const openTaskBtn = e.target.closest('[data-action="open-task-modal"]');
    if (openTaskBtn) {
      e.preventDefault();
      e.stopPropagation();
      const taskId = openTaskBtn.getAttribute('data-task-id');
      if (taskId) {
        sounds.playClick();
        navigate(`/todos?id=${taskId}`);
      }
      return;
    }

    // 4. Task Mention Pill Click
    const taskMention = e.target.closest('[data-task-id]');
    if (taskMention && !taskMention.closest('[data-task-embed]')) {
      e.preventDefault();
      const taskId = taskMention.getAttribute('data-task-id');
      if (taskId) {
        navigate(`/todos?id=${taskId}`);
      }
      return;
    }

    // 2. Image & Attachment Toolbar Actions
    const actionBtn = e.target.closest('[data-action]');
    if (actionBtn) {
      e.preventDefault();
      e.stopPropagation();
      const action = actionBtn.getAttribute('data-action');
      const figure = actionBtn.closest('.note-image-card');
      const fileCard = actionBtn.closest('.note-file-attachment');

      if (action === 'preview-image' || action === 'fullscreen-image') {
        const img = figure ? figure.querySelector('img') : actionBtn.querySelector('img');
        const figcaption = figure ? figure.querySelector('figcaption') : null;
        if (img && img.src) {
          openFullViewForMedia(img.src, figcaption ? figcaption.innerText : (img.alt || 'Note Image'), 'image');
        }
        return;
      }

      if (action === 'preview-attachment') {
        if (fileCard) {
          const url = fileCard.getAttribute('data-file-url');
          const name = fileCard.getAttribute('data-file-name') || 'Attachment';
          const fileType = fileCard.getAttribute('data-file-type') || '';
          openFullViewForMedia(url, name, 'file', fileType);
        }
        return;
      }

      if (action === 'delete-attachment') {
        sounds.playClick();
        if (fileCard) {
          const nextElem = fileCard.nextElementSibling;
          fileCard.remove();
          if (!nextElem && editorRef.current) {
            const p = document.createElement('p');
            p.innerHTML = '<br>';
            editorRef.current.appendChild(p);
            placeCaretIn(p);
          }
          if (editorRef.current) {
            updateActiveNoteField('content', editorRef.current.innerHTML);
          }
          toast('Attachment removed from note', 'info');
        }
        return;
      }

      if (figure) {
        if (action === 'delete-image') {
          sounds.playClick();
          const nextElem = figure.nextElementSibling;
          figure.remove();
          if (!nextElem && editorRef.current) {
            const p = document.createElement('p');
            p.innerHTML = '<br>';
            editorRef.current.appendChild(p);
            placeCaretIn(p);
          }
          if (editorRef.current) {
            updateActiveNoteField('content', editorRef.current.innerHTML);
          }
          toast('Image deleted from note', 'info');
          return;
        }

        if (action === 'align-left') {
          sounds.playClick();
          figure.setAttribute('data-align', 'left');
          figure.classList.remove('mx-auto', 'ml-auto', 'mr-auto');
          figure.classList.add('mr-auto', 'ml-0');
          if (editorRef.current) updateActiveNoteField('content', editorRef.current.innerHTML);
          toast('Image aligned left ⬅️', 'info');
          return;
        }

        if (action === 'align-center') {
          sounds.playClick();
          figure.setAttribute('data-align', 'center');
          figure.classList.remove('mr-auto', 'ml-auto', 'ml-0', 'mr-0');
          figure.classList.add('mx-auto');
          if (editorRef.current) updateActiveNoteField('content', editorRef.current.innerHTML);
          toast('Image centered ⏹️', 'info');
          return;
        }

        if (action === 'align-right') {
          sounds.playClick();
          figure.setAttribute('data-align', 'right');
          figure.classList.remove('mx-auto', 'mr-auto', 'ml-0');
          figure.classList.add('ml-auto', 'mr-0');
          if (editorRef.current) updateActiveNoteField('content', editorRef.current.innerHTML);
          toast('Image aligned right ➡️', 'info');
          return;
        }

        if (action === 'size-small') {
          sounds.playClick();
          figure.setAttribute('data-size', 'small');
          figure.classList.remove('max-w-xs', 'max-w-md', 'max-w-xl', 'max-w-2xl', 'max-w-full');
          figure.classList.add('max-w-xs');
          if (editorRef.current) updateActiveNoteField('content', editorRef.current.innerHTML);
          toast('Image resized to small (25%)', 'info');
          return;
        }

        if (action === 'size-medium') {
          sounds.playClick();
          figure.setAttribute('data-size', 'medium');
          figure.classList.remove('max-w-xs', 'max-w-md', 'max-w-xl', 'max-w-2xl', 'max-w-full');
          figure.classList.add('max-w-md');
          if (editorRef.current) updateActiveNoteField('content', editorRef.current.innerHTML);
          toast('Image resized to medium (50%)', 'info');
          return;
        }

        if (action === 'size-full') {
          sounds.playClick();
          figure.setAttribute('data-size', 'full');
          figure.classList.remove('max-w-xs', 'max-w-md', 'max-w-xl', 'max-w-2xl');
          figure.classList.add('max-w-full');
          if (editorRef.current) updateActiveNoteField('content', editorRef.current.innerHTML);
          toast('Image resized to full width (100%)', 'info');
          return;
        }

        if (action === 'crop-image') {
          sounds.playClick();
          const img = figure.querySelector('img');
          if (img && img.src) {
            openImageCropperForNote(figure.id, img.src);
          }
          return;
        }
      }
    }

    // Direct click on any image inside the editor to open Full View
    const clickedImg = e.target.closest('img') || (e.target.tagName === 'IMG' ? e.target : null);
    if (clickedImg && !e.target.closest('.note-image-toolbar')) {
      e.preventDefault();
      e.stopPropagation();
      const figure = clickedImg.closest('figure');
      const figcaption = figure ? figure.querySelector('figcaption') : null;
      openFullViewForMedia(clickedImg.src, figcaption ? figcaption.innerText : (clickedImg.alt || 'Note Image'), 'image');
      return;
    }

    // Direct click on file attachment card to open Full View
    const clickedFileCard = e.target.closest('.note-file-attachment');
    if (clickedFileCard && !e.target.closest('[data-action="delete-attachment"]') && !e.target.closest('a')) {
      e.preventDefault();
      e.stopPropagation();
      const url = clickedFileCard.getAttribute('data-file-url');
      const name = clickedFileCard.getAttribute('data-file-name') || 'Attachment';
      const fileType = clickedFileCard.getAttribute('data-file-type') || '';
      openFullViewForMedia(url, name, 'file', fileType);
      return;
    }

    // 3. Prevent user from being trapped: if clicking canvas below image/audio, auto-insert editable paragraph
    if (editorRef.current && (e.target === editorRef.current || e.target.classList?.contains('notion-content'))) {
      const lastChild = editorRef.current.lastElementChild;
      if (!lastChild || lastChild.tagName === 'FIGURE' || lastChild.classList.contains('note-image-card') || lastChild.classList.contains('note-audio-card')) {
        const p = document.createElement('p');
        p.innerHTML = '<br>';
        editorRef.current.appendChild(p);
        placeCaretIn(p);
        updateActiveNoteField('content', editorRef.current.innerHTML);
      }
    }
  };

  // Accurate cursor coordinates detection for slash menu & link picker
  const getCursorCoordinates = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    try {
      const range = sel.getRangeAt(0).cloneRange();
      const rects = range.getClientRects();
      if (rects.length > 0 && rects[0].bottom > 0) {
        return { x: rects[0].left, y: rects[0].bottom + 8 };
      }
      const rect = range.getBoundingClientRect();
      if (rect && (rect.bottom > 0 || rect.top > 0)) {
        return { x: rect.left, y: rect.bottom + 8 };
      }
      let el = sel.anchorNode;
      if (el && el.nodeType === Node.TEXT_NODE) {
        el = el.parentElement;
      }
      if (el && el.getBoundingClientRect) {
        const elRect = el.getBoundingClientRect();
        return { x: elRect.left + 16, y: elRect.bottom + 6 };
      }
    } catch (e) {
      // Fallback
    }
    if (editorRef.current) {
      const edRect = editorRef.current.getBoundingClientRect();
      return { x: edRect.left + 24, y: edRect.top + 60 };
    }
    return { x: 100, y: 150 };
  };

  // Check and trigger slash menu or link/mention picker
  const checkSlashTrigger = () => {
    if (!canEditNote || !editorRef.current) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !editorRef.current.contains(sel.anchorNode)) {
      if (slashMenu.visible) setSlashMenu((prev) => ({ ...prev, visible: false }));
      if (linkPicker.visible) setLinkPicker((prev) => ({ ...prev, visible: false }));
      return;
    }

    const node = sel.anchorNode;
    if (node && node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent;
      const offset = sel.anchorOffset;

      // 1. Check for Note Link trigger: [[
      const lastBracket = text.lastIndexOf('[[', offset - 1);
      if (lastBracket !== -1 && lastBracket >= text.lastIndexOf(']]', offset - 1)) {
        const query = text.slice(lastBracket + 2, offset);
        if (query.length <= 30) {
          const coords = getCursorCoordinates();
          if (coords) {
            setLinkPicker((prev) => {
              if (prev.visible && prev.type === 'note' && prev.query === query) {
                return prev;
              }
              return {
                visible: true,
                type: 'note',
                position: coords,
                query,
                selectedIndex: 0,
              };
            });
            if (slashMenu.visible) setSlashMenu((prev) => ({ ...prev, visible: false }));
            return;
          }
        }
      }

      // 2. Check for Task Mention trigger: @
      const lastAt = text.lastIndexOf('@', offset - 1);
      if (lastAt !== -1 && (lastAt === 0 || /\s/.test(text[lastAt - 1]))) {
        const query = text.slice(lastAt + 1, offset);
        if (!query.includes(' ') && query.length <= 25) {
          const coords = getCursorCoordinates();
          if (coords) {
            setLinkPicker((prev) => {
              if (prev.visible && prev.type === 'task' && prev.query === query) {
                return prev;
              }
              return {
                visible: true,
                type: 'task',
                position: coords,
                query,
                selectedIndex: 0,
              };
            });
            if (slashMenu.visible) setSlashMenu((prev) => ({ ...prev, visible: false }));
            return;
          }
        }
      }

      // 3. Check for Slash Menu trigger: /
      const lastSlash = text.lastIndexOf('/', offset - 1);
      if (lastSlash !== -1) {
        const query = text.slice(lastSlash + 1, offset);
        if (!query.includes(' ') && query.length <= 20) {
          const coords = getCursorCoordinates();
          if (coords) {
            setSlashMenu((prev) => {
              if (prev.visible && prev.query === query) {
                return prev;
              }
              return {
                visible: true,
                position: coords,
                query,
                selectedIndex: 0,
              };
            });
            if (linkPicker.visible) setLinkPicker((prev) => ({ ...prev, visible: false }));
            return;
          }
        }
      }
    }

    if (slashMenu.visible) {
      setSlashMenu((prev) => ({ ...prev, visible: false }));
    }
    if (linkPicker.visible) {
      setLinkPicker((prev) => ({ ...prev, visible: false }));
    }
  };

  // Keyboard navigation for slash menu and link/mention picker
  const handleEditorKeyDown = (e) => {
    // 1. Link / Mention Picker Keyboard Navigation
    if (linkPicker.visible) {
      const q = (linkPicker.query || '').toLowerCase().trim();
      const filtered =
        linkPicker.type === 'note'
          ? currentSpaceNotes.filter((n) => (n.title || 'Untitled').toLowerCase().includes(q) && n._id !== activeNote?._id)
          : availableTasks.filter((t) => (t.title || '').toLowerCase().includes(q));

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setLinkPicker((prev) => ({
          ...prev,
          selectedIndex: filtered.length > 0 ? (prev.selectedIndex + 1) % filtered.length : 0,
        }));
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setLinkPicker((prev) => ({
          ...prev,
          selectedIndex: filtered.length > 0 ? (prev.selectedIndex - 1 + filtered.length) % filtered.length : 0,
        }));
        return;
      }

      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        if (filtered.length > 0) {
          const item = filtered[linkPicker.selectedIndex] || filtered[0];
          if (linkPicker.type === 'note') {
            handleSelectNoteLink(item);
          } else {
            handleSelectTaskMention(item);
          }
        } else {
          setLinkPicker((prev) => ({ ...prev, visible: false }));
        }
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        setLinkPicker((prev) => ({ ...prev, visible: false }));
        return;
      }
    }

    // 2. Slash Command Menu Keyboard Navigation
    if (slashMenu.visible) {
      const q = slashMenu.query.toLowerCase();
      const filtered = SLASH_COMMANDS.filter((cmd) => {
        return (
          cmd.id.includes(q) ||
          cmd.title.toLowerCase().includes(q) ||
          cmd.description.toLowerCase().includes(q) ||
          cmd.badge.toLowerCase().includes(q)
        );
      });

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashMenu((prev) => ({
          ...prev,
          selectedIndex: filtered.length > 0 ? (prev.selectedIndex + 1) % filtered.length : 0,
        }));
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashMenu((prev) => ({
          ...prev,
          selectedIndex:
            filtered.length > 0 ? (prev.selectedIndex - 1 + filtered.length) % filtered.length : 0,
        }));
        return;
      }

      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        if (filtered.length > 0) {
          const item = filtered[slashMenu.selectedIndex] || filtered[0];
          handleSelectSlashCommand(item);
        } else {
          setSlashMenu((prev) => ({ ...prev, visible: false }));
        }
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashMenu((prev) => ({ ...prev, visible: false }));
        return;
      }
    }

    // 3. Bulletproof List Enter, Tab, and Backspace Navigation (Numbered & Bulleted Lists)
    if (e.key === 'Enter') {
      if (handleListEnterKey(e)) return;
    }

    if (e.key === 'Tab') {
      if (handleListTabKey(e)) return;
    }

    if (e.key === 'Backspace') {
      if (handleListBackspaceKey(e)) return;
    }
  };

  // Helper to locate enclosing LI inside editor
  const getEnclosingListItem = () => {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || !editorRef.current) return null;
    const range = sel.getRangeAt(0);
    let node = range.startContainer;
    while (node && node !== editorRef.current) {
      if (node.nodeName === 'LI') return node;
      node = node.parentNode;
    }
    return null;
  };

  // Dedicated List Enter Handler: Creates consecutive <li> items seamlessly without stopping at 19
  const handleListEnterKey = (e) => {
    const li = getEnclosingListItem();
    if (!li) return false;

    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return false;
    const range = sel.getRangeAt(0);

    const text = (li.textContent || '').replace(/\u200B/g, '').trim();
    const hasMedia = li.querySelector('img, video, audio, input, iframe');
    const isEmpty = !text && !hasMedia;

    if (isEmpty) {
      // User pressed Enter on an empty list item -> break out of list into a normal paragraph
      if (e && e.preventDefault) e.preventDefault();
      const parentList = li.parentNode;
      li.remove();

      const p = document.createElement('p');
      p.innerHTML = '<br>';

      if (parentList && parentList.parentNode) {
        parentList.parentNode.insertBefore(p, parentList.nextSibling);
        if (!parentList.querySelector('li')) {
          parentList.remove();
        }
      } else if (editorRef.current) {
        editorRef.current.appendChild(p);
      }

      const newRange = document.createRange();
      newRange.setStart(p, 0);
      newRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(newRange);

      p.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      handleEditorInput();
      return true;
    }

    // LI has content: split at cursor or append a new consecutive LI
    if (e && e.preventDefault) e.preventDefault();
    const parentList = li.parentNode;
    const newLi = document.createElement('li');

    // Check if cursor is at the end of the current LI
    const afterRange = range.cloneRange();
    afterRange.selectNodeContents(li);
    afterRange.setStart(range.endContainer, range.endOffset);
    const trailingContent = afterRange.cloneContents();
    const trailingText = (trailingContent.textContent || '').replace(/\u200B/g, '').trim();
    const trailingMedia = trailingContent.querySelector('img, a, b, strong, i, em');

    if (!trailingText && !trailingMedia) {
      // Caret is at the end: create new empty <li><br></li> right after
      newLi.innerHTML = '<br>';
      if (parentList) {
        parentList.insertBefore(newLi, li.nextSibling);
      }
    } else {
      // Caret is in the middle: split trailing content into new <li>
      const extracted = afterRange.extractContents();
      newLi.appendChild(extracted);
      if (!newLi.innerHTML.trim()) {
        newLi.innerHTML = '<br>';
      }
      if (parentList) {
        parentList.insertBefore(newLi, li.nextSibling);
      }
    }

    // Focus cursor at start of new LI
    const newRange = document.createRange();
    newRange.setStart(newLi, 0);
    newRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(newRange);

    newLi.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    handleEditorInput();
    return true;
  };

  // Backspace on empty LI breaks out or merges
  const handleListBackspaceKey = (e) => {
    const li = getEnclosingListItem();
    if (!li) return false;

    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return false;
    const range = sel.getRangeAt(0);
    if (!range.collapsed) return false;

    const beforeRange = range.cloneRange();
    beforeRange.selectNodeContents(li);
    beforeRange.setEnd(range.startContainer, range.startOffset);
    const leadingText = (beforeRange.cloneContents().textContent || '').replace(/\u200B/g, '').trim();

    if (leadingText === '') {
      const text = (li.textContent || '').replace(/\u200B/g, '').trim();
      const hasMedia = li.querySelector('img, video, audio, input');

      if (!text && !hasMedia) {
        if (e && e.preventDefault) e.preventDefault();
        const prevLi = li.previousElementSibling;
        const parentList = li.parentNode;
        li.remove();

        if (!parentList.querySelector('li')) {
          const p = document.createElement('p');
          p.innerHTML = '<br>';
          if (parentList.parentNode) {
            parentList.parentNode.insertBefore(p, parentList);
          }
          parentList.remove();
          const r = document.createRange();
          r.setStart(p, 0);
          r.collapse(true);
          sel.removeAllRanges();
          sel.addRange(r);
        } else if (prevLi) {
          const r = document.createRange();
          r.selectNodeContents(prevLi);
          r.collapse(false);
          sel.removeAllRanges();
          sel.addRange(r);
        }
        handleEditorInput();
        return true;
      }
    }
    return false;
  };

  // Tab & Shift+Tab indentation for lists
  const handleListTabKey = (e) => {
    const li = getEnclosingListItem();
    if (!li) return false;

    e.preventDefault();
    const sel = window.getSelection();
    const parentList = li.parentNode;

    if (e.shiftKey) {
      // Outdent: Shift+Tab
      const grandParentLi = parentList?.parentNode;
      if (grandParentLi && grandParentLi.nodeName === 'LI') {
        grandParentLi.parentNode.insertBefore(li, grandParentLi.nextSibling);
        if (!parentList.querySelector('li')) parentList.remove();
        const r = document.createRange();
        r.setStart(li, 0);
        r.collapse(true);
        sel.removeAllRanges();
        sel.addRange(r);
        handleEditorInput();
        return true;
      }
    } else {
      // Indent: Tab
      const prevLi = li.previousElementSibling;
      if (prevLi) {
        let subList = prevLi.querySelector('ol, ul');
        if (!subList) {
          subList = document.createElement(parentList.nodeName.toLowerCase());
          prevLi.appendChild(subList);
        }
        subList.appendChild(li);
        const r = document.createRange();
        r.setStart(li, 0);
        r.collapse(true);
        sel.removeAllRanges();
        sel.addRange(r);
        handleEditorInput();
        return true;
      }
    }
    return true;
  };

  // Mobile virtual keyboard beforeinput listener (Android Gboard / iOS)
  const handleEditorBeforeInput = (e) => {
    if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') {
      const li = getEnclosingListItem();
      if (li) {
        handleListEnterKey(e);
      }
    }
  };

  // Global Escape Key Listener for all active modals in Notes
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (slashMenu.visible) setSlashMenu((prev) => ({ ...prev, visible: false }));
        if (linkPicker.visible) setLinkPicker((prev) => ({ ...prev, visible: false }));
        if (showExportMenu) setShowExportMenu(false);
        if (showShareModal) setShowShareModal(false);
        if (showTemplatesModal) setShowTemplatesModal(false);
        if (showNewFolderModal) setShowNewFolderModal(false);
        if (noteToDelete) setNoteToDelete(null);
        if (noteToRename) setNoteToRename(null);
        if (noteToMove) setNoteToMove(null);
        if (folderToDelete) setFolderToDelete(null);
        if (cropModalOpen) setCropModalOpen(false);
        if (showEmojiPicker) setShowEmojiPicker(false);
        if (showCoverPicker) setShowCoverPicker(false);
        if (activeMenuNoteId) setActiveMenuNoteId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    slashMenu.visible,
    showExportMenu,
    showShareModal,
    showTemplatesModal,
    showNewFolderModal,
    noteToDelete,
    noteToRename,
    noteToMove,
    folderToDelete,
    cropModalOpen,
    showEmojiPicker,
    showCoverPicker,
    activeMenuNoteId,
  ]);

  // Share to Web
  const handleToggleShare = async () => {
    if (!activeNote) return;
    try {
      const res = await api.shareNote(activeNote._id, !activeNote.isPublic);
      setNotes((prev) =>
        prev.map((n) => (n._id === activeNote._id ? { ...n, isPublic: res.data.isPublic, shareId: res.data.shareId } : n))
      );
      toast(res.data.isPublic ? 'Public Web Link Activated! 🌐' : 'Page Unpublished from Web', 'success');
    } catch (e) {
      toast('Failed to update share status', 'error');
    }
  };

  const publicUrl = activeNote?.shareId ? `${window.location.origin}/share/note/${activeNote.shareId}` : '';

  const handleCopyLink = () => {
    if (!publicUrl) return;
    navigator.clipboard.writeText(publicUrl);
    setCopiedLink(true);
    toast('Public share link copied to clipboard! 📋', 'success');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Space categorization:
  // Personal notes: note.team and note.teamId are strictly null/empty
  // Team notes: note.team or note.teamId is strictly present
  const currentSpaceNotes = useMemo(() => {
    return notes.filter((n) => {
      const isTeamNote = Boolean(n.team || n.teamId);
      if (activeSpace === 'personal') {
        return !isTeamNote;
      }
      if (activeSpace === 'team') {
        if (!isTeamNote) return false;
        if (selectedTeamId) {
          const tId = n.team?._id || n.team || n.teamId;
          return tId && tId.toString() === selectedTeamId.toString();
        }
        return true;
      }
      return true;
    });
  }, [notes, activeSpace, selectedTeamId]);

  const personalNotesCount = useMemo(() => notes.filter((n) => !n.team && !n.teamId).length, [notes]);
  const teamNotesCount = useMemo(() => {
    return notes.filter((n) => {
      if (!n.team && !n.teamId) return false;
      if (selectedTeamId) {
        const tId = n.team?._id || n.team || n.teamId;
        return tId && tId.toString() === selectedTeamId.toString();
      }
      return true;
    }).length;
  }, [notes, selectedTeamId]);

  // Single-pass counts & categorization within current space
  const { folderCounts, unfiledCount, pinnedNotes, sharedNotes } = useMemo(() => {
    const counts = {};
    let unfiled = 0;
    const pinned = [];
    const shared = [];

    for (let i = 0; i < currentSpaceNotes.length; i++) {
      const n = currentSpaceNotes[i];
      if (n.folder) {
        counts[n.folder] = (counts[n.folder] || 0) + 1;
      } else {
        unfiled++;
      }
      if (n.isPinned) pinned.push(n);
      if ((n.collaborators && n.collaborators.length > 0) || n.access?.isOwner === false) {
        shared.push(n);
      }
    }

    return { folderCounts: counts, unfiledCount: unfiled, pinnedNotes: pinned, sharedNotes: shared };
  }, [currentSpaceNotes]);

  const getFolderNoteCount = (folderName) => folderCounts[folderName] || 0;

  // Helper to highlight matching query text in titles and snippets
  const highlightMatch = (text, query) => {
    if (!query || !query.trim() || !text) return text || '';
    const textStr = String(text);
    const q = query.trim().toLowerCase();
    const escaped = query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    const parts = textStr.split(regex);
    if (parts.length <= 1) return textStr;
    return parts.map((part, i) =>
      part.toLowerCase() === q ? (
        <mark
          key={i}
          className="bg-purple-200/90 dark:bg-purple-900/80 text-purple-950 dark:text-purple-100 font-bold px-0.5 rounded-xs"
        >
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  // High-performance snippet extractor (bypasses heavy regex via precomputed _clean/_snippet)
  const getNoteSnippet = (content, query = '', noteObj = null) => {
    if (!query || !query.trim()) {
      if (noteObj && noteObj._snippet) return noteObj._snippet;
      const text = (content || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      return text ? (text.slice(0, 95) + (text.length > 95 ? '...' : '')) : 'No additional text...';
    }

    const clean = noteObj && noteObj._clean ? noteObj._clean : (content || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (!clean) return 'No additional text...';

    const q = query.trim().toLowerCase();
    const index = clean.toLowerCase().indexOf(q);
    if (index === -1) {
      return clean.slice(0, 95) + (clean.length > 95 ? '...' : '');
    }
    const start = Math.max(0, index - 30);
    const end = Math.min(clean.length, index + q.length + 60);
    const prefix = start > 0 ? '...' : '';
    const suffix = end < clean.length ? '...' : '';
    return prefix + clean.slice(start, end) + suffix;
  };

  // Instant filtered notes: uses _plainText to avoid expensive regex execution during keystrokes
  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return currentSpaceNotes.filter((n) => {
      if (q) {
        const titleLower = (n.title || '').toLowerCase();
        const plainText = n._plainText || (n.content || '').replace(/<[^>]+>/g, ' ').toLowerCase();

        if (searchScope === 'title') {
          if (!titleLower.includes(q)) return false;
        } else if (searchScope === 'content') {
          if (!plainText.includes(q)) return false;
        } else {
          const matchesTitle = titleLower.includes(q);
          const matchesBody = plainText.includes(q);
          const matchesFolder = (n.folder || '').toLowerCase().includes(q);
          const matchesTags = (n.tags || []).some((t) => t.toLowerCase().includes(q));
          if (!matchesTitle && !matchesBody && !matchesFolder && !matchesTags) return false;
        }
      }

      if (selectedFolderFilter === 'all') return true;
      if (selectedFolderFilter === 'shared') {
        return (n.collaborators && n.collaborators.length > 0) || n.access?.isOwner === false;
      }
      if (selectedFolderFilter === 'pinned') return n.isPinned;
      if (selectedFolderFilter === 'unfiled') return !n.folder;
      return n.folder === selectedFolderFilter;
    });
  }, [currentSpaceNotes, search, searchScope, selectedFolderFilter]);

  // Spotlight search results strictly within current space
  const spotlightResults = useMemo(() => {
    if (!spotlightQuery.trim()) return currentSpaceNotes.slice(0, 8);
    const q = spotlightQuery.trim().toLowerCase();
    return currentSpaceNotes
      .filter((n) => {
        const matchesTitle = (n.title || '').toLowerCase().includes(q);
        const plainText = n._plainText || (n.content || '').replace(/<[^>]+>/g, ' ').toLowerCase();
        const matchesContent = plainText.includes(q);
        const matchesFolder = (n.folder || '').toLowerCase().includes(q);
        return matchesTitle || matchesContent || matchesFolder;
      })
      .slice(0, 8);
  }, [currentSpaceNotes, spotlightQuery]);

  const handleSpotlightKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSpotlightIndex((prev) => (prev + 1 < spotlightResults.length ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSpotlightIndex((prev) => (prev - 1 >= 0 ? prev - 1 : spotlightResults.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (spotlightResults.length > 0 && spotlightResults[spotlightIndex]) {
        handleOpenNote(spotlightResults[spotlightIndex]._id);
        setShowSpotlight(false);
      } else if (spotlightQuery.trim()) {
        handleCreateNewPageWithTitle(spotlightQuery.trim());
        setShowSpotlight(false);
      }
    }
  };

  const sortedFilteredNotes = useMemo(() => {
    return [...filteredNotes].sort((a, b) => {
      if (hubSortOrder === 'az') {
        return (a.title || 'Untitled').localeCompare(b.title || 'Untitled');
      }
      if (hubSortOrder === 'za') {
        return (b.title || 'Untitled').localeCompare(a.title || 'Untitled');
      }
      if (hubSortOrder === 'newest') {
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      }
      if (hubSortOrder === 'oldest') {
        return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
      }
      return new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0);
    });
  }, [filteredNotes, hubSortOrder]);

  const recentNotes = useMemo(() => {
    return [...currentSpaceNotes]
      .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0))
      .slice(0, 4);
  }, [currentSpaceNotes]);

  const totalWordsAcrossNotes = useMemo(() => {
    return notes.reduce((acc, n) => acc + (n._wordCount || 0), 0);
  }, [notes]);

  const switcherNotes = useMemo(() => {
    if (!quickFilter.trim()) return currentSpaceNotes;
    const q = quickFilter.toLowerCase();
    return currentSpaceNotes.filter((n) => {
      return (
        (n.title && n.title.toLowerCase().includes(q)) ||
        (n.folder && n.folder.toLowerCase().includes(q)) ||
        (n.category && n.category.toLowerCase().includes(q))
      );
    });
  }, [currentSpaceNotes, quickFilter]);

  // Calculate word count & reading time
  const plainText = (activeNote?.content || '').replace(/<[^>]+>/g, ' ').trim();
  const wordCount = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;
  const readingTime = Math.max(1, Math.ceil(wordCount / 200));

  const renderNoteCard = (note) => {
    const isSharedWithMe = note.access?.isOwner === false;
    const snippet = getNoteSnippet(note.content, search, note);
    const isMenuOpen = activeMenuNoteId === note._id;

    if (hubViewMode === 'list') {
      return (
        <div
          key={note._id}
          onClick={() => handleOpenNote(note._id)}
          className="group relative p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 hover:border-purple-400 dark:hover:border-purple-500 hover:shadow-sm transition-all duration-200 cursor-pointer flex items-center justify-between gap-3 select-none"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span className="text-xl shrink-0 p-1 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-100 dark:border-zinc-700/60">
              {note.icon || '📝'}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate group-hover:text-purple-600 dark:group-hover:text-purple-400 transition">
                  {highlightMatch(note.title || 'Untitled', search)}
                </h4>
                {note.folder && (
                  <span className="text-[10px] px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 font-semibold shrink-0">
                    📁 {note.folder}
                  </span>
                )}
                {note.team ? (
                  <span className="text-[10px] px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 font-bold shrink-0">
                    👥 {note.team.name || 'Team'}
                  </span>
                ) : (
                  <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 font-medium shrink-0">
                    👤 Personal
                  </span>
                )}
                {isSharedWithMe && (
                  <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-semibold shrink-0">
                    Shared
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                {highlightMatch(snippet, search)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {note.collaborators && note.collaborators.length > 0 && !isSharedWithMe && (
              <div className="hidden sm:flex items-center -space-x-1.5" title={`${note.collaborators.length} collaborator(s)`}>
                {note.collaborators.slice(0, 3).map((c, cIdx) => (
                  <div
                    key={c.email || c._id || `collab-${cIdx}`}
                    className="w-5 h-5 rounded-full bg-gradient-to-tr from-purple-500 to-indigo-500 text-white font-bold text-[9px] flex items-center justify-center ring-2 ring-white dark:ring-zinc-900"
                  >
                    {((c?.name || c?.email || 'U') + '').charAt(0).toUpperCase()}
                  </div>
                ))}
              </div>
            )}

            <span className="text-[11px] text-slate-400 dark:text-zinc-500 hidden sm:inline">
              {getRelativeTime(note.updatedAt || note.createdAt)}
            </span>

            <button
              type="button"
              onClick={(e) => handleTogglePinNote(note._id, e)}
              className={`p-1.5 rounded-lg transition ${
                note.isPinned
                  ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                  : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-zinc-800 opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
              }`}
              title={note.isPinned ? 'Unpin note' : 'Pin note to top'}
            >
              <Pin size={13} className={note.isPinned ? 'fill-amber-500' : ''} />
            </button>

            {/* Direct Share Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenNote(note._id);
                setShareTab('web');
                setShowShareModal(true);
              }}
              className={`p-1.5 rounded-lg transition ${
                note.isPublic
                  ? 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 dark:text-indigo-400 opacity-100 font-bold'
                  : 'text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-zinc-800 opacity-90 sm:opacity-80 hover:opacity-100'
              }`}
              title={note.isPublic ? 'Public Web Link Live (Click to Share)' : 'Share & Publish Note'}
            >
              <Share2 size={13} className={note.isPublic ? 'text-indigo-600 dark:text-indigo-400' : ''} />
            </button>

            {/* Three-dot Action Menu Button */}
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveMenuNoteId(isMenuOpen ? null : note._id);
                }}
                className={`p-1.5 rounded-lg text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition ${
                  isMenuOpen ? 'opacity-100 text-purple-600 dark:text-purple-400 bg-slate-100 dark:bg-zinc-800' : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
                }`}
                title="More note actions"
              >
                <MoreVertical size={14} />
              </button>

              {/* Action Popover Menu */}
              {isMenuOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-8 z-40 w-44 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-xl p-1.5 space-y-0.5 text-xs animate-fadeIn"
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      handleTogglePinNote(note._id, e);
                      setActiveMenuNoteId(null);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-medium transition"
                  >
                    <Pin size={13} className={note.isPinned ? 'fill-amber-500 text-amber-500' : ''} />
                    <span>{note.isPinned ? 'Unpin Note' : 'Pin to Top'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setNoteToRename(note);
                      setRenameTitle(note.title || 'Untitled');
                      setActiveMenuNoteId(null);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-medium transition"
                  >
                    <FileText size={13} />
                    <span>Rename Note</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => handleDuplicateNote(note, e)}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-medium transition"
                  >
                    <Copy size={13} />
                    <span>Duplicate</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setNoteToMove(note);
                      setTargetMoveFolder(note.folder || '');
                      setActiveMenuNoteId(null);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-medium transition"
                  >
                    <Folder size={13} />
                    <span>Move to Folder</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenNote(note._id);
                      setShareTab(note.team ? 'team' : 'team');
                      setShowShareModal(true);
                      setActiveMenuNoteId(null);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-medium transition"
                  >
                    <Share2 size={13} />
                    <span>Share & Access</span>
                  </button>

                  {note.team ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleShareNoteWithTeam(note._id, null);
                        setActiveMenuNoteId(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-purple-50 dark:hover:bg-purple-950/40 text-purple-600 dark:text-purple-400 font-medium transition"
                    >
                      <User size={13} />
                      <span>Move to Personal</span>
                    </button>
                  ) : teams.length > 0 ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleShareNoteWithTeam(note._id, selectedTeamId || teams[0]._id);
                        setActiveMenuNoteId(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-purple-50 dark:hover:bg-purple-950/40 text-purple-600 dark:text-purple-400 font-medium transition"
                    >
                      <Users size={13} />
                      <span>Share with Team</span>
                    </button>
                  ) : null}

                  {note.access?.canDelete !== false && (
                    <div className="pt-1 border-t border-slate-100 dark:border-zinc-800">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setNoteToDelete(note);
                          setActiveMenuNoteId(null);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-medium transition"
                      >
                        <Trash2 size={13} />
                        <span>Delete Note</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    // Grid Card (Consistent Height & Refined Spacing)
    return (
      <div
        key={note._id}
        onClick={() => handleOpenNote(note._id)}
        className="group relative h-[210px] min-h-[210px] rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800/90 hover:border-purple-400 dark:hover:border-purple-500 hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden select-none"
      >
        {note.cover && note.cover !== 'none' && (
          <div
            className="h-14 w-full relative overflow-hidden border-b border-slate-100 dark:border-zinc-800 shrink-0"
            style={{ background: note.cover }}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
          </div>
        )}

        <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between overflow-hidden">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className={`text-2xl ${note.cover && note.cover !== 'none' ? '-mt-7 bg-white dark:bg-zinc-900 rounded-xl p-1 shadow-sm border border-slate-100 dark:border-zinc-800 inline-block' : ''}`}>
                {note.icon || '📝'}
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={(e) => handleTogglePinNote(note._id, e)}
                  className={`p-1.5 rounded-xl transition ${
                    note.isPinned
                      ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                      : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-zinc-800 opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
                  }`}
                  title={note.isPinned ? 'Unpin note' : 'Pin note to top'}
                >
                  <Pin size={13} className={note.isPinned ? 'fill-amber-500' : ''} />
                </button>

                {/* Direct Share Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenNote(note._id);
                    setShareTab('web');
                    setShowShareModal(true);
                  }}
                  className={`p-1.5 rounded-xl transition ${
                    note.isPublic
                      ? 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 dark:text-indigo-400 opacity-100 font-bold'
                      : 'text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-zinc-800 opacity-90 sm:opacity-80 hover:opacity-100'
                  }`}
                  title={note.isPublic ? 'Public Web Link Live (Click to Share)' : 'Share & Publish Note'}
                >
                  <Share2 size={13} className={note.isPublic ? 'text-indigo-600 dark:text-indigo-400' : ''} />
                </button>

                {/* Three-dot Action Menu Button */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveMenuNoteId(isMenuOpen ? null : note._id);
                    }}
                    className={`p-1.5 rounded-xl text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition ${
                      isMenuOpen ? 'opacity-100 text-purple-600 dark:text-purple-400 bg-slate-100 dark:bg-zinc-800' : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
                    }`}
                    title="More actions"
                  >
                    <MoreVertical size={14} />
                  </button>

                  {/* Action Popover Menu */}
                  {isMenuOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 top-8 z-40 w-44 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-xl p-1.5 space-y-0.5 text-xs animate-fadeIn text-left"
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          handleTogglePinNote(note._id, e);
                          setActiveMenuNoteId(null);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-medium transition"
                      >
                        <Pin size={13} className={note.isPinned ? 'fill-amber-500 text-amber-500' : ''} />
                        <span>{note.isPinned ? 'Unpin Note' : 'Pin to Top'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setNoteToRename(note);
                          setRenameTitle(note.title || 'Untitled');
                          setActiveMenuNoteId(null);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-medium transition"
                      >
                        <FileText size={13} />
                        <span>Rename Note</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => handleDuplicateNote(note, e)}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-medium transition"
                      >
                        <Copy size={13} />
                        <span>Duplicate</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setNoteToMove(note);
                          setTargetMoveFolder(note.folder || '');
                          setActiveMenuNoteId(null);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-medium transition"
                      >
                        <Folder size={13} />
                        <span>Move to Folder</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenNote(note._id);
                          setShareTab(note.team ? 'team' : 'team');
                          setShowShareModal(true);
                          setActiveMenuNoteId(null);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-medium transition"
                      >
                        <Share2 size={13} />
                        <span>Share & Access</span>
                      </button>

                      {note.team ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleShareNoteWithTeam(note._id, null);
                            setActiveMenuNoteId(null);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-purple-50 dark:hover:bg-purple-950/40 text-purple-600 dark:text-purple-400 font-medium transition"
                        >
                          <User size={13} />
                          <span>Move to Personal</span>
                        </button>
                      ) : teams.length > 0 ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleShareNoteWithTeam(note._id, selectedTeamId || teams[0]._id);
                            setActiveMenuNoteId(null);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-purple-50 dark:hover:bg-purple-950/40 text-purple-600 dark:text-purple-400 font-medium transition"
                        >
                          <Users size={13} />
                          <span>Share with Team</span>
                        </button>
                      ) : null}

                      {note.access?.canDelete !== false && (
                        <div className="pt-1 border-t border-slate-100 dark:border-zinc-800">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setNoteToDelete(note);
                              setActiveMenuNoteId(null);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-medium transition"
                          >
                            <Trash2 size={13} />
                            <span>Delete Note</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <h4 className="font-bold text-sm text-slate-900 dark:text-white line-clamp-1 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition mb-1">
              {highlightMatch(note.title || 'Untitled', search)}
            </h4>

            <p className="text-xs text-slate-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
              {highlightMatch(snippet, search)}
            </p>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between gap-2 mt-2">
            <div className="flex items-center gap-1.5 truncate">
              {note.folder && (
                <span className="text-[10px] px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 font-semibold truncate max-w-[90px]">
                  📁 {note.folder}
                </span>
              )}

              {note.team ? (
                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 font-bold truncate max-w-[100px]">
                  👥 {note.team.name || 'Team'}
                </span>
              ) : (
                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 font-medium">
                  👤 Personal
                </span>
              )}

              {isSharedWithMe && (
                <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 font-semibold">
                  Shared
                </span>
              )}
              {note.collaborators && note.collaborators.length > 0 && !isSharedWithMe && (
                <div className="flex items-center -space-x-1.5" title={`${note.collaborators.length} collaborator(s)`}>
                  {note.collaborators.slice(0, 3).map((c, cIdx) => (
                    <div
                      key={c.email || c._id || `collab-grid-${cIdx}`}
                      className="w-5 h-5 rounded-full bg-gradient-to-tr from-purple-500 to-indigo-500 text-white font-bold text-[9px] flex items-center justify-center ring-2 ring-white dark:ring-zinc-900"
                    >
                      {((c?.name || c?.email || 'U') + '').charAt(0).toUpperCase()}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <span className="text-[11px] text-slate-400 dark:text-zinc-500 shrink-0 font-medium">
              {getRelativeTime(note.updatedAt || note.createdAt)}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="h-full flex min-w-0 bg-white dark:bg-zinc-950 overflow-hidden relative">
      {/* Hidden file input for custom banner upload */}
      <input
        type="file"
        ref={coverFileInputRef}
        onChange={handleCoverFileSelect}
        accept="image/*"
        className="hidden"
      />

      {!activeNote ? (
        /* ============================================== */
        /* NOTES DIRECTORY / HUB (CHOOSE NOTE TO OPEN)   */
        /* ============================================== */
        <div className="flex-1 flex flex-col h-full bg-slate-50/60 dark:bg-zinc-950 overflow-y-auto">
          <div className="max-w-7xl mx-auto w-full px-3.5 sm:px-6 md:px-10 py-4 sm:py-8 space-y-3.5 sm:space-y-5">
            {/* Dedicated Workspace Hub Header (100% Isolated) */}
            {isTeamWorkspace ? (
              <div className="flex items-center justify-between p-3 bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold text-sm">
                    {activeTeam?.icon || '👥'}
                  </div>
                  <div>
                    <h2 className="text-xs font-bold text-slate-900 dark:text-zinc-100">
                      {activeTeam?.name || 'Team Workspace'} Documents
                    </h2>
                    <p className="text-[10px] text-slate-400 dark:text-zinc-500">
                      Collaborative knowledge base for team members
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">
                  {currentSpaceNotes.length} team documents
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between p-3 bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-zinc-800 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                    <FileText size={16} />
                  </div>
                  <div>
                    <h2 className="text-xs font-bold text-slate-900 dark:text-zinc-100">Personal Notes</h2>
                    <p className="text-[10px] text-slate-400 dark:text-zinc-500">
                      Private documents and personal knowledge base
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400">
                  {currentSpaceNotes.length} notes
                </span>
              </div>
            )}

            {/* 1. SaaS Quick Actions, Templates, Omnibar Search & Controls */}
            <div className="flex flex-col gap-3 pb-3 border-b border-slate-200/80 dark:border-zinc-800">
              {/* Row 1: Primary New Note + Horizontal Quick Starters */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 select-none">
                <button
                  type="button"
                  onClick={() => handleCreateNewPage()}
                  className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition shrink-0 active:scale-95"
                  title="Create Blank Note (Ctrl+N)"
                >
                  <Plus size={15} />
                  <span>{activeSpace === 'team' ? 'New Team Note' : 'New Note'}</span>
                </button>

                <div className="h-5 w-[1px] bg-slate-200 dark:bg-zinc-800 mx-0.5 shrink-0" />

                {/* 1-Click Starters */}
                <button
                  type="button"
                  onClick={() => handleCreateFromTemplate(TEMPLATES[0])}
                  className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 hover:bg-purple-50 dark:hover:bg-purple-950/40 border border-slate-200/90 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 hover:text-purple-600 dark:hover:text-purple-400 text-xs font-medium flex items-center gap-1.5 transition shadow-2xs shrink-0"
                  title="Create Meeting Note"
                >
                  <span>📋</span>
                  <span>Meeting</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCreateFromTemplate(TEMPLATES[2])}
                  className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 hover:bg-purple-50 dark:hover:bg-purple-950/40 border border-slate-200/90 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 hover:text-purple-600 dark:hover:text-purple-400 text-xs font-medium flex items-center gap-1.5 transition shadow-2xs shrink-0"
                  title="Create Brainstorm Canvas"
                >
                  <span>💡</span>
                  <span>Idea</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCreateFromTemplate(TEMPLATES[4])}
                  className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 hover:bg-purple-50 dark:hover:bg-purple-950/40 border border-slate-200/90 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 hover:text-purple-600 dark:hover:text-purple-400 text-xs font-medium flex items-center gap-1.5 transition shadow-2xs shrink-0"
                  title="Create Daily Journal"
                >
                  <span>🧠</span>
                  <span>Journal</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowTemplatesModal(true)}
                  className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 border border-slate-200/90 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-medium flex items-center gap-1.5 transition shadow-2xs shrink-0"
                  title="Browse All Templates"
                >
                  <Sparkles size={13} className="text-amber-500" />
                  <span>Templates</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowNewFolderModal(true)}
                  className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 border border-slate-200/90 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-medium flex items-center gap-1.5 transition shadow-2xs shrink-0"
                  title="Create New Folder"
                >
                  <FolderPlus size={13} className="text-purple-500" />
                  <span>Folder</span>
                </button>
              </div>

              {/* Row 2: Search Omnibar + Sort & View Toggle */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                {/* Search Omnibar */}
                <div className="flex-1 relative group">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-purple-600 transition" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Search notes by title, content, or tags... (Press / to search)"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full h-10 sm:h-11 bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-xl pl-10 pr-24 sm:pr-28 text-xs sm:text-sm text-slate-900 dark:text-zinc-100 placeholder-slate-400 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/15 transition shadow-2xs"
                  />
                  <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                    {search ? (
                      <>
                        <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/60 px-2 py-0.5 rounded-md border border-purple-200 dark:border-purple-800/60 hidden sm:inline-block">
                          {sortedFilteredNotes.length} found
                        </span>
                        <button
                          type="button"
                          onClick={() => setSearch('')}
                          className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-lg transition"
                          title="Clear search (Esc)"
                        >
                          <X size={15} />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setShowSpotlight(true);
                          setSpotlightQuery('');
                        }}
                        className="hidden sm:flex items-center gap-1 px-2 py-1 text-[10px] font-mono font-bold text-slate-400 hover:text-purple-600 dark:text-zinc-500 dark:hover:text-purple-400 bg-slate-100 hover:bg-purple-50 dark:bg-zinc-800 dark:hover:bg-purple-950/40 border border-slate-200 dark:border-zinc-700/80 rounded-lg transition cursor-pointer"
                        title="Open Command Spotlight (Ctrl+K)"
                      >
                        Ctrl K
                      </button>
                    )}
                  </div>
                </div>

                {/* Scope selector when search is active */}
                {search && (
                  <div className="flex items-center bg-white dark:bg-zinc-900 p-1 rounded-xl border border-slate-200/90 dark:border-zinc-800 shadow-2xs text-xs font-semibold shrink-0">
                    <button
                      type="button"
                      onClick={() => setSearchScope('all')}
                      className={`px-2.5 py-1.5 rounded-lg transition ${
                        searchScope === 'all'
                          ? 'bg-purple-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => setSearchScope('title')}
                      className={`px-2.5 py-1.5 rounded-lg transition ${
                        searchScope === 'title'
                          ? 'bg-purple-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Title
                    </button>
                    <button
                      type="button"
                      onClick={() => setSearchScope('content')}
                      className={`px-2.5 py-1.5 rounded-lg transition ${
                        searchScope === 'content'
                          ? 'bg-purple-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Body
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2 shrink-0">
                  {/* Sort Dropdown */}
                  <select
                    value={hubSortOrder}
                    onChange={(e) => setHubSortOrder(e.target.value)}
                    className="h-10 sm:h-11 bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-semibold rounded-xl px-3 outline-none cursor-pointer shadow-2xs hover:border-purple-400 dark:hover:border-purple-500 transition shrink-0"
                    title="Sort notes list"
                  >
                    <option value="recent">Recent</option>
                    <option value="newest">Newest</option>
                    <option value="az">A → Z</option>
                    <option value="za">Z → A</option>
                  </select>

                  {/* Layout Switcher */}
                  <div className="h-10 sm:h-11 flex items-center p-1 bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-xl shrink-0 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setHubViewMode('grid')}
                      className={`p-2 rounded-lg transition ${
                        hubViewMode === 'grid'
                          ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 shadow-2xs'
                          : 'text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200'
                      }`}
                      title="Grid View"
                    >
                      <LayoutGrid size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHubViewMode('list')}
                      className={`p-2 rounded-lg transition ${
                        hubViewMode === 'list'
                          ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 shadow-2xs'
                          : 'text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200'
                      }`}
                      title="List View"
                    >
                      <List size={15} />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Navigation Filters & Dedicated Folder Section (Unified smooth pill strip) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 select-none">
              <button
                type="button"
                onClick={() => setSelectedFolderFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition shrink-0 ${
                  selectedFolderFilter === 'all'
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800'
                }`}
              >
                All ({currentSpaceNotes.length})
              </button>

              <button
                type="button"
                onClick={() => setSelectedFolderFilter('pinned')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 shrink-0 ${
                  selectedFolderFilter === 'pinned'
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800'
                }`}
              >
                <Pin size={12} className={selectedFolderFilter === 'pinned' ? 'fill-white' : 'fill-amber-500 text-amber-500'} />
                <span>Pinned ({pinnedNotes.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedFolderFilter('shared')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 shrink-0 ${
                  selectedFolderFilter === 'shared'
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800'
                }`}
              >
                <Users size={12} />
                <span>Shared ({sharedNotes.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedFolderFilter('unfiled')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition shrink-0 ${
                  selectedFolderFilter === 'unfiled'
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800'
                }`}
              >
                Direct ({unfiledCount})
              </button>

              <div className="h-4 w-[1px] bg-slate-200 dark:bg-zinc-800 mx-0.5 shrink-0" />

              {/* Dedicated Folders in Strip */}
              {customFolders.map((f) => {
                const count = getFolderNoteCount(f);
                const isSelected = selectedFolderFilter === f;
                return (
                  <div
                    key={f}
                    className={`group flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer shrink-0 ${
                      isSelected
                        ? 'bg-purple-600 text-white shadow-xs'
                        : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-800'
                    }`}
                    onClick={() => setSelectedFolderFilter(f)}
                  >
                    <Folder size={12} className={isSelected ? 'text-white' : 'text-purple-500'} />
                    <span>{f}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400'
                      }`}
                    >
                      {count}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFolderToDelete(f);
                      }}
                      className={`p-0.5 rounded transition ${
                        isSelected ? 'hover:text-rose-200 text-white/80' : 'hover:text-rose-600 text-slate-400'
                      }`}
                      title={`Delete folder ${f}`}
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => setShowNewFolderModal(true)}
                className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/40 border border-dashed border-purple-300 dark:border-purple-800 transition flex items-center gap-1 shrink-0"
                title="Add custom folder"
              >
                <Plus size={12} />
                <span>Folder</span>
              </button>
            </div>

            {/* 3. Jump Back In (Recent Documents) - Strictly 3 to 4 notes */}
            {!search && selectedFolderFilter === 'all' && recentNotes.length > 0 && (
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
                    <Clock size={13} className="text-purple-500" />
                    <span>Jump Back In (Recent Documents)</span>
                  </h3>
                  <span className="text-[11px] text-slate-400">3–4 most recently edited</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {recentNotes.slice(0, 4).map((note) => {
                    const snippet = getNoteSnippet(note.content, '', note);
                    return (
                      <div
                        key={`recent-${note._id}`}
                        onClick={() => handleOpenNote(note._id)}
                        className="group h-[160px] rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 hover:border-purple-400 dark:hover:border-purple-500 hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden relative select-none"
                      >
                        {/* Top accent cover bar */}
                        <div
                          className="h-8 w-full relative"
                          style={{
                            background:
                              note.cover && note.cover !== 'none'
                                ? note.cover
                                : 'linear-gradient(135deg, rgba(168, 85, 247, 0.2) 0%, rgba(124, 58, 237, 0.2) 100%)',
                          }}
                        />

                        <div className="p-3.5 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between -mt-6 mb-1.5">
                              <span className="text-xl p-1 rounded-xl bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 shadow-2xs inline-block">
                                {note.icon || '📝'}
                              </span>
                              <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                                <Clock size={10} />
                                {getRelativeTime(note.updatedAt || note.createdAt)}
                              </span>
                            </div>

                            <h4 className="font-bold text-xs text-slate-900 dark:text-white line-clamp-1 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition mb-1">
                              {note.title || 'Untitled'}
                            </h4>

                            <p className="text-[11px] text-slate-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                              {snippet}
                            </p>
                          </div>

                          <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-[10px]">
                            <span className="text-slate-400 truncate max-w-[120px]">
                              {note.folder ? `📁 ${note.folder}` : 'Direct note'}
                            </span>
                            <span className="font-bold text-purple-600 dark:text-purple-400 group-hover:translate-x-0.5 transition-transform flex items-center gap-0.5">
                              Open →
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 3. Document Sections & Display */}
            {search ? (
              <div className="space-y-4 pt-1">
                {/* Search Header Banner */}
                <div className="bg-gradient-to-r from-purple-500/10 via-indigo-500/5 to-transparent dark:from-purple-950/30 dark:via-zinc-900 dark:to-transparent border border-purple-200/60 dark:border-purple-800/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-purple-600/10 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 border border-purple-200/50 dark:border-purple-700/50">
                      <Search size={18} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-slate-800 dark:text-zinc-100">
                          {sortedFilteredNotes.length} {sortedFilteredNotes.length === 1 ? 'document' : 'documents'} found
                        </span>
                        <span className="text-xs text-slate-400 dark:text-zinc-500 font-medium">for</span>
                        <span className="px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 font-semibold text-xs border border-purple-200 dark:border-purple-800/60 truncate max-w-[200px]">
                          "{search}"
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                        Matching across {searchScope === 'all' ? 'titles & body contents' : searchScope === 'title' ? 'titles only' : 'body text only'}
                      </p>
                    </div>
                  </div>

                  {/* Scopes & Clear */}
                  <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 flex-wrap">
                    <div className="flex items-center bg-white dark:bg-zinc-800/80 p-0.5 rounded-xl border border-slate-200 dark:border-zinc-700/60 shadow-xs text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setSearchScope('all')}
                        className={`px-2.5 py-1 rounded-lg transition ${
                          searchScope === 'all'
                            ? 'bg-purple-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={() => setSearchScope('title')}
                        className={`px-2.5 py-1 rounded-lg transition ${
                          searchScope === 'title'
                            ? 'bg-purple-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        In Title
                      </button>
                      <button
                        type="button"
                        onClick={() => setSearchScope('content')}
                        className={`px-2.5 py-1 rounded-lg transition ${
                          searchScope === 'content'
                            ? 'bg-purple-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        In Content
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 text-xs font-semibold flex items-center gap-1.5 transition"
                      title="Clear search (Esc)"
                    >
                      <X size={13} />
                      <span>Clear</span>
                    </button>
                  </div>
                </div>

                {sortedFilteredNotes.length === 0 ? (
                  <div className="text-center py-14 px-6 bg-white dark:bg-zinc-900 rounded-3xl border border-dashed border-slate-300 dark:border-zinc-800 p-8 space-y-4">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center border border-purple-100 dark:border-purple-900/50">
                      <Search size={24} />
                    </div>
                    <div className="max-w-md mx-auto space-y-1">
                      <p className="text-base font-bold text-slate-800 dark:text-zinc-100">
                        No documents found matching "{search}"
                      </p>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                        {searchScope !== 'all'
                          ? `Currently filtering by "${searchScope === 'title' ? 'In Title' : 'In Content'}". Try switching to "All" or create a new note with this title.`
                          : 'Try checking for typos, searching for different keywords, or quickly creating a note titled with this search query.'}
                      </p>
                    </div>

                    <div className="flex items-center justify-center gap-2 pt-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => handleCreateNewPageWithTitle(search)}
                        className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-2 shadow-sm shadow-purple-500/20 transition hover:scale-[1.02] active:scale-[0.98]"
                      >
                        <Plus size={14} />
                        <span>Create note titled "{search}"</span>
                      </button>
                      {searchScope !== 'all' && (
                        <button
                          type="button"
                          onClick={() => setSearchScope('all')}
                          className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 text-xs font-semibold transition"
                        >
                          Switch scope to "All"
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSearch('')}
                        className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 text-xs font-semibold transition"
                      >
                        Clear search
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className={hubViewMode === 'grid' ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" : "space-y-2.5"}>
                    {sortedFilteredNotes.map(renderNoteCard)}
                  </div>
                )}
              </div>
            ) : loading && notes.length === 0 ? (
              /* Sleek shimmer skeleton while initial notes load */
              <div className="space-y-4 pt-1">
                <div className="h-5 w-40 bg-slate-200/80 dark:bg-zinc-800 rounded-lg animate-pulse" />
                <div className={hubViewMode === 'grid' ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" : "space-y-2.5"}>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                    <div
                      key={`skel-${i}`}
                      className="h-[210px] rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800/80 p-5 flex flex-col justify-between animate-pulse"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-zinc-800" />
                          <div className="w-12 h-3 rounded-md bg-slate-100 dark:bg-zinc-800" />
                        </div>
                        <div className="w-2/3 h-4 rounded-md bg-slate-200 dark:bg-zinc-800" />
                        <div className="w-full h-3 rounded-md bg-slate-100 dark:bg-zinc-800/60" />
                        <div className="w-4/5 h-3 rounded-md bg-slate-100 dark:bg-zinc-800/60" />
                      </div>
                      <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex justify-between">
                        <div className="w-16 h-3 rounded bg-slate-100 dark:bg-zinc-800" />
                        <div className="w-12 h-3 rounded bg-slate-100 dark:bg-zinc-800" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : selectedFolderFilter === 'all' ? (
              <div className="space-y-8 pt-1">
                {/* Pinned Section */}
                {pinnedNotes.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
                      <Pin size={12} className="text-amber-500 fill-amber-500" />
                      <span>Pinned Notes ({pinnedNotes.length})</span>
                    </h3>
                    <div className={hubViewMode === 'grid' ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" : "space-y-2.5"}>
                      {pinnedNotes.map(renderNoteCard)}
                    </div>
                  </div>
                )}

                {/* Shared with you Section */}
                {sharedNotes.filter((n) => n.access?.isOwner === false).length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
                      <Users size={12} className="text-indigo-500" />
                      <span>Shared With You ({sharedNotes.filter((n) => n.access?.isOwner === false).length})</span>
                    </h3>
                    <div className={hubViewMode === 'grid' ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" : "space-y-2.5"}>
                      {sharedNotes.filter((n) => n.access?.isOwner === false).map(renderNoteCard)}
                    </div>
                  </div>
                )}

                {/* All Regular Notes Section */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">
                      {activeSpace === 'team' ? 'Team Documents' : 'Personal Documents'} ({currentSpaceNotes.filter((n) => !n.isPinned && n.access?.isOwner !== false).length})
                    </h3>
                  </div>
                  {currentSpaceNotes.filter((n) => !n.isPinned && n.access?.isOwner !== false).length === 0 && pinnedNotes.length === 0 ? (
                    <div className="text-center py-16 bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-800 p-8 space-y-3">
                      <div className="w-14 h-14 rounded-2xl bg-purple-50 dark:bg-zinc-800 flex items-center justify-center text-purple-600 dark:text-purple-400 mx-auto">
                        <FileText size={24} />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
                          {activeSpace === 'team' ? 'No team notes in this workspace yet' : 'No personal notes created yet'}
                        </h4>
                        <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1">
                          {activeSpace === 'team'
                            ? 'Create notes, project briefs, or sync logs to share with your whole team.'
                            : 'Start writing your private thoughts, research, or personal goals.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCreateNewPage()}
                        className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow-sm inline-flex items-center gap-1.5 transition"
                      >
                        <Plus size={14} /> {activeSpace === 'team' ? 'Create First Team Note' : 'Create First Note'}
                      </button>
                    </div>
                  ) : (
                    <div className={hubViewMode === 'grid' ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" : "space-y-2.5"}>
                      {sortedFilteredNotes.filter((n) => !n.isPinned && n.access?.isOwner !== false).map(renderNoteCard)}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4 pt-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
                    <span>
                      {selectedFolderFilter === 'shared'
                        ? '👥 Shared with me'
                        : selectedFolderFilter === 'pinned'
                        ? '📌 Pinned Notes'
                        : selectedFolderFilter === 'unfiled'
                        ? '📁 Direct / Unfiled'
                        : `📁 ${selectedFolderFilter}`}
                    </span>
                    <span>({sortedFilteredNotes.length})</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleCreateNewPage(selectedFolderFilter !== 'all' && selectedFolderFilter !== 'shared' && selectedFolderFilter !== 'pinned' ? selectedFolderFilter : '')}
                    className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                  >
                    <Plus size={13} />
                    <span>New note in this view</span>
                  </button>
                </div>

                {sortedFilteredNotes.length === 0 ? (
                  <div className="text-center py-16 bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-800 p-8 space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-zinc-800 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mx-auto">
                      <Folder size={20} />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-800 dark:text-zinc-200">This view is currently empty</h4>
                      <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1">Create a note here to get started.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCreateNewPage(selectedFolderFilter !== 'all' && selectedFolderFilter !== 'shared' && selectedFolderFilter !== 'pinned' ? selectedFolderFilter : '')}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm inline-flex items-center gap-1.5 transition"
                    >
                      <Plus size={14} /> Add Note
                    </button>
                  </div>
                ) : (
                  <div className={hubViewMode === 'grid' ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" : "space-y-2.5"}>
                    {sortedFilteredNotes.map(renderNoteCard)}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ============================================== */
        /* FULL DEDICATED NOTE EDITOR CANVAS              */
        /* ============================================== */
        <div className={`flex-1 flex flex-col min-w-0 bg-white dark:bg-zinc-950 h-full overflow-hidden relative ${zenMode ? 'fixed inset-0 z-50 p-0' : ''}`}>
          {/* Zen Mode Floating Exit Pill */}
          {zenMode && (
            <button
              type="button"
              onClick={toggleZenMode}
              className="fixed top-4 right-6 z-50 px-3.5 py-1.5 rounded-full bg-zinc-900/90 hover:bg-zinc-900 text-white border border-zinc-700/80 backdrop-blur-md shadow-2xl text-xs font-bold flex items-center gap-1.5 transition active:scale-95 cursor-pointer animate-in fade-in"
              title="Exit Zen Mode (Esc or Ctrl+Shift+Z)"
            >
              <Shrink size={13} />
              <span>Exit Zen</span>
              <span className="text-[10px] opacity-60 ml-0.5">Esc</span>
            </button>
          )}

          {/* Document Header & Action Bar */}
          <div className="h-14 border-b border-slate-200/80 dark:border-zinc-800/80 px-2 sm:px-4 md:px-8 flex items-center justify-between gap-1.5 sm:gap-2 shrink-0 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md relative z-30">
            {/* Left: Back + Sidebar Toggle + Title Breadcrumbs */}
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              {/* Back to Notes Homepage */}
              <button
                type="button"
                onClick={handleBackToHub}
                className="px-2 sm:px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition shadow-2xs group shrink-0 active:scale-95"
                title="Back to Notes Homepage"
              >
                <ArrowLeft size={15} className="group-hover:-translate-x-0.5 transition" />
                <span className="hidden sm:inline">Notes Home</span>
                <span className="inline sm:hidden text-[11px]">Back</span>
              </button>

              {/* Sidebar Open/Close Toggle Button */}
              <button
                type="button"
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className={`p-1.5 rounded-xl transition shrink-0 ${
                  sidebarOpen
                    ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/60 shadow-2xs'
                    : 'bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300'
                }`}
                title={sidebarOpen ? "Close note list" : "Open quick note list"}
              >
                {sidebarOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
              </button>

              {/* Breadcrumbs / Note Title */}
              <div className="flex items-center gap-1 sm:gap-1.5 text-xs text-slate-400 dark:text-zinc-500 min-w-0">
                <span className="hidden md:inline font-semibold text-slate-600 dark:text-zinc-300">Seyal</span>
                <span className="hidden md:inline">/</span>
                <div className="hidden sm:flex items-center gap-1">
                  <select
                    value={activeNote.folder || ''}
                    onChange={(e) => updateActiveNoteField('folder', e.target.value)}
                    disabled={!canEditNote}
                    className="bg-transparent hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-300 font-semibold rounded-md px-1.5 py-0.5 outline-none cursor-pointer transition text-xs"
                  >
                    <option value="">Direct / Unfiled</option>
                    {customFolders.map((f) => (
                      <option key={f} value={f}>
                        📁 {f}
                      </option>
                    ))}
                  </select>
                  <span>/</span>
                </div>
                <span className="font-bold text-slate-900 dark:text-zinc-100 truncate max-w-[100px] xs:max-w-[140px] sm:max-w-[180px] md:max-w-[220px]">
                  {activeNote.title || 'Untitled'}
                </span>
                {/* Save status dot */}
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    saveStatus === 'Saved'
                      ? 'bg-emerald-500'
                      : saveStatus === 'Saving...'
                      ? 'bg-amber-500 animate-pulse'
                      : 'bg-rose-500'
                  }`}
                  title={`Status: ${saveStatus}`}
                />
              </div>

              {/* Save status pill on larger screens */}
              <div className="hidden lg:flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                <span>{saveStatus}</span>
              </div>
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {/* Desktop Only stats & controls */}
              <button
                type="button"
                onClick={handleSyncNote}
                disabled={isSyncing}
                className="hidden sm:flex px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-semibold items-center gap-1.5 transition shadow-2xs shrink-0"
                title="Refresh and sync latest edits"
              >
                <RefreshCw size={13} className={isSyncing ? 'animate-spin text-indigo-600' : ''} />
                <span className="hidden md:inline">{isSyncing ? 'Syncing...' : 'Sync'}</span>
              </button>

              <div className="hidden lg:flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-zinc-500 px-2 py-1 rounded-lg">
                <BookOpen size={12} />
                <span>{wordCount} words</span>
              </div>

              <button
                onClick={() => setIsComfortableWidth(!isComfortableWidth)}
                className="hidden sm:flex p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500 dark:text-zinc-400 transition"
                title={isComfortableWidth ? 'Full-Bleed Width' : 'Focused Centered Width'}
              >
                {isComfortableWidth ? <Maximize2 size={15} /> : <Minimize2 size={15} />}
              </button>

              {/* Table of Contents Drawer Toggle */}
              <button
                type="button"
                onClick={() => setShowToC((prev) => !prev)}
                className={`hidden sm:flex p-1.5 rounded-xl transition relative ${
                  showToC
                    ? 'bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400 border border-purple-200 dark:border-purple-800/60 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800'
                }`}
                title="Table of Contents (Headings Outline)"
              >
                <ListTree size={15} />
                {tocHeadings.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-purple-600 text-white text-[8px] font-bold flex items-center justify-center">
                    {tocHeadings.length}
                  </span>
                )}
              </button>

              {/* Zen / Distraction-Free Mode Toggle */}
              <button
                type="button"
                onClick={toggleZenMode}
                className={`hidden sm:flex p-1.5 rounded-xl transition ${
                  zenMode
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800'
                }`}
                title="Zen Mode / Distraction-Free Canvas (Ctrl+Shift+Z)"
              >
                {zenMode ? <Shrink size={15} /> : <Expand size={15} />}
              </button>

              {/* Quick Pin (Both Mobile & Desktop) */}
              <button
                onClick={(e) => handleTogglePinNote(activeNote._id, e)}
                className={`p-1.5 rounded-xl transition ${
                  activeNote.isPinned
                    ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200'
                }`}
                title={activeNote.isPinned ? 'Unpin' : 'Pin note'}
              >
                <Pin size={15} className={activeNote.isPinned ? 'fill-amber-500' : ''} />
              </button>

              {/* Connected App Bridge: Send to Kanban To-Do (Desktop) */}
              <button
                type="button"
                onClick={handleCreateTaskFromNote}
                className="hidden md:flex px-2.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 dark:hover:bg-purple-900/50 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60 transition items-center gap-1.5 text-xs font-bold shadow-2xs"
                title="Create a connected Kanban task from this note"
              >
                <CheckSquare size={13} className="text-purple-600 dark:text-purple-400" />
                <span>Send to To-Do</span>
              </button>

              {/* Export Dropdown (Desktop) */}
              <div className="hidden sm:block relative" ref={exportMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowExportMenu((prev) => !prev)}
                  className="px-2 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 transition flex items-center gap-1 text-xs font-semibold"
                  title="Export note to PDF, Markdown, or HTML"
                >
                  <Download size={14} className="text-purple-600 dark:text-purple-400" />
                  <span className="hidden md:inline">Export</span>
                  <ChevronDown size={11} className="text-slate-400" />
                </button>

                {showExportMenu && (
                  <div
                    className="absolute right-0 top-full mt-1.5 w-60 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 backdrop-blur-md"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 border-b border-slate-100 dark:border-zinc-800/80 mb-1">
                      Export & Share Document
                    </div>
                    <button
                      type="button"
                      onClick={() => handleExport('pdf')}
                      className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:bg-purple-50 dark:hover:bg-purple-950/50 hover:text-purple-600 dark:hover:text-purple-400 flex items-center gap-2.5 transition"
                    >
                      <Printer size={14} className="text-purple-500 shrink-0" />
                      <div>
                        <p className="leading-tight font-bold">Print / PDF</p>
                        <p className="text-[10px] text-slate-400 font-normal">Save cleanly as PDF document</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExport('markdown')}
                      className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-2.5 transition"
                    >
                      <FileDown size={14} className="text-indigo-500 shrink-0" />
                      <div>
                        <p className="leading-tight font-bold">Markdown (.md)</p>
                        <p className="text-[10px] text-slate-400 font-normal">Clean Markdown for GitHub/docs</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExport('html')}
                      className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center gap-2.5 transition"
                    >
                      <Globe size={14} className="text-emerald-500 shrink-0" />
                      <div>
                        <p className="leading-tight font-bold">HTML Webpage (.html)</p>
                        <p className="text-[10px] text-slate-400 font-normal">Standalone styled HTML</p>
                      </div>
                    </button>
                    <div className="my-1 border-t border-slate-100 dark:border-zinc-800" />
                    <button
                      type="button"
                      onClick={() => handleExport('copy-link')}
                      className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:bg-amber-50 dark:hover:bg-amber-950/50 hover:text-amber-600 dark:hover:text-amber-400 flex items-center gap-2.5 transition"
                    >
                      <Share2 size={14} className="text-amber-500 shrink-0" />
                      <div>
                        <p className="leading-tight font-bold">{activeNote.isPublic ? 'Copy Public Web Link' : 'Publish & Copy Link'}</p>
                        <p className="text-[10px] text-slate-400 font-normal">Share live read-only link</p>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* Share Button (Distinct & Prominent on Mobile & Desktop) */}
              <button
                onClick={() => {
                  setShareTab('web');
                  setShowShareModal(true);
                }}
                className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition active:scale-95 shrink-0 ${
                  activeNote.isPublic
                    ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-500/25'
                    : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/50 dark:border-indigo-800/80 dark:text-indigo-300'
                }`}
                title="Share & Publish note"
              >
                <Share2 size={14} className={activeNote.isPublic ? 'text-white' : 'text-indigo-600 dark:text-indigo-400'} />
                <span>Share</span>
                {activeNote.isPublic && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" title="Published to web" />
                )}
              </button>

              {/* Desktop Delete button */}
              {canDeleteNote && (
                <button
                  onClick={() => setNoteToDelete(activeNote)}
                  className="hidden sm:flex p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                  title="Delete Note"
                >
                  <Trash2 size={15} />
                </button>
              )}

              {/* Mobile "•••" More Actions Menu Button */}
              <div className="sm:hidden relative">
                <button
                  type="button"
                  onClick={() => setMobileActionsOpen(!mobileActionsOpen)}
                  className="p-1.5 rounded-xl text-slate-500 hover:text-purple-600 dark:text-zinc-400 dark:hover:text-purple-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition active:scale-95"
                  title="More actions"
                >
                  <MoreVertical size={16} />
                </button>

                {/* Mobile Dropdown Menu */}
                {mobileActionsOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs"
                      onClick={() => setMobileActionsOpen(false)}
                    />
                    <div
                      className="fixed inset-x-3 bottom-20 z-50 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xl p-4 space-y-2 animate-in slide-in-from-bottom-5 duration-200 max-h-[75vh] overflow-y-auto"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
                        <div className="flex items-center gap-2">
                          <span className="text-base">{activeNote.icon || '📝'}</span>
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[200px]">
                            {activeNote.title || 'Untitled'}
                          </span>
                        </div>
                        <button
                          onClick={() => setMobileActionsOpen(false)}
                          className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200"
                        >
                          <X size={15} />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setMobileActionsOpen(false);
                            setShareTab('web');
                            setShowShareModal(true);
                          }}
                          className="flex items-center gap-2 p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-bold border border-indigo-200/80 dark:border-indigo-800/60"
                        >
                          <Share2 size={14} className="text-indigo-600 dark:text-indigo-400" />
                          <span>Share / Publish</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMobileActionsOpen(false);
                            handleCreateTaskFromNote();
                          }}
                          className="flex items-center gap-2 p-2.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 text-xs font-semibold"
                        >
                          <CheckSquare size={14} className="text-purple-600" />
                          <span>Send to To-Do</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMobileActionsOpen(false);
                            handleSyncNote();
                          }}
                          className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-semibold"
                        >
                          <RefreshCw size={14} />
                          <span>Sync Edits</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMobileActionsOpen(false);
                            handleExport('pdf');
                          }}
                          className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-semibold"
                        >
                          <Printer size={14} />
                          <span>Export PDF</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMobileActionsOpen(false);
                            handleExport('markdown');
                          }}
                          className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-semibold"
                        >
                          <FileDown size={14} />
                          <span>Export .md</span>
                        </button>
                      </div>

                      {/* Folder selector on mobile */}
                      <div className="pt-2 border-t border-slate-100 dark:border-zinc-800">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 block mb-1">
                          Folder / Category
                        </label>
                        <select
                          value={activeNote.folder || ''}
                          onChange={(e) => updateActiveNoteField('folder', e.target.value)}
                          disabled={!canEditNote}
                          className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2 text-xs font-semibold text-slate-800 dark:text-zinc-100 outline-none"
                        >
                          <option value="">Direct / Unfiled</option>
                          {customFolders.map((f) => (
                            <option key={f} value={f}>
                              📁 {f}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Document Stats */}
                      <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-zinc-500 pt-1">
                        <span>{wordCount} words • {readingTime} min read</span>
                        <span>{saveStatus}</span>
                      </div>

                      {canDeleteNote && (
                        <div className="pt-2 border-t border-slate-100 dark:border-zinc-800">
                          <button
                            type="button"
                            onClick={() => {
                              setMobileActionsOpen(false);
                              setNoteToDelete(activeNote);
                            }}
                            className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-bold"
                          >
                            <Trash2 size={14} />
                            <span>Delete Document</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Floating Table of Contents Popover */}
          {showToC && (
            <div
              className="absolute top-16 right-4 sm:right-8 w-72 max-h-[70vh] bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-2xl p-3 z-40 flex flex-col space-y-2 animate-in fade-in zoom-in-95 duration-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-zinc-200">
                  <ListTree size={14} className="text-purple-600 dark:text-purple-400" />
                  <span>Document Outline</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowToC(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                  title="Close outline"
                >
                  <X size={13} />
                </button>
              </div>

              <div className="overflow-y-auto space-y-1 py-1 max-h-[55vh] no-scrollbar">
                {tocHeadings.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400 dark:text-zinc-500">
                    <p className="font-semibold">No headings found</p>
                    <p className="text-[11px] mt-0.5 opacity-80">Use # H1, ## H2, or ### H3 in your note</p>
                  </div>
                ) : (
                  tocHeadings.map((h, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => scrollToHeading(h.element)}
                      className={`w-full text-left text-xs font-medium py-1.5 px-2 rounded-xl hover:bg-purple-50 dark:hover:bg-purple-950/40 hover:text-purple-700 dark:hover:text-purple-300 transition truncate flex items-center gap-2 cursor-pointer ${
                        h.level === 1
                          ? 'font-bold text-slate-900 dark:text-zinc-100'
                          : h.level === 2
                          ? 'pl-4 text-slate-700 dark:text-zinc-300'
                          : 'pl-6 text-slate-500 dark:text-zinc-400 text-[11px]'
                      }`}
                      title={h.text}
                    >
                      <span className="text-[9px] font-mono opacity-50 shrink-0">H{h.level}</span>
                      <span className="truncate">{h.text}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

            {/* Read-Only Notice Bar with Notion-Style Duplicate Action */}
            {!canEditNote && (
              <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/50 px-4 md:px-8 py-2.5 flex items-center justify-between text-xs text-amber-800 dark:text-amber-200 gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <Eye size={14} className="shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>
                    You have <strong>view-only access</strong> to this shared note (by {activeNote.authorName || activeNote.ownerInfo?.name || 'document owner'}).
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleDuplicateNote(activeNote, e)}
                  className="px-3 py-1 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shadow-xs transition flex items-center gap-1.5 shrink-0"
                  title="Make an editable copy in your personal workspace"
                >
                  <Copy size={12} />
                  <span>Duplicate to My Workspace</span>
                </button>
              </div>
            )}

            {/* Shared Editor Notice Bar */}
            {canEditNote && activeNote.isExternalShared && (
              <div className="bg-indigo-50 dark:bg-indigo-950/40 border-b border-indigo-200 dark:border-indigo-900/50 px-4 md:px-8 py-2 flex items-center justify-between text-xs text-indigo-800 dark:text-indigo-200">
                <div className="flex items-center gap-2">
                  <Sparkles size={14} className="shrink-0 text-indigo-600 dark:text-indigo-400" />
                  <span>
                    You have <strong>editor access</strong> to this shared note (by {activeNote.authorName || activeNote.ownerInfo?.name || 'document owner'}). You can directly edit and collaborate in real-time.
                  </span>
                </div>
              </div>
            )}

            {/* Main Workspace Body with Slide-Out Switcher */}
            <div className="flex-1 flex min-w-0 overflow-hidden relative">
              {/* COMPACT NOTE SWITCHER SIDEBAR (SHORT VERSION) */}
              {sidebarOpen && (
                <>
                  {/* Backdrop for mobile devices */}
                  <div
                    className="sm:hidden fixed inset-0 bg-black/40 backdrop-blur-xs z-20"
                    onClick={() => setSidebarOpen(false)}
                  />

                  <div className="absolute sm:relative inset-y-0 left-0 w-72 max-w-[85vw] border-r border-slate-200 dark:border-zinc-800 flex flex-col bg-slate-50/98 dark:bg-zinc-900/98 backdrop-blur-md shrink-0 h-full overflow-hidden z-30 shadow-xl sm:shadow-none animate-fadeIn">
                    <div className="p-3 border-b border-slate-200/80 dark:border-zinc-800 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-300">
                          Notes ({switcherNotes.length})
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleCreateNewPage()}
                          className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-zinc-800 text-indigo-600 dark:text-indigo-400 transition"
                          title="New Note"
                        >
                          <Plus size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSidebarOpen(false)}
                          className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 transition"
                          title="Close sidebar"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Compact Search */}
                    <div className="p-2 border-b border-slate-200/60 dark:border-zinc-800/60">
                      <div className="relative">
                        <Search size={12} className="absolute left-2.5 top-2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Filter notes..."
                          value={quickFilter}
                          onChange={(e) => setQuickFilter(e.target.value)}
                          className="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700/80 rounded-xl pl-7 pr-6 py-1 text-xs text-slate-900 dark:text-zinc-100 placeholder-slate-400 outline-none focus:border-indigo-500"
                        />
                        {quickFilter && (
                          <button
                            onClick={() => setQuickFilter('')}
                            className="absolute right-2 top-1.5 text-slate-400 hover:text-slate-600"
                          >
                            <X size={11} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Short List */}
                    <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
                      {switcherNotes.length === 0 ? (
                        <p className="text-center py-6 text-xs text-slate-400">No notes found</p>
                      ) : (
                        switcherNotes.map((note) => {
                          const isCurrent = note._id === activeNote._id;
                          return (
                            <div
                              key={note._id}
                              onClick={() => {
                                handleOpenNote(note._id);
                                if (window.innerWidth < 640) {
                                  setSidebarOpen(false);
                                }
                              }}
                              className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs cursor-pointer transition ${
                                isCurrent
                                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold border border-indigo-200/80 dark:border-indigo-800/60 shadow-2xs'
                                  : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-200/60 dark:hover:bg-zinc-800/60'
                              }`}
                            >
                              <div className="flex items-center gap-2 truncate flex-1 min-w-0">
                                <span className="text-sm shrink-0">{note.icon || '📝'}</span>
                                <div className="truncate">
                                  <span className="truncate block font-medium">{note.title || 'Untitled'}</span>
                                  {note.folder && (
                                    <span className="text-[10px] text-slate-400 dark:text-zinc-500 truncate block">
                                      📁 {note.folder}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                {note.isPinned && (
                                  <Pin size={10} className="text-amber-500 fill-amber-500" />
                                )}
                                {note.access?.isOwner === false && (
                                  <span className="text-[9px] px-1 rounded bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 font-bold">
                                    Shared
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* MAIN DOCUMENT CANVAS AREA */}
              <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">

            {/* FORMATTING TOOLBAR (Hidden in View-Only Mode) */}
            {canEditNote && (
            <div className="sticky top-0 z-10 border-b border-slate-200/80 dark:border-zinc-800/80 px-2 sm:px-4 md:px-8 py-1.5 sm:py-2 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md flex items-center gap-1 overflow-x-auto no-scrollbar select-none shadow-2xs">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => executeCmd('undo')}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 transition"
                title="Undo (Ctrl+Z)"
              >
                <Undo2 size={14} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => executeCmd('redo')}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 transition"
                title="Redo (Ctrl+Y)"
              >
                <Redo2 size={14} />
              </button>

              <div className="w-px h-4 bg-slate-200 dark:bg-zinc-800 mx-1" />

              {/* Insert Block / Slash Menu Trigger */}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  if (editorRef.current) {
                    editorRef.current.focus();
                  }
                  const coords = getCursorCoordinates() || { x: 300, y: 220 };
                  setSlashMenu((prev) => ({
                    visible: !prev.visible,
                    position: coords,
                    query: '',
                    selectedIndex: 0,
                  }));
                }}
                className={`px-2 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 border shrink-0 ${
                  slashMenu.visible
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-2xs'
                    : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800/60 hover:bg-indigo-100'
                }`}
                title="Insert Block / Slash Command Menu (/)"
              >
                <Plus size={13} />
                <span>Insert (/)</span>
              </button>

              <div className="w-px h-4 bg-slate-200 dark:bg-zinc-800 mx-1" />

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => executeCmd('bold')}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-bold transition"
                title="Bold (Ctrl+B)"
              >
                <Bold size={14} />
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => executeCmd('italic')}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 transition"
                title="Italic (Ctrl+I)"
              >
                <Italic size={14} />
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => executeCmd('underline')}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 transition"
                title="Underline (Ctrl+U)"
              >
                <Underline size={14} />
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => executeCmd('strikeThrough')}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 transition"
                title="Strikethrough"
              >
                <Strikethrough size={14} />
              </button>

              {/* Highlight */}
              <div className="relative">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setShowHighlightPicker(!showHighlightPicker)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-amber-500 transition flex items-center gap-0.5"
                  title="Highlight text"
                >
                  <Highlighter size={14} />
                </button>

                {showHighlightPicker && (
                  <div
                    onMouseDown={(e) => e.preventDefault()}
                    className="absolute top-9 left-0 p-1.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl shadow-xl z-30 flex items-center gap-1.5 animate-fadeIn"
                  >
                    {HIGHLIGHT_COLORS.map((hl) => (
                      <button
                        key={hl.name}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          executeCmd('hiliteColor', hl.color);
                          setShowHighlightPicker(false);
                        }}
                        style={{ backgroundColor: hl.color }}
                        className="w-5 h-5 rounded-md border border-black/10 hover:scale-110 transition"
                        title={hl.name}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="w-px h-4 bg-slate-200 dark:bg-zinc-800 mx-1" />

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => executeCmd('formatBlock', '<h1>')}
                className="px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-bold text-slate-800 dark:text-zinc-200"
                title="Heading 1"
              >
                H1
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => executeCmd('formatBlock', '<h2>')}
                className="px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-bold text-slate-800 dark:text-zinc-200"
                title="Heading 2"
              >
                H2
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => executeCmd('formatBlock', '<h3>')}
                className="px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-bold text-slate-800 dark:text-zinc-200"
                title="Heading 3"
              >
                H3
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => executeCmd('formatBlock', '<p>')}
                className="px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs text-slate-600 dark:text-zinc-400"
                title="Paragraph"
              >
                Text
              </button>

              <div className="w-px h-4 bg-slate-200 dark:bg-zinc-800 mx-1" />

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => executeCmd('insertUnorderedList')}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 transition"
                title="Bulleted List"
              >
                <List size={14} />
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => executeCmd('insertOrderedList')}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 transition"
                title="Numbered List"
              >
                <ListOrdered size={14} />
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={insertChecklistItem}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-indigo-600 dark:text-indigo-400 transition"
                title="Task Checklist"
              >
                <CheckSquare size={14} />
              </button>

              <div className="w-px h-4 bg-slate-200 dark:bg-zinc-800 mx-1" />

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={insertCallout}
                className="px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-semibold text-slate-700 dark:text-zinc-300 flex items-center gap-1"
                title="Callout Box"
              >
                <span>💡</span>
                <span className="hidden sm:inline">Callout</span>
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => executeCmd('formatBlock', '<blockquote>')}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 transition"
                title="Quote"
              >
                <Quote size={14} />
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={insertCodeBlock}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 transition"
                title="Code Block"
              >
                <CodeIcon size={14} />
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={insertTable}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 transition"
                title="Insert Table"
              >
                <TableIcon size={14} />
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={insertLink}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 transition"
                title="Add Link"
              >
                <Link2 size={14} />
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => executeCmd('insertHorizontalRule')}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 transition"
                title="Divider"
              >
                <Minus size={14} />
              </button>

              <div className="w-px h-4 bg-slate-200 dark:bg-zinc-800 mx-1" />

              {/* Media & Bi-Directional Link Action Buttons */}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => noteImageInputRef.current?.click()}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 transition"
                title="Embed Image"
              >
                <ImageIcon size={14} />
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => noteAttachmentInputRef.current?.click()}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 transition"
                title="Attach Document or File (PDF, Docs, etc.)"
              >
                <Paperclip size={14} />
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => noteAudioInputRef.current?.click()}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 transition"
                title="Attach Audio File"
              >
                <Volume2 size={14} />
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={startNoteAudioRecording}
                disabled={isRecordingNoteAudio}
                className={`p-1.5 rounded-lg transition ${
                  isRecordingNoteAudio
                    ? 'bg-red-500 text-white animate-pulse'
                    : 'hover:bg-slate-100 dark:hover:bg-zinc-800 text-red-600 dark:text-red-400'
                }`}
                title="Record Voice Memo inside Note"
              >
                <Mic size={14} />
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  if (editorRef.current) editorRef.current.focus();
                  const coords = getCursorCoordinates() || { x: 300, y: 220 };
                  setLinkPicker({
                    visible: true,
                    type: 'note',
                    position: coords,
                    query: '',
                    selectedIndex: 0,
                  });
                }}
                className="px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-semibold text-indigo-600 dark:text-indigo-400 flex items-center gap-1"
                title="Link Note ([[)"
              >
                <span>[[</span>
                <span className="hidden sm:inline">Link</span>
              </button>
            </div>
            )}

            {/* SCROLLABLE DOCUMENT CANVAS */}
            <div className="flex-1 overflow-y-auto">
              <div
                className={`mx-auto transition-all duration-300 pb-28 md:pb-24 ${
                  isComfortableWidth ? 'max-w-4xl px-3.5 sm:px-6 md:px-12 pt-3 sm:pt-4' : 'w-full px-3.5 sm:px-6 md:px-16 pt-3 sm:pt-4'
                }`}
              >
                {/* PROPORTIONAL, COMPACT COVER BANNER (h-24 to h-36) */}
                {activeNote.cover && activeNote.cover !== 'none' && (
                  <div
                    className="h-24 sm:h-28 md:h-36 rounded-xl sm:rounded-2xl w-full mb-3 relative group overflow-hidden shadow-xs border border-slate-200/60 dark:border-zinc-800"
                    style={{ background: activeNote.cover }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/10" />

                    {canEditNote && (
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition">
                        <button
                          onClick={() => setShowCoverPicker(true)}
                          className="px-2.5 py-1 rounded-xl bg-black/60 hover:bg-black/85 text-white text-xs font-semibold backdrop-blur-xs flex items-center gap-1 transition shadow-xs"
                        >
                          <Palette size={12} />
                          <span className="hidden xs:inline">Change Cover</span>
                          <span className="inline xs:hidden">Cover</span>
                        </button>

                        <button
                          onClick={() => coverFileInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-xl bg-black/60 hover:bg-black/85 text-white text-xs font-semibold backdrop-blur-xs flex items-center gap-1 transition shadow-xs"
                          title="Upload & crop custom banner"
                        >
                          <Upload size={12} />
                          <span>Upload</span>
                        </button>

                        <button
                          onClick={() => updateActiveNoteField('cover', '')}
                          className="p-1 rounded-xl bg-black/60 hover:bg-rose-900/80 text-white backdrop-blur-xs transition"
                          title="Remove cover"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* COVER PICKER WITH SIZE RECOMMENDATION PROMPT */}
                {canEditNote && showCoverPicker && (
                  <div className="mb-4 p-4 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-3xl shadow-2xl animate-fadeIn space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
                      <div className="flex items-center gap-2">
                        <Palette size={16} className="text-indigo-600 dark:text-indigo-400" />
                        <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                          Document Cover Banner
                        </span>
                      </div>
                      <button onClick={() => setShowCoverPicker(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200">
                        <X size={15} />
                      </button>
                    </div>

                    {/* PROMINENT SIZE RECOMMENDATION PROMPT BOX */}
                    <div className="p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/60 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <div className="p-1.5 rounded-lg bg-indigo-600 text-white mt-0.5 shrink-0">
                          <Info size={14} />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-indigo-950 dark:text-indigo-200">
                            Recommended Banner Size: 1500 × 500 px (3:1 Aspect Ratio)
                          </p>
                          <p className="text-[11px] text-indigo-800/80 dark:text-indigo-300/80 mt-0.5">
                            Max 15MB. You can upload any image dimensions and use the built-in cropper to position and crop it perfectly.
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={() => coverFileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition shrink-0"
                      >
                        <Upload size={13} />
                        <span>Upload & Crop</span>
                      </button>
                    </div>

                    {/* Preset Gradients & Photos */}
                    <div>
                      <span className="text-[11px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider block mb-2">
                        Or Pick a Curated Preset
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {COVER_PRESETS.map((preset) => (
                          <button
                            key={preset.name}
                            onClick={() => {
                              updateActiveNoteField('cover', preset.value === 'none' ? '' : preset.value);
                              setShowCoverPicker(false);
                            }}
                            style={{ background: preset.bg }}
                            className="h-14 rounded-xl relative overflow-hidden border-2 border-transparent hover:border-indigo-500 transition group text-left p-2 flex items-end shadow-2xs"
                          >
                            <span className="text-[10px] font-bold text-white drop-shadow-md">{preset.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Document Icon & Notion-style Quick Actions */}
                <div className="flex items-end justify-between gap-4 mb-2 group">
                  <div className="relative">
                    <button
                      onClick={() => canEditNote && setShowEmojiPicker(!showEmojiPicker)}
                      disabled={!canEditNote}
                      className={`text-3xl p-1 rounded-2xl transition ${
                        canEditNote ? 'hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer' : 'cursor-default'
                      } ${
                        activeNote.cover && activeNote.cover !== 'none'
                          ? '-mt-7 bg-white dark:bg-zinc-900 shadow-md p-2 border-2 border-slate-100 dark:border-zinc-800'
                          : ''
                      }`}
                      title={canEditNote ? "Change document icon" : "Document icon"}
                    >
                      {activeNote.icon || '📝'}
                    </button>

                    {canEditNote && showEmojiPicker && (
                      <div className="absolute top-12 left-0 p-3 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-2xl shadow-2xl z-30 grid grid-cols-6 gap-2 w-64 animate-fadeIn">
                        {EMOJI_PALETTE.map((emoji) => (
                          <button
                            key={emoji}
                            onClick={() => {
                              updateActiveNoteField('icon', emoji);
                              setShowEmojiPicker(false);
                            }}
                            className="text-2xl p-1.5 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-xl transition hover:scale-110"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {canEditNote && (!activeNote.cover || activeNote.cover === 'none') && (
                    <div className="opacity-0 group-hover:opacity-100 transition flex items-center gap-2">
                      <button
                        onClick={() => setShowCoverPicker(true)}
                        className="text-xs font-semibold text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 flex items-center gap-1 transition"
                      >
                        <ImageIcon size={13} />
                        <span>Add Cover</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Document Title Input */}
                <input
                  type="text"
                  value={activeNote.title || ''}
                  onChange={(e) => updateActiveNoteField('title', e.target.value)}
                  disabled={!canEditNote}
                  placeholder="Untitled Document"
                  className={`w-full text-xl sm:text-3xl md:text-4xl font-black text-slate-900 dark:text-white bg-transparent outline-none placeholder-slate-300 dark:placeholder-zinc-700 tracking-tight my-1 ${
                    !canEditNote ? 'cursor-default' : ''
                  }`}
                />

                {/* Metadata Chips Bar */}
                <div className="flex flex-wrap items-center gap-2.5 py-1.5 mb-4 text-xs text-slate-400 dark:text-zinc-500 border-b border-slate-100 dark:border-zinc-800/80">
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-zinc-900 font-medium">
                    <Clock size={12} className="text-slate-500" />
                    <span>
                      Edited{' '}
                      {new Date(activeNote.updatedAt || activeNote.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  {activeNote.folder && (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-semibold">
                      <Folder size={12} />
                      <span>{activeNote.folder}</span>
                    </div>
                  )}

                  {activeNote.isPublic && (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 font-semibold">
                      <Globe size={12} />
                      <span>Public Link Live</span>
                    </div>
                  )}
                </div>

                {/* REAL WYSIWYG CONTENT CANVAS */}
                <div
                  ref={editorRef}
                  contentEditable={canEditNote}
                  suppressContentEditableWarning
                  onInput={handleEditorInput}
                  onBeforeInput={canEditNote ? handleEditorBeforeInput : undefined}
                  onKeyDown={canEditNote ? handleEditorKeyDown : undefined}
                  onMouseUp={canEditNote ? handleSelectionChange : undefined}
                  onKeyUp={
                    canEditNote
                      ? (e) => {
                          if (
                            e.key === 'ArrowDown' ||
                            e.key === 'ArrowUp' ||
                            e.key === 'Enter' ||
                            e.key === 'Tab' ||
                            e.key === 'Escape'
                          ) {
                            return;
                          }
                          handleSelectionChange();
                          checkSlashTrigger();
                        }
                      : undefined
                  }
                  onSelect={canEditNote ? handleSelectionChange : undefined}
                  onPaste={canEditNote ? handleEditorPaste : undefined}
                  onClick={handleEditorClick}
                  data-placeholder={canEditNote ? "Press '/' for commands, '[[' to link notes, '@' to mention tasks..." : "This document is in read-only mode"}
                  className="notion-content outline-none text-slate-800 dark:text-zinc-200 leading-relaxed min-h-[500px]"
                />

                {/* NOTION-STYLE INLINE SLASH COMMAND MENU */}
                {canEditNote && slashMenu.visible && (
                  <SlashCommandMenu
                    position={slashMenu.position}
                    query={slashMenu.query}
                    selectedIndex={slashMenu.selectedIndex}
                    onSelect={handleSelectSlashCommand}
                    onClose={() => setSlashMenu((prev) => ({ ...prev, visible: false }))}
                  />
                )}

                {/* BI-DIRECTIONAL NOTE LINK & TASK MENTION PICKER */}
                {canEditNote && linkPicker.visible && (
                  <LinkPickerMenu
                    type={linkPicker.type}
                    position={linkPicker.position}
                    query={linkPicker.query}
                    selectedIndex={linkPicker.selectedIndex}
                    notes={currentSpaceNotes.filter((n) => n._id !== activeNote?._id)}
                    tasks={availableTasks}
                    onSelectNote={handleSelectNoteLink}
                    onSelectTask={handleSelectTaskMention}
                    onClose={() => setLinkPicker((prev) => ({ ...prev, visible: false }))}
                  />
                )}

                {/* HIDDEN MEDIA FILE INPUTS */}
                <input
                  type="file"
                  ref={noteAudioInputRef}
                  onChange={handleNoteAudioFileChange}
                  accept="audio/*"
                  className="hidden"
                />
                <input
                  type="file"
                  ref={noteImageInputRef}
                  onChange={handleNoteImageFileChange}
                  accept="image/*"
                  className="hidden"
                />
                <input
                  type="file"
                  ref={noteAttachmentInputRef}
                  onChange={handleNoteAttachmentFileChange}
                  className="hidden"
                />

                {/* LIVE IN-NOTE VOICE MEMO RECORDING INDICATOR */}
                {isRecordingNoteAudio && (
                  <div className="sticky bottom-6 z-40 mx-auto max-w-md p-3.5 rounded-2xl bg-slate-900/95 dark:bg-zinc-800/95 backdrop-blur-md text-white shadow-2xl border border-red-500/30 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-4">
                    <div className="flex items-center gap-2.5">
                      <span className="relative flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                      </span>
                      <span className="text-xs font-bold text-red-300">Recording Voice Note</span>
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-lg bg-black/40 text-red-200">
                        {Math.floor(noteRecordingDuration / 60)}:{(noteRecordingDuration % 60).toString().padStart(2, '0')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={stopNoteAudioRecording}
                        className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 text-white text-xs font-bold shadow-md hover:scale-105 active:scale-95 transition flex items-center gap-1.5"
                      >
                        <Square size={12} className="fill-current" />
                        <span>Stop & Insert</span>
                      </button>
                      <button
                        type="button"
                        onClick={cancelNoteAudioRecording}
                        className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* NOTION-STYLE FLOATING SELECTION BUBBLE TOOLBAR */}
                {canEditNote && selectionBubble.visible && (
                  <div
                    style={{
                      position: 'fixed',
                      left: `${selectionBubble.x}px`,
                      top: `${selectionBubble.y}px`,
                      transform: 'translate(-50%, -100%)',
                    }}
                    onMouseDown={(e) => e.preventDefault()}
                    className="z-50 bg-slate-900/95 dark:bg-zinc-800/95 backdrop-blur-md text-white rounded-2xl shadow-2xl p-1 flex items-center gap-0.5 border border-white/10 animate-fadeIn"
                  >
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => executeCmd('bold')}
                      className="p-1.5 hover:bg-white/20 rounded-xl text-xs font-bold transition"
                      title="Bold (Ctrl+B)"
                    >
                      <Bold size={13} />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => executeCmd('italic')}
                      className="p-1.5 hover:bg-white/20 rounded-xl text-xs font-bold transition"
                      title="Italic (Ctrl+I)"
                    >
                      <Italic size={13} />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => executeCmd('underline')}
                      className="p-1.5 hover:bg-white/20 rounded-xl text-xs font-bold transition"
                      title="Underline (Ctrl+U)"
                    >
                      <Underline size={13} />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => executeCmd('strikeThrough')}
                      className="p-1.5 hover:bg-white/20 rounded-xl text-xs font-bold transition"
                      title="Strikethrough"
                    >
                      <Strikethrough size={13} />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => executeCmd('hiliteColor', '#fef08a')}
                      className="p-1.5 hover:bg-white/20 rounded-xl text-xs font-bold text-amber-400 transition"
                      title="Highlight"
                    >
                      <Highlighter size={13} />
                    </button>
                    <div className="w-px h-3.5 bg-white/20 mx-0.5" />
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => executeCmd('formatBlock', '<h1>')}
                      className="px-1.5 py-0.5 hover:bg-white/20 rounded-lg text-[11px] font-bold transition"
                      title="H1"
                    >
                      H1
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => executeCmd('formatBlock', '<h2>')}
                      className="px-1.5 py-0.5 hover:bg-white/20 rounded-lg text-[11px] font-bold transition"
                      title="H2"
                    >
                      H2
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={insertCodeBlock}
                      className="p-1.5 hover:bg-white/20 rounded-xl text-xs transition"
                      title="Code Block"
                    >
                      <CodeIcon size={13} />
                    </button>
                    <div className="w-px h-3.5 bg-white/20 mx-0.5" />
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={handleConvertSelectionToTask}
                      className="px-2 py-1 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 hover:text-emerald-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                      title="Convert selected text into an interactive Task"
                    >
                      <CheckSquare size={13} />
                      <span>Task</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* INTERACTIVE BANNER CROPPER MODAL (With Size Recommendation & Pan/Zoom) */}
      {cropModalOpen && rawImageSrc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn"
          onClick={() => setCropModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Crop size={18} className="text-indigo-600 dark:text-indigo-400" />
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  {cropTarget?.type === 'note-image' ? 'Crop & Adjust Note Image' : 'Crop & Position Banner'}
                </h3>
              </div>
              <button onClick={() => setCropModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200">
                <X size={18} />
              </button>
            </div>

            {/* Recommendation Prompt Callout */}
            <div className="p-3 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 flex items-center gap-2.5">
              <Info size={16} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
              <p className="text-xs text-indigo-900 dark:text-indigo-200 font-medium">
                {cropTarget?.type === 'note-image' ? (
                  <span>Drag and zoom your image to reposition it within the frame, then click Apply.</span>
                ) : (
                  <span><strong>Recommended Size: 1500 × 500 px (3:1 Aspect Ratio)</strong>. Drag image within the crop box to position it, or use the zoom slider below.</span>
                )}
              </p>
            </div>

            {/* Visual Cropping Window (3:1 Aspect Ratio) */}
            <div
              ref={cropContainerRef}
              onMouseDown={handleCropMouseDown}
              onMouseMove={handleCropMouseMove}
              onMouseUp={handleCropMouseUp}
              onMouseLeave={handleCropMouseUp}
              className="relative w-full h-52 sm:h-60 bg-slate-950 rounded-2xl overflow-hidden cursor-grab active:cursor-grabbing border-2 border-indigo-500 shadow-inner select-none flex items-center justify-center"
            >
              <img
                ref={cropImageRef}
                src={rawImageSrc}
                alt="Crop preview"
                draggable={false}
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  maxWidth: 'none',
                  maxHeight: 'none',
                  transition: isDragging ? 'none' : 'transform 0.05s ease-out',
                }}
                className="pointer-events-none select-none max-w-none origin-center"
              />

              {/* Rule of Thirds Crop Grid Overlay */}
              <div className="absolute inset-0 pointer-events-none border border-white/30 grid grid-cols-3 grid-rows-3">
                <div className="border-r border-b border-white/20" />
                <div className="border-r border-b border-white/20" />
                <div className="border-b border-white/20" />
                <div className="border-r border-b border-white/20" />
                <div className="border-r border-b border-white/20" />
                <div className="border-b border-white/20" />
                <div className="border-r border-white/20" />
                <div className="border-r border-white/20" />
                <div />
              </div>

              {/* Drag Prompt Pill */}
              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/70 backdrop-blur-md text-white text-[10px] font-semibold pointer-events-none">
                ✦ Drag to reposition
              </div>
            </div>

            {/* Zoom Slider & Reset */}
            <div className="flex items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-2 flex-1">
                <ZoomOut size={14} className="text-slate-400" />
                <input
                  type="range"
                  min="1"
                  max="3"
                  step="0.05"
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600 h-1.5 bg-slate-200 dark:bg-zinc-700 rounded-lg cursor-pointer"
                />
                <ZoomIn size={14} className="text-slate-400" />
                <span className="text-xs font-mono text-slate-500 w-10 text-right">{zoom.toFixed(1)}x</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 text-xs font-semibold flex items-center gap-1 transition"
                title="Reset zoom and position"
              >
                <RotateCcw size={12} />
                <span>Reset</span>
              </button>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setCropModalOpen(false)}
                disabled={uploadingCover}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 text-xs font-semibold transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyCroppedBanner}
                disabled={uploadingCover}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm flex items-center gap-2 transition"
              >
                {uploadingCover ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Processing & Uploading...</span>
                  </>
                ) : (
                  <>
                    <Check size={14} />
                    <span>{cropTarget?.type === 'note-image' ? 'Apply Cropped Image' : 'Crop & Set Banner'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE NOTE MODAL */}
      {noteToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn"
          onClick={() => setNoteToDelete(null)}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40">
                <AlertTriangle size={20} />
              </div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">Delete Note?</h3>
            </div>

            <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
              Are you sure you want to permanently delete <strong className="text-slate-900 dark:text-white">"{noteToDelete.title || 'Untitled'}"</strong>? This action cannot be reversed.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setNoteToDelete(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 text-xs font-semibold transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteNote}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-sm transition"
              >
                Delete Note
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RENAME NOTE MODAL */}
      {noteToRename && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn"
          onClick={() => setNoteToRename(null)}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2">
              <FileText size={18} className="text-purple-600 dark:text-purple-400" />
              <h3 className="font-bold text-base text-slate-900 dark:text-white">Rename Note</h3>
            </div>

            <form onSubmit={handleConfirmRenameNote} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">New Note Title</label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={renameTitle}
                  onChange={(e) => setRenameTitle(e.target.value)}
                  placeholder="Enter note title..."
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-purple-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setNoteToRename(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold text-slate-700 dark:text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition shadow-sm"
                >
                  Save Title
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MOVE TO FOLDER MODAL */}
      {noteToMove && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn"
          onClick={() => setNoteToMove(null)}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2">
              <Folder size={18} className="text-purple-600 dark:text-purple-400" />
              <h3 className="font-bold text-base text-slate-900 dark:text-white">Move to Folder</h3>
            </div>

            <form onSubmit={handleConfirmMoveNote} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Target Folder</label>
                <select
                  value={targetMoveFolder}
                  onChange={(e) => setTargetMoveFolder(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-purple-500 cursor-pointer"
                >
                  <option value="">📁 Direct / Unfiled (Root)</option>
                  {customFolders.map((f) => (
                    <option key={f} value={f}>
                      📁 {f}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setNoteToMove(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold text-slate-700 dark:text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition shadow-sm"
                >
                  Confirm Move
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE FOLDER MODAL */}
      {folderToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn"
          onClick={() => setFolderToDelete(null)}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-amber-500">
              <div className="p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40">
                <Folder size={20} />
              </div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                Delete Folder "{folderToDelete}"
              </h3>
            </div>

            {getFolderNoteCount(folderToDelete) > 0 ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                  ⚠️ Folder <strong className="text-slate-900 dark:text-white">{folderToDelete}</strong> contains <strong className="text-slate-900 dark:text-white">{getFolderNoteCount(folderToDelete)} note(s)</strong>. How would you like to handle them?
                </p>

                <div className="space-y-2 pt-1">
                  <button
                    onClick={() => handleConfirmDeleteFolder(false)}
                    className="w-full p-3.5 rounded-2xl border border-slate-200 dark:border-zinc-700 hover:border-indigo-500 bg-slate-50 dark:bg-zinc-800/60 text-left transition group"
                  >
                    <p className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600">
                      Move notes to Unfiled & Delete folder
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                      Your documents will be safely preserved under Direct / Unfiled.
                    </p>
                  </button>

                  <button
                    onClick={() => handleConfirmDeleteFolder(true)}
                    className="w-full p-3.5 rounded-2xl border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-left transition group"
                  >
                    <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                      Delete folder and all {getFolderNoteCount(folderToDelete)} notes
                    </p>
                    <p className="text-[11px] text-rose-500/80 dark:text-rose-400/80 mt-0.5">
                      Permanently wipes both the folder and its documents.
                    </p>
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                This folder is empty. Are you sure you want to remove <strong className="text-slate-900 dark:text-white">"{folderToDelete}"</strong>?
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setFolderToDelete(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 text-xs font-semibold transition"
              >
                Cancel
              </button>
              {getFolderNoteCount(folderToDelete) === 0 && (
                <button
                  type="button"
                  onClick={() => handleConfirmDeleteFolder(false)}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-sm transition"
                >
                  Delete Folder
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CREATE NEW FOLDER MODAL */}
      {showNewFolderModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={() => setShowNewFolderModal(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <FolderPlus size={18} className="text-indigo-600" />
                <h3 className="font-bold text-base text-slate-900 dark:text-white">Create Folder</h3>
              </div>
              <button onClick={() => setShowNewFolderModal(false)} className="text-slate-400">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateFolder} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Folder Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. Sprint Goals, Client Work, Research"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewFolderModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm"
                >
                  Create Folder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TEMPLATES MODAL */}
      {showTemplatesModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={() => setShowTemplatesModal(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-indigo-600" />
                <h3 className="font-bold text-base text-slate-900 dark:text-white">Document Templates</h3>
              </div>
              <button onClick={() => setShowTemplatesModal(false)} className="text-slate-400">
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Pick a starter blueprint to quickly draft your document:
            </p>

            <div className="space-y-2.5">
              {TEMPLATES.map((tpl) => (
                <div
                  key={tpl.name}
                  onClick={() => handleCreateFromTemplate(tpl)}
                  className="p-3.5 rounded-2xl border border-slate-200 dark:border-zinc-800 hover:border-indigo-500 bg-slate-50/60 dark:bg-zinc-800/40 hover:bg-indigo-50/20 transition cursor-pointer flex items-center justify-between group"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{tpl.icon}</span>
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600">
                        {tpl.name}
                      </p>
                      <p className="text-[10px] text-slate-400 dark:text-zinc-500">{tpl.title}</p>
                    </div>
                  </div>
                  <MoveRight size={16} className="text-slate-400 group-hover:text-indigo-600 transition" />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* NOTION-STYLE SHARE & COLLABORATORS MODAL */}
      {showShareModal && activeNote && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn"
          onClick={() => setShowShareModal(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Users size={18} className="text-indigo-600 dark:text-indigo-400" />
                <h3 className="font-bold text-base text-slate-900 dark:text-white truncate max-w-[280px] sm:max-w-[360px]">
                  Share "{activeNote.title || 'Untitled'}"
                </h3>
              </div>
              <button
                onClick={() => setShowShareModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
              >
                <X size={16} />
              </button>
            </div>

            {/* Notion Tab Switcher: Team vs People vs Publish (Web) */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-zinc-800/80 rounded-2xl">
              <button
                type="button"
                onClick={() => setShareTab('team')}
                className={`flex-1 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                  shareTab === 'team'
                    ? 'bg-white dark:bg-zinc-900 text-purple-600 dark:text-purple-400 shadow-2xs'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                }`}
              >
                <Users size={14} />
                <span>Whole Team</span>
                {activeNote.team && (
                  <span className="w-2 h-2 rounded-full bg-purple-500" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setShareTab('people')}
                className={`flex-1 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                  shareTab === 'people'
                    ? 'bg-white dark:bg-zinc-900 text-purple-600 dark:text-purple-400 shadow-2xs'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                }`}
              >
                <UserPlus size={14} />
                <span>Invite People</span>
                {activeNote.collaborators?.length > 0 && (
                  <span className="w-5 h-5 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 text-[10px] font-black flex items-center justify-center">
                    {activeNote.collaborators.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShareTab('web')}
                className={`flex-1 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                  shareTab === 'web'
                    ? 'bg-white dark:bg-zinc-900 text-purple-600 dark:text-purple-400 shadow-2xs'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                }`}
              >
                <Globe size={14} />
                <span>Publish Web</span>
                {activeNote.isPublic && (
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                )}
              </button>
            </div>

            {/* TAB 0: SHARE WITH WHOLE TEAM */}
            {shareTab === 'team' && (
              <div className="space-y-4 pt-1">
                {activeNote.team ? (
                  <div className="p-4 rounded-2xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/80 dark:border-purple-900/50 space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center font-bold text-lg shadow-2xs shrink-0">
                        {activeNote.team.icon || '👥'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-purple-900 dark:text-purple-200">
                            Shared with Entire Team
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-200/60 dark:bg-purple-900/60 text-purple-800 dark:text-purple-300 font-bold truncate">
                            {activeNote.team.name || 'Team Workspace'}
                          </span>
                        </div>
                        <p className="text-[11px] text-purple-700/80 dark:text-purple-300/80 mt-0.5">
                          Every member in this team workspace has collaborative access to view and edit this document.
                        </p>
                      </div>
                    </div>

                    {canShareNote && (
                      <div className="pt-3 border-t border-purple-200/60 dark:border-purple-900/40 flex items-center justify-between">
                        <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                          Want this document private to you only?
                        </span>
                        <button
                          type="button"
                          disabled={sharingTeam}
                          onClick={() => handleShareNoteWithTeam(activeNote._id, null)}
                          className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 text-xs font-bold transition shadow-2xs"
                        >
                          {sharingTeam ? 'Updating...' : 'Move to Personal Space (Make Private)'}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 space-y-3.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <Lock size={15} className="text-amber-500" />
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                          Currently in Personal Space (Private)
                        </h4>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                        This note is private to you. Share it with your team workspace to make it accessible to all team members instantly.
                      </p>
                    </div>

                    {teams.length > 0 ? (
                      <div className="space-y-2 pt-1">
                        <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-300 block">
                          Select Team Workspace to Share With:
                        </label>
                        <div className="flex items-center gap-2">
                          <select
                            value={selectedTeamId || teams[0]._id}
                            onChange={(e) => setSelectedTeamId(e.target.value)}
                            className="flex-1 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-zinc-200 outline-none cursor-pointer"
                          >
                            {teams.map((t) => (
                              <option key={t._id} value={t._id}>
                                {t.icon || '👥'} {t.name}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            disabled={sharingTeam}
                            onClick={() => handleShareNoteWithTeam(activeNote._id, selectedTeamId || teams[0]._id)}
                            className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition shadow-xs flex items-center gap-1.5 shrink-0"
                          >
                            <Users size={13} />
                            <span>{sharingTeam ? 'Sharing...' : 'Share with Whole Team'}</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 text-xs text-amber-800 dark:text-amber-300 space-y-2">
                        <p>You haven't created or joined any team workspace yet.</p>
                        <button
                          type="button"
                          onClick={() => {
                            setShowShareModal(false);
                            navigate('/team/dashboard');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-purple-600 text-white font-bold text-xs inline-flex items-center gap-1 shadow-2xs"
                        >
                          <Plus size={12} /> Set up Team Workspace (Free)
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 1: SHARE WITH PEOPLE & EDIT ACCESS */}
            {shareTab === 'people' && (
              <div className="space-y-4 pt-1">
                {canShareNote ? (
                  <div>
                    <form onSubmit={handleInviteCollaborator} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <div className="flex-1 flex items-center gap-2 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 focus-within:border-indigo-500 transition">
                        <Search size={14} className="text-slate-400 shrink-0" />
                        <input
                          type="email"
                          value={inviteEmail}
                          onChange={(e) => setInviteEmail(e.target.value)}
                          placeholder="Invite collaborator by email..."
                          className="w-full bg-transparent text-xs text-slate-900 dark:text-zinc-100 placeholder-slate-400 outline-none"
                        />
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          value={inviteRole}
                          onChange={(e) => setInviteRole(e.target.value)}
                          className="bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 dark:text-zinc-200 outline-none cursor-pointer"
                        >
                          <option value="edit">Can edit</option>
                          <option value="view">Can view</option>
                          <option value="full">Full access</option>
                        </select>

                        <button
                          type="submit"
                          disabled={!inviteEmail.trim() || inviting}
                          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5 shrink-0"
                        >
                          {inviting ? (
                            <>
                              <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                              <span>Inviting...</span>
                            </>
                          ) : (
                            <>
                              <UserPlus size={13} />
                              <span>Invite</span>
                            </>
                          )}
                        </button>
                      </div>
                    </form>

                    <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400 dark:text-zinc-500 px-1">
                      <Info size={12} className="shrink-0" />
                      <span>
                        <strong>Full access:</strong> can edit & share • <strong>Can edit:</strong> can make changes • <strong>Can view:</strong> read-only
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-700 text-xs text-slate-500 dark:text-zinc-400 flex items-center gap-2">
                    <Lock size={14} className="text-slate-400 shrink-0" />
                    <span>Only document owners or users with full access can invite new collaborators.</span>
                  </div>
                )}

                {/* Collaborators List */}
                <div className="space-y-2 pt-1">
                  <span className="text-[11px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider block">
                    People with access
                  </span>

                  <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1 divide-y divide-slate-100 dark:divide-zinc-800/80">
                    {/* Note Owner Row */}
                    <div className="pt-1.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500 to-amber-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                          {activeNote.ownerInfo?.name ? activeNote.ownerInfo.name.charAt(0).toUpperCase() : 'O'}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {activeNote.ownerInfo?.name || (isOwner ? (currentUser?.name || 'You') : 'Document Owner')}
                            </p>
                            {isOwner && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-bold">
                                You
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 dark:text-zinc-500 truncate">
                            {activeNote.ownerInfo?.email || (isOwner ? (currentUser?.email || '') : '')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-zinc-800 text-[11px] font-bold text-slate-600 dark:text-zinc-300 shrink-0">
                        <Crown size={12} className="text-amber-500" />
                        <span>Owner</span>
                      </div>
                    </div>

                    {/* Collaborators Rows */}
                    {activeNote.collaborators && activeNote.collaborators.length > 0 ? (
                      activeNote.collaborators.map((collab) => {
                        const isCurrentUserRow = collab.email?.toLowerCase() === currentUser?.email?.toLowerCase();
                        const initial = (collab.name || collab.email || 'U').charAt(0).toUpperCase();

                        return (
                          <div key={collab.email} className="pt-2 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-500 to-violet-500 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                                {initial}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                    {collab.name || collab.email.split('@')[0]}
                                  </p>
                                  {isCurrentUserRow && (
                                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-bold">
                                      You
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-400 dark:text-zinc-500 truncate">
                                  {collab.email}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {canShareNote ? (
                                <select
                                  value={collab.role || 'edit'}
                                  onChange={(e) => {
                                    if (e.target.value === 'remove') {
                                      handleRemoveCollaborator(collab.email);
                                    } else {
                                      handleUpdateCollaboratorRole(collab.email, e.target.value);
                                    }
                                  }}
                                  className="bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-zinc-200 outline-none cursor-pointer transition"
                                >
                                  <option value="edit">Can edit</option>
                                  <option value="view">Can view</option>
                                  <option value="full">Full access</option>
                                  <option value="remove">Remove access</option>
                                </select>
                              ) : (
                                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
                                  {collab.role === 'full' ? 'Full access' : collab.role === 'view' ? 'Can view' : 'Can edit'}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="py-4 text-center">
                        <p className="text-xs text-slate-400 dark:text-zinc-500">
                          No collaborators added yet. Invite team members above to start collaborating in real time!
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Copy internal page link */}
                <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between">
                  <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                    Share with anyone who has access
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyInternalLink}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-semibold flex items-center gap-1.5 transition"
                  >
                    {copiedPageLink ? <Check size={13} className="text-emerald-500" /> : <Link2 size={13} />}
                    <span>{copiedPageLink ? 'Link Copied!' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: PUBLISH TO WEB */}
            {shareTab === 'web' && (
              <div className="space-y-4 pt-1">
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700/60">
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">Publish to the Web</p>
                    <p className="text-[10px] text-slate-500 dark:text-zinc-400">
                      Anyone with this link can view this document without signing in
                    </p>
                  </div>
                  <button
                    onClick={handleToggleShare}
                    className={`w-11 h-6 rounded-full transition relative ${
                      activeNote.isPublic ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-zinc-700'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white shadow-md absolute top-1 transition-all ${
                        activeNote.isPublic ? 'left-6' : 'left-1'
                      }`}
                    />
                  </button>
                </div>

                {activeNote.isPublic && (
                  <div className="space-y-3 pt-1">
                    {/* Public Link Permission Selector */}
                    <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700/60 text-xs">
                      <div>
                        <p className="font-bold text-slate-800 dark:text-zinc-200">Shared Link Permissions</p>
                        <p className="text-[10px] text-slate-500 dark:text-zinc-400">
                          {activeNote.publicPermission === 'edit'
                            ? 'Signed-in users with this link can directly edit this document'
                            : 'Users with this link can view the document and duplicate a copy'}
                        </p>
                      </div>
                      <select
                        value={activeNote.publicPermission || 'view'}
                        onChange={async (e) => {
                          const newPerm = e.target.value;
                          try {
                            const res = await api.shareNote(activeNote._id, activeNote.isPublic, newPerm);
                            setNotes((prev) =>
                              prev.map((n) => (n._id === activeNote._id ? { ...n, publicPermission: newPerm } : n))
                            );
                            toast(
                              `Link permission set to: ${
                                newPerm === 'edit' ? 'Anyone with link can edit ✏️' : 'Anyone with link can view 👁️'
                              }`,
                              'success'
                            );
                          } catch (err) {
                            toast('Failed to update permission', 'error');
                          }
                        }}
                        className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-700 dark:text-zinc-300 font-bold outline-none cursor-pointer"
                      >
                        <option value="view">Can view</option>
                        <option value="edit">Can edit</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={publicUrl}
                        className="flex-1 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-slate-700 dark:text-zinc-300 outline-none"
                      />
                      <button
                        onClick={handleCopyLink}
                        className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition shrink-0"
                      >
                        {copiedLink ? <Check size={13} /> : <Copy size={13} />}
                        <span>{copiedLink ? 'Copied' : 'Copy Web Link'}</span>
                      </button>
                    </div>

                    {/* WhatsApp 1-Tap Direct Share */}
                    {(() => {
                      const snippet = (activeNote.content || '')
                        .replace(/<[^>]+>/g, ' ')
                        .replace(/&nbsp;/g, ' ')
                        .replace(/\s+/g, ' ')
                        .trim()
                        .slice(0, 140);
                      const waShareText = `*${activeNote.title || 'Note'}* | Seyal\n${snippet ? snippet + '\n\n' : ''}${publicUrl}`;
                      return (
                        <div className="space-y-3">
                          <a
                            href={`https://api.whatsapp.com/send?text=${encodeURIComponent(waShareText)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition active:scale-95"
                          >
                            <Share2 size={14} />
                            <span>Share Directly to WhatsApp</span>
                          </a>

                          {/* Social Card Preview Mockup */}
                          <div className="p-3 rounded-2xl bg-slate-100 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 space-y-2">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                              Live WhatsApp & Social Preview
                            </div>
                            <div className="rounded-xl overflow-hidden bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-700/60 shadow-2xs">
                              <div className="h-24 bg-gradient-to-tr from-indigo-900 via-slate-900 to-indigo-950 flex items-center justify-center p-3 relative">
                                <div className="flex items-center gap-2 text-white">
                                  <span className="text-2xl">{activeNote.icon || '📝'}</span>
                                  <span className="font-extrabold text-sm tracking-tight truncate max-w-[200px]">
                                    {activeNote.title || 'Untitled'}
                                  </span>
                                </div>
                                <span className="absolute bottom-2 right-2.5 text-[9px] font-black uppercase tracking-wider text-indigo-300/80 bg-indigo-950/80 px-2 py-0.5 rounded-md border border-indigo-700/50">
                                  Seyal
                                </span>
                              </div>
                              <div className="p-2.5 space-y-1">
                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {activeNote.title || 'Untitled'} | Seyal
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                                  {snippet || 'View this Notion-grade document on Seyal — Unified Workspace.'}
                                </p>
                                <p className="text-[10px] font-mono text-slate-400">
                                  seyal-pro.vercel.app
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    <a
                      href={publicUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 font-semibold justify-center pt-1"
                    >
                      <ExternalLink size={12} />
                      <span>Open live published view in new tab</span>
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Global Spotlight Command Palette (Ctrl+K / ⌘K) */}
      {showSpotlight && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm flex items-start justify-center pt-20 px-4 animate-in fade-in duration-150"
          onClick={() => setShowSpotlight(false)}
        >
          <div
            className="w-full max-w-2xl bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-zinc-800 overflow-hidden flex flex-col max-h-[80vh] animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Search Input Bar */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-100 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-900/60">
              <Search size={18} className="text-purple-600 dark:text-purple-400 shrink-0" />
              <input
                ref={spotlightInputRef}
                type="text"
                value={spotlightQuery}
                onChange={(e) => {
                  setSpotlightQuery(e.target.value);
                  setSpotlightIndex(0);
                }}
                onKeyDown={handleSpotlightKeyDown}
                placeholder="Search notes, jump to document, or type to create..."
                className="flex-1 bg-transparent text-sm font-medium text-slate-800 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 outline-none"
              />
              {spotlightQuery && (
                <button
                  type="button"
                  onClick={() => setSpotlightQuery('')}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200"
                >
                  <X size={14} />
                </button>
              )}
              <kbd className="px-2 py-0.5 text-[10px] font-bold text-slate-400 dark:text-zinc-500 bg-slate-200/60 dark:bg-zinc-800 border border-slate-300 dark:border-zinc-700 rounded-md">
                ESC
              </kbd>
            </div>

            {/* Results List */}
            <div className="flex-1 overflow-y-auto p-2 divide-y divide-slate-100 dark:divide-zinc-800/50 max-h-[460px]">
              {spotlightResults.length > 0 ? (
                <div className="space-y-1">
                  <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 flex items-center justify-between">
                    <span>Matching Documents ({spotlightResults.length})</span>
                    <span>Use ↑ ↓ to navigate • ↵ to open</span>
                  </div>
                  {spotlightResults.map((note, idx) => {
                    const isSelected = idx === spotlightIndex;
                    const snippet = getNoteSnippet(note.content, spotlightQuery, note);
                    const isTeam = Boolean(note.team || note.teamId);
                    return (
                      <div
                        key={note._id}
                        onMouseEnter={() => setSpotlightIndex(idx)}
                        onClick={() => {
                          handleOpenNote(note._id);
                          setShowSpotlight(false);
                        }}
                        className={`group flex items-start gap-3 p-3 rounded-xl cursor-pointer transition ${
                          isSelected
                            ? 'bg-purple-50 dark:bg-purple-950/40 border border-purple-200/80 dark:border-purple-800/60'
                            : 'hover:bg-slate-50 dark:hover:bg-zinc-800/60 border border-transparent'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700/80 flex items-center justify-center shrink-0 text-base shadow-xs group-hover:scale-105 transition">
                          {note.icon || '📝'}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-sm font-semibold truncate ${
                                isSelected ? 'text-purple-900 dark:text-purple-200' : 'text-slate-800 dark:text-zinc-200'
                              }`}
                            >
                              {highlightMatch(note.title || 'Untitled', spotlightQuery)}
                            </span>
                            {isTeam ? (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200/60 dark:border-purple-800/50 shrink-0">
                                Team
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400 border border-slate-200/60 dark:border-zinc-700 shrink-0">
                                Private
                              </span>
                            )}
                            {note.folder && (
                              <span className="text-[10px] text-slate-400 dark:text-zinc-500 flex items-center gap-1 shrink-0">
                                <Folder size={10} />
                                {note.folder}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-zinc-400 line-clamp-1 mt-1 font-normal">
                            {highlightMatch(snippet, spotlightQuery)}
                          </p>
                        </div>
                        <div className="shrink-0 self-center">
                          <span
                            className={`text-xs font-semibold px-2 py-1 rounded-lg transition ${
                              isSelected
                                ? 'bg-purple-600 text-white shadow-xs'
                                : 'text-slate-400 dark:text-zinc-500 group-hover:text-purple-600 dark:group-hover:text-purple-400'
                            }`}
                          >
                            Open ↵
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-10 text-center px-4 space-y-3">
                  <p className="text-sm font-bold text-slate-700 dark:text-zinc-300">
                    No documents matching "{spotlightQuery}"
                  </p>
                  <p className="text-xs text-slate-400 dark:text-zinc-500">
                    Press <kbd className="px-1.5 py-0.5 text-[10px] font-bold bg-slate-100 dark:bg-zinc-800 border rounded">Enter</kbd> to immediately create a new note with this title.
                  </p>
                  {spotlightQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        handleCreateNewPageWithTitle(spotlightQuery.trim());
                        setShowSpotlight(false);
                      }}
                      className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition"
                    >
                      <Plus size={13} />
                      <span>Create "{spotlightQuery.trim()}"</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Footer with Keyboard Hints */}
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-zinc-950/60 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-[11px] text-slate-400 dark:text-zinc-500">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded text-[10px] font-bold">↑</kbd>
                  <kbd className="px-1.5 py-0.5 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded text-[10px] font-bold">↓</kbd>
                  <span>Navigate</span>
                </span>
                <span className="flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded text-[10px] font-bold">↵</kbd>
                  <span>Select</span>
                </span>
                <span className="flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded text-[10px] font-bold">ESC</kbd>
                  <span>Dismiss</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearch(spotlightQuery);
                  setShowSpotlight(false);
                }}
                className="text-purple-600 dark:text-purple-400 hover:underline font-semibold"
              >
                View in Workspace Hub →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* FULL VIEW LIGHTBOX MODAL FOR ATTACHMENTS & IMAGES         */}
      {/* ========================================================= */}
      {fullViewModal.isOpen && (() => {
        const currentItem = fullViewModal.items[fullViewModal.currentIndex] || null;
        if (!currentItem) return null;

        return (
          <div
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col justify-between select-none animate-fadeIn transition-all duration-200"
            onClick={closeFullView}
          >
            {/* Top Header Bar */}
            <div
              className="h-16 px-4 sm:px-6 border-b border-white/10 flex items-center justify-between gap-3 bg-black/40 backdrop-blur-lg shrink-0 z-10"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Left: File metadata / title */}
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center font-bold text-sm shrink-0 border border-white/10">
                  {currentItem.type === 'file' ? '📎' : '🖼️'}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white truncate max-w-xs sm:max-w-md md:max-w-xl">
                    {currentItem.title || 'Attachment'}
                  </h3>
                  <p className="text-[11px] text-zinc-400 flex items-center gap-2">
                    <span>{currentItem.type === 'file' ? 'Document / Attachment' : 'Note Image'}</span>
                    {fullViewModal.items.length > 1 && (
                      <>
                        <span>•</span>
                        <span className="text-purple-400 font-bold">
                          {fullViewModal.currentIndex + 1} of {fullViewModal.items.length}
                        </span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              {/* Right: Controls & Actions */}
              <div className="flex items-center gap-1 sm:gap-2">
                {/* Zoom controls for images */}
                {currentItem.type === 'image' && (
                  <div className="flex items-center bg-white/10 rounded-xl p-1 border border-white/10 gap-0.5">
                    <button
                      type="button"
                      onClick={handleFullViewZoomOut}
                      className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-white/15 transition cursor-pointer"
                      title="Zoom Out (-)"
                    >
                      <ZoomOut size={16} />
                    </button>
                    <span
                      onClick={handleFullViewResetZoom}
                      className="px-2 text-xs font-mono font-bold text-zinc-300 hover:text-white cursor-pointer select-none"
                      title="Reset Zoom (0)"
                    >
                      {Math.round(fullViewModal.zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={handleFullViewZoomIn}
                      className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-white/15 transition cursor-pointer"
                      title="Zoom In (+)"
                    >
                      <ZoomIn size={16} />
                    </button>
                    <div className="w-px h-4 bg-white/20 my-auto mx-0.5" />
                    <button
                      type="button"
                      onClick={handleFullViewRotate}
                      className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-white/15 transition cursor-pointer"
                      title="Rotate 90° (R)"
                    >
                      <RotateCw size={16} />
                    </button>
                  </div>
                )}

                {/* Copy Link */}
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(currentItem.url);
                    toast('Asset link copied! 📋', 'success');
                  }}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-zinc-300 hover:text-white transition border border-white/10 cursor-pointer"
                  title="Copy Link"
                >
                  <Copy size={16} />
                </button>

                {/* Open Raw in New Tab */}
                <a
                  href={currentItem.url}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-zinc-300 hover:text-white transition border border-white/10 cursor-pointer"
                  title="Open in New Tab"
                >
                  <ExternalLink size={16} />
                </a>

                {/* Download Button */}
                <a
                  href={currentItem.url}
                  download={currentItem.title || 'attachment'}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold transition shadow-sm flex items-center gap-1.5 text-xs px-3 cursor-pointer"
                  title="Download File"
                >
                  <Download size={14} />
                  <span className="hidden sm:inline">Download</span>
                </a>

                {/* Close Button */}
                <button
                  type="button"
                  onClick={closeFullView}
                  className="p-2 rounded-xl bg-white/10 hover:bg-rose-600 text-zinc-300 hover:text-white transition border border-white/10 ml-1 cursor-pointer"
                  title="Close (Esc)"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Center Viewport */}
            <div
              className="flex-1 relative overflow-hidden flex items-center justify-center p-4 sm:p-8"
              onWheel={currentItem.type === 'image' ? handleFullViewWheel : undefined}
              onMouseDown={currentItem.type === 'image' ? handleFullViewMouseDown : undefined}
              onMouseMove={currentItem.type === 'image' ? handleFullViewMouseMove : undefined}
              onMouseUp={currentItem.type === 'image' ? handleFullViewMouseUp : undefined}
              style={{ cursor: fullViewModal.zoom > 1 ? (isFullViewDragging ? 'grabbing' : 'grab') : 'default' }}
              onClick={(e) => {
                if (e.target === e.currentTarget) closeFullView();
              }}
            >
              {/* Prev Arrow */}
              {fullViewModal.items.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    prevFullViewItem();
                  }}
                  className="absolute left-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-md border border-white/10 shadow-xl transition active:scale-95 cursor-pointer"
                  title="Previous (←)"
                >
                  <ChevronLeft size={22} />
                </button>
              )}

              {/* Next Arrow */}
              {fullViewModal.items.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    nextFullViewItem();
                  }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-md border border-white/10 shadow-xl transition active:scale-95 cursor-pointer"
                  title="Next (→)"
                >
                  <ChevronRight size={22} />
                </button>
              )}

              {/* Media Display */}
              {currentItem.type === 'image' ? (
                <img
                  src={currentItem.url}
                  alt={currentItem.title || 'Full View'}
                  className="max-h-[85vh] max-w-[90vw] object-contain rounded-xl shadow-2xl transition-transform duration-100 ease-out select-none pointer-events-auto"
                  style={{
                    transform: `translate(${fullViewModal.pan.x}px, ${fullViewModal.pan.y}px) scale(${fullViewModal.zoom}) rotate(${fullViewModal.rotation}deg)`,
                  }}
                  draggable={false}
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                /* PDF / Document Embed Viewer */
                <div
                  className="w-full max-w-4xl h-[82vh] bg-zinc-900 rounded-3xl border border-white/10 shadow-2xl overflow-hidden flex flex-col pointer-events-auto"
                  onClick={(e) => e.stopPropagation()}
                >
                  {currentItem.url?.toLowerCase().endsWith('.pdf') || currentItem.fileType?.includes('pdf') ? (
                    <iframe
                      src={currentItem.url}
                      title={currentItem.title}
                      className="w-full h-full border-none rounded-3xl bg-white"
                    />
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
                      <div className="w-20 h-20 rounded-3xl bg-purple-500/20 text-purple-400 border border-purple-500/30 flex items-center justify-center text-3xl font-bold">
                        📄
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-lg font-bold text-white">{currentItem.title}</h4>
                        <p className="text-xs text-zinc-400">
                          {currentItem.fileType || 'Document'} • Ready to view or download
                        </p>
                      </div>
                      <div className="flex items-center gap-3 pt-2">
                        <a
                          href={currentItem.url}
                          target="_blank"
                          rel="noreferrer"
                          className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-lg transition flex items-center gap-2 cursor-pointer"
                        >
                          <ExternalLink size={14} />
                          <span>Open in Browser</span>
                        </a>
                        <a
                          href={currentItem.url}
                          download={currentItem.title || 'attachment'}
                          className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition border border-white/10 flex items-center gap-2 cursor-pointer"
                        >
                          <Download size={14} />
                          <span>Download</span>
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Footer Bar */}
            <div
              className="h-12 px-6 flex items-center justify-between text-xs text-zinc-400 bg-black/40 backdrop-blur-lg border-t border-white/10 shrink-0 z-10"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3">
                <span>Use arrow keys <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[10px] text-zinc-300">←</kbd> <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[10px] text-zinc-300">→</kbd> to cycle</span>
                <span>•</span>
                <span><kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[10px] text-zinc-300">Esc</kbd> to close</span>
              </div>

              <div className="flex items-center gap-3">
                {currentItem.type === 'image' && (
                  <span>Scroll wheel to zoom • Drag to pan</span>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
