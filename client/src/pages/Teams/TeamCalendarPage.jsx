import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  Plus,
  Clock,
  CheckCircle2,
  AlertCircle,
  X,
  Users,
  Shield,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Video,
  Building,
  FileText,
  Download,
  ExternalLink,
  HelpCircle,
  XCircle,
  Grid,
  List,
  Columns,
  Square,
  Search,
  Filter,
  Trash2,
  CheckSquare,
  Copy,
  Check,
} from 'lucide-react';
import { api } from '../../api';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const HOURS = Array.from({ length: 15 }, (_, i) => i + 7); // 7:00 AM to 9:00 PM

const pad = (n) => String(n).padStart(2, '0');
const toLocalDateStr = (d) => {
  if (!d) return '';
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return '';
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
};

export const TeamCalendarPage = () => {
  const { activeTeam, activeTeamId } = useWorkspace();
  const { toast } = useNotification();
  const navigate = useNavigate();

  // Navigation & View Mode
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState('month'); // 'month' | 'week' | 'day' | 'agenda'
  const [showSidebar, setShowSidebar] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTypes, setActiveTypes] = useState(['online', 'offline', 'general', 'task']);
  const [nowTime, setNowTime] = useState(new Date());

  // Data
  const [events, setEvents] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  // Selected Event Details Modal
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // New Event Modal
  const [showEventModal, setShowEventModal] = useState(false);
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [category, setCategory] = useState('Team Meeting');
  const [color, setColor] = useState('#06b6d4');
  const [location, setLocation] = useState('');
  const [creating, setCreating] = useState(false);

  // Connected Team Meeting State (Online & In-Person)
  const [meetingType, setMeetingType] = useState('online'); // 'online' | 'offline' | 'none'
  const [meetingUrl, setMeetingUrl] = useState('');
  const [roomLocation, setRoomLocation] = useState('Main Conference Room (Floor 2 - 12 seats, Projector)');
  const [agenda, setAgenda] = useState('');
  const [selectedAttendees, setSelectedAttendees] = useState([]);
  const [autoCreateNote, setAutoCreateNote] = useState(true);

  // Keep live time hairline accurate every minute
  useEffect(() => {
    const timer = setInterval(() => setNowTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Fetch Team Events and Team Tasks (isolated to activeTeamId)
  const fetchCalendar = async () => {
    if (!activeTeamId) return;
    try {
      setLoading(true);
      const [eventsRes, tasksRes] = await Promise.all([
        api.getEvents({ teamId: activeTeamId }),
        api.getTeamTasks(activeTeamId),
      ]);
      setEvents(eventsRes.data || []);
      setTasks(tasksRes.data || []);
    } catch (err) {
      toast('Failed to load team calendar', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCalendar();
  }, [activeTeamId]);

  // Keyboard escape listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (showEventModal) setShowEventModal(false);
        if (selectedEvent) setSelectedEvent(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showEventModal, selectedEvent]);

  // Combine team events and task deadlines
  const deadlineEvents = useMemo(() => {
    return tasks
      .filter((t) => t.deadline)
      .map((t) => ({
        _id: `task-${t._id}`,
        taskId: t._id,
        title: `Deadline: ${t.title}`,
        startDate: t.deadline,
        endDate: t.deadline,
        category: 'Task Milestone',
        color: t.priority === 'urgent' ? '#ef4444' : '#f59e0b',
        isTask: true,
        priority: t.priority,
        status: t.status,
        meetingType: 'task',
        assignee: t.assignedTo?.name || t.assignedTo?.email || 'Unassigned',
      }));
  }, [tasks]);

  const allCalendarItems = useMemo(() => {
    return [...events, ...deadlineEvents].sort(
      (a, b) => new Date(a.startDate) - new Date(b.startDate)
    );
  }, [events, deadlineEvents]);

  // Filter items by type and search query
  const filteredItems = useMemo(() => {
    return allCalendarItems.filter((item) => {
      // Type filtering
      const itemType = item.isTask ? 'task' : (item.meetingType === 'offline' ? 'offline' : item.meetingType === 'none' ? 'general' : 'online');
      if (!activeTypes.includes(itemType)) return false;

      // Search query
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const matchTitle = item.title?.toLowerCase().includes(q);
      const matchLoc = (item.roomLocation || item.location || '').toLowerCase().includes(q);
      const matchCategory = (item.category || '').toLowerCase().includes(q);
      const matchAssignee = (item.assignee || '').toLowerCase().includes(q);
      const matchAttendee = (item.attendees || []).some((a) => (a.name || a.email || '').toLowerCase().includes(q));

      return matchTitle || matchLoc || matchCategory || matchAssignee || matchAttendee;
    });
  }, [allCalendarItems, activeTypes, searchQuery]);

  // Calendar Math for Month View
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthDays = useMemo(() => {
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 = Sunday
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();
    const todayStr = toLocalDateStr(new Date());

    const days = [];

    // Previous month padding
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dNum = daysInPrevMonth - i;
      const prevDate = new Date(year, month - 1, dNum);
      const dateStr = toLocalDateStr(prevDate);
      days.push({
        day: dNum,
        isCurrentMonth: false,
        dateStr,
        isToday: dateStr === todayStr,
        date: prevDate,
      });
    }

    // Current month days
    for (let i = 1; i <= daysInMonth; i++) {
      const curDate = new Date(year, month, i);
      const dateStr = toLocalDateStr(curDate);
      days.push({
        day: i,
        isCurrentMonth: true,
        dateStr,
        isToday: dateStr === todayStr,
        date: curDate,
      });
    }

    // Next month padding to fill a complete 7-column grid
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const nextDate = new Date(year, month + 1, i);
      const dateStr = toLocalDateStr(nextDate);
      days.push({
        day: i,
        isCurrentMonth: false,
        dateStr,
        isToday: dateStr === todayStr,
        date: nextDate,
      });
    }

    return days;
  }, [year, month]);

  // Week View Days array (Sunday to Saturday around currentDate)
  const weekDays = useMemo(() => {
    const curr = new Date(currentDate);
    const dayOfWeek = curr.getDay();
    const first = curr.getDate() - dayOfWeek;
    const todayStr = toLocalDateStr(new Date());
    const week = [];

    for (let i = 0; i < 7; i++) {
      const d = new Date(curr.getFullYear(), curr.getMonth(), first + i);
      const dateStr = toLocalDateStr(d);
      week.push({
        date: d,
        dateStr,
        dayName: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i],
        dayNum: d.getDate(),
        isToday: dateStr === todayStr,
      });
    }
    return week;
  }, [currentDate]);

  // Mini Calendar for Sidebar
  const miniCalendarDays = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const prevTotal = new Date(year, month, 0).getDate();
    const todayStr = toLocalDateStr(new Date());
    const curDateStr = toLocalDateStr(currentDate);

    const result = [];
    for (let i = firstDay - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevTotal - i);
      result.push({ day: prevTotal - i, isCurrentMonth: false, dateStr: toLocalDateStr(d), date: d });
    }
    for (let i = 1; i <= totalDays; i++) {
      const d = new Date(year, month, i);
      const dateStr = toLocalDateStr(d);
      result.push({
        day: i,
        isCurrentMonth: true,
        dateStr,
        isToday: dateStr === todayStr,
        isSelected: dateStr === curDateStr,
        date: d,
      });
    }
    return result;
  }, [year, month, currentDate]);

  // Navigation Handlers
  const handlePrev = () => {
    sounds.playClick();
    if (viewMode === 'month') {
      setCurrentDate(new Date(year, month - 1, 1));
    } else if (viewMode === 'week') {
      const d = new Date(currentDate);
      d.setDate(d.getDate() - 7);
      setCurrentDate(d);
    } else if (viewMode === 'day') {
      const d = new Date(currentDate);
      d.setDate(d.getDate() - 1);
      setCurrentDate(d);
    }
  };

  const handleNext = () => {
    sounds.playClick();
    if (viewMode === 'month') {
      setCurrentDate(new Date(year, month + 1, 1));
    } else if (viewMode === 'week') {
      const d = new Date(currentDate);
      d.setDate(d.getDate() + 7);
      setCurrentDate(d);
    } else if (viewMode === 'day') {
      const d = new Date(currentDate);
      d.setDate(d.getDate() + 1);
      setCurrentDate(d);
    }
  };

  const handleToday = () => {
    sounds.playClick();
    setCurrentDate(new Date());
  };

  // Header Title
  const headerTitle = useMemo(() => {
    if (viewMode === 'month') {
      return `${MONTH_NAMES[month]} ${year}`;
    }
    if (viewMode === 'week') {
      const start = weekDays[0].date;
      const end = weekDays[6].date;
      const sMonth = MONTH_NAMES[start.getMonth()].slice(0, 3);
      const eMonth = MONTH_NAMES[end.getMonth()].slice(0, 3);
      return `${sMonth} ${start.getDate()} – ${sMonth === eMonth ? '' : eMonth + ' '}${end.getDate()}, ${end.getFullYear()}`;
    }
    if (viewMode === 'day') {
      return currentDate.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    }
    return `Team Agenda • ${filteredItems.length} Items`;
  }, [viewMode, currentDate, month, year, weekDays, filteredItems.length]);

  // Open Schedule Modal with defaults
  const openScheduleModal = (mode = 'online', prefillDate = null) => {
    sounds.playClick();
    setMeetingType(mode);
    setCategory('Team Meeting');
    setColor(mode === 'online' ? '#06b6d4' : mode === 'offline' ? '#f59e0b' : '#6366f1');

    let start = new Date();
    if (prefillDate) {
      const parsed = new Date(prefillDate);
      if (!isNaN(parsed.getTime())) start = parsed;
    } else {
      start.setMinutes(0, 0, 0);
      start.setHours(start.getHours() + 1);
    }

    const pad = (n) => String(n).padStart(2, '0');
    const startStr = `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}T${pad(start.getHours())}:${pad(start.getMinutes())}`;
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const endStr = `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}T${pad(end.getHours())}:${pad(end.getMinutes())}`;

    setStartDate(startStr);
    setEndDate(endStr);

    if (mode === 'online') {
      const code = Math.random().toString(36).substring(2, 9);
      setMeetingUrl(`https://meet.jit.si/seyal-team-${code}`);
    }

    // Pre-populate all active team members
    const members = (activeTeam?.members || []).map((m) => ({
      userId: m.user || m._id || m.email,
      name: m.name || m.email.split('@')[0],
      email: m.email,
      rsvp: 'pending',
    }));
    setSelectedAttendees(members);
    setShowEventModal(true);
  };

  const generateJitsiRoom = () => {
    sounds.playClick();
    const code = Math.random().toString(36).substring(2, 9);
    setMeetingUrl(`https://meet.jit.si/seyal-team-${code}`);
    toast('Generated private encrypted video room! 📹', 'success');
  };

  const handleCopyLink = (url) => {
    if (!url) return;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    toast('Meeting link copied to clipboard! 📋', 'success');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const generateIcsFile = (ev) => {
    sounds.playClick();
    const pad = (n) => String(n).padStart(2, '0');
    const toIcsDate = (d) => {
      const dt = new Date(d);
      return `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}${pad(dt.getUTCMinutes())}00Z`;
    };

    const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Seyal Productivity Suite//Team Meeting//EN
CALSCALE:GREGORIAN
METHOD:REQUEST
BEGIN:VEVENT
UID:${ev._id || Date.now()}@seyal.app
DTSTAMP:${toIcsDate(new Date())}
DTSTART:${toIcsDate(ev.startDate)}
DTEND:${toIcsDate(ev.endDate || ev.startDate)}
SUMMARY:${ev.title}
DESCRIPTION:${(ev.description || '') + (ev.meetingUrl ? `\\nJoin Video: ${ev.meetingUrl}` : '')}
LOCATION:${ev.meetingType === 'online' ? ev.meetingUrl : (ev.roomLocation || ev.location || '')}
STATUS:CONFIRMED
END:VEVENT
END:VCALENDAR`;

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(ev.title || 'Meeting').replace(/[^a-zA-Z0-9]/g, '_')}.ics`;
    link.click();
    URL.revokeObjectURL(url);
    toast('Downloaded calendar file (.ics)! 📅', 'success');
  };

  const handleRsvp = async (eventId, rsvpStatus) => {
    sounds.playClick();
    try {
      const res = await api.rsvpEvent(eventId, rsvpStatus);
      setEvents((prev) => prev.map((e) => (e._id === eventId ? res.data : e)));
      if (selectedEvent && selectedEvent._id === eventId) {
        setSelectedEvent(res.data);
      }
      sounds.playSuccess();
      toast(`RSVP updated: ${rsvpStatus.toUpperCase()}! 👍`, 'success');
    } catch (err) {
      toast('Failed to update RSVP', 'error');
    }
  };

  const handleCreateMeetingNote = async (event) => {
    sounds.playClick();
    try {
      const dateStr = new Date(event.startDate).toLocaleDateString([], { dateStyle: 'full' });
      const timeStr = `${new Date(event.startDate).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} - ${new Date(event.endDate).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;

      const content = `<h2>📅 Team Meeting: ${event.title}</h2>
<p><strong>Format:</strong> ${event.meetingType === 'online' ? `🌐 Online Video: <a href="${event.meetingUrl}" target="_blank">${event.meetingUrl}</a>` : `📍 Room: ${event.roomLocation || event.location}`}</p>
<p><strong>Date & Time:</strong> ${dateStr} • ${timeStr}</p>
<hr/>
<h3>📋 Objectives & Agenda</h3>
<p>Key topics reviewed during this meeting.</p>
<br/>
<h3>📝 Discussion & Key Decisions</h3>
<p>Document decisions, notes, and takeaways here...</p>
<br/>
<h3>☑️ Action Items</h3>
<p>[ ] Follow up on team deliverables</p>`;

      const res = await api.createNote({
        title: `Meeting: ${event.title}`,
        content,
        category: 'Meetings',
        tags: ['team', 'meeting', event.meetingType || 'general'],
      });

      if (res.data?._id) {
        await api.updateEvent(event._id, { noteId: res.data._id });
        setEvents((prev) =>
          prev.map((e) => (e._id === event._id ? { ...e, noteId: res.data._id } : e))
        );
        if (selectedEvent && selectedEvent._id === event._id) {
          setSelectedEvent((prev) => ({ ...prev, noteId: res.data._id }));
        }
        toast('Meeting note created! Opening in Notes... 📝', 'success');
        navigate(`/notes?id=${res.data._id}`);
      }
    } catch (err) {
      toast('Failed to create meeting note', 'error');
    }
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    if (!title.trim() || !startDate) return;

    setCreating(true);
    try {
      const payload = {
        title: title.trim(),
        startDate,
        endDate: endDate || startDate,
        category: category || (meetingType !== 'none' ? 'Team Meeting' : 'General'),
        color: color || (meetingType === 'online' ? '#06b6d4' : meetingType === 'offline' ? '#f59e0b' : '#6366f1'),
        location: meetingType === 'offline' ? roomLocation : location,
        teamId: activeTeamId,
        meetingType,
        meetingUrl: meetingType === 'online' ? meetingUrl : '',
        roomLocation: meetingType === 'offline' ? roomLocation : '',
        agenda: agenda ? agenda.split('\n').map((a) => a.trim()).filter(Boolean) : [],
        attendees: selectedAttendees,
      };

      const res = await api.createEvent(payload);
      let createdEvent = res.data;

      // Collaborative meeting note creation
      if (autoCreateNote && meetingType !== 'none') {
        try {
          const dateStr = new Date(startDate).toLocaleDateString([], { dateStyle: 'full' });
          const timeStr = `${new Date(startDate).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
          const attendeeNames = (selectedAttendees || []).map((a) => a.name).join(', ') || 'Team';
          const agendaList = agenda
            ? agenda
                .split('\n')
                .filter(Boolean)
                .map((a) => `<p>• ${a.trim()}</p>`)
                .join('')
            : '<p>• Align on team deliverables</p>';

          const noteRes = await api.createNote({
            title: `Meeting: ${title}`,
            content: `<h2>📅 Team Meeting: ${title}</h2>
<p><strong>Format:</strong> ${meetingType === 'online' ? `🌐 Online Video: <a href="${meetingUrl}" target="_blank">${meetingUrl}</a>` : `📍 In-Person Room: ${roomLocation}`}</p>
<p><strong>Date & Time:</strong> ${dateStr} • ${timeStr}</p>
<p><strong>Attendees:</strong> ${attendeeNames}</p>
<hr/>
<h3>📋 Agenda</h3>
${agendaList}
<br/>
<h3>📝 Notes & Decisions</h3>
<p>Record notes and action items...</p>`,
            category: 'Meetings',
            tags: ['team', 'meeting', meetingType],
          });

          if (noteRes.data?._id) {
            await api.updateEvent(createdEvent._id, { noteId: noteRes.data._id });
          }
        } catch (noteErr) {
          console.warn('Note skipped:', noteErr);
        }
      }

      sounds.playSuccess();
      toast(
        meetingType === 'online'
          ? 'Online meeting scheduled with video link! 📹'
          : meetingType === 'offline'
          ? 'In-person meeting scheduled & room reserved! 📍'
          : 'Team event scheduled! 📅',
        'success'
      );
      setTitle('');
      setLocation('');
      setMeetingUrl('');
      setAgenda('');
      setShowEventModal(false);
      fetchCalendar();
    } catch (err) {
      toast(err.message || 'Failed to create event', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteEvent = async (id) => {
    sounds.playClick();
    try {
      await api.deleteEvent(id);
      setEvents((prev) => prev.filter((ev) => ev._id !== id));
      if (selectedEvent && selectedEvent._id === id) {
        setSelectedEvent(null);
      }
      toast('Event removed', 'info');
    } catch (err) {
      toast('Failed to delete event', 'error');
    }
  };

  const toggleTypeFilter = (typeKey) => {
    sounds.playClick();
    setActiveTypes((prev) =>
      prev.includes(typeKey) ? prev.filter((t) => t !== typeKey) : [...prev, typeKey]
    );
  };

  const formatTimeSpan = (start, end) => {
    try {
      const s = new Date(start);
      const sTime = s.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      if (!end) return sTime;
      const e = new Date(end);
      const eTime = e.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      return `${sTime} – ${eTime}`;
    } catch {
      return '';
    }
  };

  return (
    <div className="space-y-4 pb-12">
      {/* 1. TOP GOOGLE CALENDAR CONTROL TOOLBAR */}
      <div className="p-4 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors">
        {/* Left: Sidebar Toggle, Today, Prev/Next, and Title */}
        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => {
              sounds.playClick();
              setShowSidebar(!showSidebar);
            }}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
            title="Toggle Calendar Sidebar"
          >
            <Filter size={18} />
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={handleToday}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 border border-slate-200 dark:border-zinc-700 transition"
            >
              Today
            </button>
            <div className="flex items-center bg-slate-100 dark:bg-zinc-800 rounded-xl border border-slate-200 dark:border-zinc-700 overflow-hidden">
              <button
                onClick={handlePrev}
                className="p-1.5 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 transition"
                title="Previous"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                onClick={handleNext}
                className="p-1.5 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 transition"
                title="Next"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
              {headerTitle}
            </h2>
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/60">
              🏢 {activeTeam?.name || 'Team Workspace'}
            </span>
          </div>
        </div>

        {/* Right: Quick Search, View Mode Switcher, and Schedule Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Quick Search */}
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search team calendar..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-36 sm:w-48 pl-8 pr-3 py-1.5 bg-slate-100 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs text-slate-900 dark:text-zinc-100 placeholder-slate-400 outline-none focus:w-56 transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                ✕
              </button>
            )}
          </div>

          {/* View Switcher Pills */}
          <div className="p-1 rounded-2xl bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center gap-0.5 text-xs font-bold">
            {[
              { id: 'month', label: 'Month', icon: Grid },
              { id: 'week', label: 'Week', icon: Columns },
              { id: 'day', label: 'Day', icon: Square },
              { id: 'agenda', label: 'Agenda', icon: List },
            ].map((v) => {
              const Icon = v.icon;
              const isSelected = viewMode === v.id;
              return (
                <button
                  key={v.id}
                  onClick={() => {
                    sounds.playClick();
                    setViewMode(v.id);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition ${
                    isSelected
                      ? 'bg-white dark:bg-zinc-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon size={13} />
                  <span className="hidden sm:inline">{v.label}</span>
                </button>
              );
            })}
          </div>

          {/* Quick Schedule Buttons */}
          <button
            type="button"
            onClick={() => openScheduleModal('online')}
            className="px-3.5 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5"
            title="Schedule an instant encrypted WebRTC video meeting"
          >
            <Video size={13} />
            <span className="hidden md:inline">Schedule Video</span>
          </button>

          <button
            type="button"
            onClick={() => openScheduleModal('offline')}
            className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5"
            title="Book a physical conference room"
          >
            <Building size={13} />
            <span className="hidden md:inline">Book Room</span>
          </button>

          <button
            type="button"
            onClick={() => openScheduleModal('none')}
            className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5 group"
          >
            <Plus size={14} className="group-hover:rotate-90 transition-transform duration-200" />
            <span>Event</span>
          </button>
        </div>
      </div>

      {/* 2. MAIN CALENDAR BODY (SIDEBAR + CALENDAR CANVAS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT SIDEBAR: MINI CALENDAR, LEGEND & TASK MILESTONES */}
        {showSidebar && (
          <aside className="lg:col-span-3 space-y-4 animate-fadeIn">
            {/* Quick Action FABs */}
            <div className="p-4 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
              <button
                onClick={() => openScheduleModal('online')}
                className="w-full py-2.5 px-4 rounded-2xl bg-cyan-600 hover:bg-cyan-500 text-white shadow-sm flex items-center justify-center gap-2.5 text-xs font-bold transition group"
              >
                <Video size={14} />
                <span>Schedule Video Call</span>
              </button>

              {/* Mini Month Calendar */}
              <div>
                <div className="flex items-center justify-between mb-2 px-1">
                  <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                    {MONTH_NAMES[month]} {year}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={handlePrev}
                      className="p-1 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-lg text-slate-500"
                    >
                      <ChevronLeft size={13} />
                    </button>
                    <button
                      onClick={handleNext}
                      className="p-1 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-lg text-slate-500"
                    >
                      <ChevronRight size={13} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 text-center text-[10px] font-bold text-slate-400 mb-1">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                    <div key={i}>{d}</div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-xs">
                  {miniCalendarDays.map((item, idx) => {
                    const hasItems = allCalendarItems.some(
                      (ev) => toLocalDateStr(ev.startDate) === item.dateStr
                    );
                    return (
                      <button
                        key={idx}
                        onClick={() => {
                          sounds.playClick();
                          setCurrentDate(item.date);
                          if (viewMode === 'agenda') setViewMode('month');
                        }}
                        className={`h-7 w-7 mx-auto rounded-full flex flex-col items-center justify-center text-[11px] font-semibold transition relative ${
                          item.isSelected
                            ? 'bg-indigo-600 text-white font-bold shadow-xs'
                            : item.isToday
                            ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-bold'
                            : item.isCurrentMonth
                            ? 'text-slate-800 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800'
                            : 'text-slate-300 dark:text-zinc-700'
                        }`}
                      >
                        <span>{item.day}</span>
                        {hasItems && (
                          <span className={`w-1 h-1 rounded-full ${item.isSelected ? 'bg-white' : 'bg-indigo-500'}`} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Type / Legend Filter */}
              <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 space-y-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block px-1">
                  Filter Schedule
                </span>
                <div className="space-y-1.5">
                  {[
                    { key: 'online', label: 'Online Video Calls', color: '#06b6d4', icon: Video },
                    { key: 'offline', label: 'In-Person Room Syncs', color: '#f59e0b', icon: Building },
                    { key: 'general', label: 'Team Events', color: '#6366f1', icon: CalendarIcon },
                    { key: 'task', label: 'Task Milestones', color: '#ef4444', icon: CheckSquare },
                  ].map((cat) => {
                    const isActive = activeTypes.includes(cat.key);
                    const count = allCalendarItems.filter((item) => {
                      if (item.isTask) return cat.key === 'task';
                      if (item.meetingType === 'online') return cat.key === 'online';
                      if (item.meetingType === 'offline') return cat.key === 'offline';
                      return cat.key === 'general';
                    }).length;
                    const Icon = cat.icon;

                    return (
                      <button
                        key={cat.key}
                        onClick={() => toggleTypeFilter(cat.key)}
                        className={`w-full flex items-center justify-between p-2 rounded-xl text-xs font-semibold transition ${
                          isActive
                            ? 'bg-slate-50 dark:bg-zinc-800/80 text-slate-800 dark:text-zinc-200'
                            : 'text-slate-400 dark:text-zinc-600 opacity-60 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: cat.color }}
                          />
                          <Icon size={13} style={{ color: cat.color }} />
                          <span className="truncate">{cat.label}</span>
                        </div>
                        <span className="text-[10px] font-bold text-slate-400">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Synchronized Deliverables & Deadlines */}
            <div className="p-4 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                  <CheckSquare size={13} />
                  <span>Sprint Deadlines ({deadlineEvents.length})</span>
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/todos')}
                  className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline"
                >
                  Board →
                </button>
              </div>

              {deadlineEvents.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No tasks with due dates in sprint.</p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                  {deadlineEvents.slice(0, 8).map((task) => (
                    <div
                      key={task._id}
                      onClick={() => setSelectedEvent(task)}
                      className="p-2 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-700/60 text-xs hover:border-rose-300 dark:hover:border-rose-700 cursor-pointer transition space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800 dark:text-zinc-200 truncate">
                          {task.title.replace('Deadline: ', '')}
                        </span>
                        <span
                          className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${
                            task.priority === 'urgent'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {task.priority || 'normal'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>👤 {task.assignee}</span>
                        <span>{new Date(task.startDate).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        )}

        {/* MAIN CANVAS: CALENDAR VIEW */}
        <main className={`${showSidebar ? 'lg:col-span-9' : 'lg:col-span-12'} transition-all`}>
          {/* VIEW 1: MONTH GRID VIEW */}
          {viewMode === 'month' && (
            <div className="rounded-3xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm overflow-hidden transition-colors">
              {/* Day column headers */}
              <div className="grid grid-cols-7 border-b border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 text-center py-2.5 text-xs font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-wider">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>

              {/* Month Cells */}
              <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-zinc-800">
                {monthDays.map((item, index) => {
                  const dayItems = filteredItems.filter((e) => {
                    const eDate = toLocalDateStr(e.startDate);
                    return eDate === item.dateStr;
                  });

                  return (
                    <div
                      key={index}
                      onClick={() => openScheduleModal('online', `${item.dateStr}T10:00`)}
                      className={`min-h-[115px] p-2 transition cursor-pointer flex flex-col justify-between ${
                        item.isCurrentMonth
                          ? 'bg-white dark:bg-zinc-900 hover:bg-slate-50/80 dark:hover:bg-zinc-800/40'
                          : 'bg-slate-50/40 dark:bg-zinc-950/30 opacity-40 hover:opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${
                            item.isToday
                              ? 'bg-indigo-600 text-white font-bold shadow-xs'
                              : item.isCurrentMonth
                              ? 'text-slate-800 dark:text-zinc-200'
                              : 'text-slate-400 dark:text-zinc-600'
                          }`}
                        >
                          {item.day}
                        </span>
                        {dayItems.length > 0 && (
                          <span className="text-[10px] font-bold text-slate-400">
                            {dayItems.length}
                          </span>
                        )}
                      </div>

                      {/* Event Chips */}
                      <div className="space-y-1 mt-1 overflow-hidden">
                        {dayItems.slice(0, 3).map((ev) => {
                          const isOnline = ev.meetingType === 'online';
                          const isOffline = ev.meetingType === 'offline';
                          const isTask = ev.isTask;

                          const chipBg = isTask
                            ? 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/50 dark:border-rose-800/80 dark:text-rose-200'
                            : isOnline
                            ? 'bg-cyan-50 border-cyan-200 text-cyan-800 dark:bg-cyan-950/50 dark:border-cyan-800/80 dark:text-cyan-200'
                            : isOffline
                            ? 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/50 dark:border-amber-800/80 dark:text-amber-200'
                            : 'bg-indigo-50 border-indigo-200 text-indigo-800 dark:bg-indigo-950/50 dark:border-indigo-800/80 dark:text-indigo-200';

                          return (
                            <div
                              key={ev._id}
                              onClick={(e) => {
                                e.stopPropagation();
                                sounds.playClick();
                                setSelectedEvent(ev);
                              }}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold truncate border shadow-2xs hover:scale-102 transition flex items-center gap-1 ${chipBg}`}
                              title={`${ev.title} (${new Date(ev.startDate).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })})`}
                            >
                              {isOnline && <Video size={10} className="shrink-0" />}
                              {isOffline && <Building size={10} className="shrink-0" />}
                              {isTask && <CheckSquare size={10} className="shrink-0 text-rose-500" />}
                              {!isOnline && !isOffline && !isTask && (
                                <span
                                  className="w-1.5 h-1.5 rounded-full shrink-0"
                                  style={{ backgroundColor: ev.color || '#6366f1' }}
                                />
                              )}
                              <span className="truncate">{ev.title}</span>
                            </div>
                          );
                        })}

                        {dayItems.length > 3 && (
                          <div
                            onClick={(e) => {
                              e.stopPropagation();
                              sounds.playClick();
                              setCurrentDate(item.date);
                              setViewMode('day');
                            }}
                            className="text-[9px] font-bold text-indigo-600 dark:text-indigo-400 pl-1 hover:underline cursor-pointer"
                          >
                            +{dayItems.length - 3} more...
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* VIEW 2: WEEK VIEW (Hourly Timeline with Current-Time Indicator) */}
          {viewMode === 'week' && (
            <div className="rounded-3xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm overflow-hidden">
              {/* Week Day Header */}
              <div className="grid grid-cols-8 border-b border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 text-center py-2 text-xs">
                <div className="text-slate-400 font-bold py-1">Time</div>
                {weekDays.map((d, i) => (
                  <div key={i} className="py-1">
                    <p className="text-[11px] font-bold text-slate-400 uppercase">{d.dayName}</p>
                    <span
                      className={`inline-block w-7 h-7 rounded-full leading-7 text-xs font-black mt-0.5 ${
                        d.isToday ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-800 dark:text-zinc-200'
                      }`}
                    >
                      {d.dayNum}
                    </span>
                  </div>
                ))}
              </div>

              {/* Scrollable Hourly Time Slots */}
              <div className="max-h-[620px] overflow-y-auto relative divide-y divide-slate-100 dark:divide-zinc-800">
                {HOURS.map((hr) => (
                  <div key={hr} className="grid grid-cols-8 min-h-[56px]">
                    <div className="p-1.5 text-right text-[11px] font-bold text-slate-400 border-r border-slate-100 dark:border-zinc-800 select-none">
                      {hr > 12 ? `${hr - 12} PM` : hr === 12 ? '12 PM' : `${hr} AM`}
                    </div>

                    {weekDays.map((d, dIdx) => {
                      const hourItems = filteredItems.filter((ev) => {
                        const evDate = new Date(ev.startDate);
                        const matchDate = toLocalDateStr(evDate) === d.dateStr;
                        const matchHour = evDate.getHours() === hr;
                        return matchDate && matchHour;
                      });

                      const isCurrentHourSlot = d.isToday && nowTime.getHours() === hr;

                      return (
                        <div
                          key={dIdx}
                          onClick={() =>
                            openScheduleModal(
                              'online',
                              `${d.dateStr}T${String(hr).padStart(2, '0')}:00`
                            )
                          }
                          className="relative border-r border-slate-100 dark:border-zinc-800/80 p-1 hover:bg-indigo-50/20 dark:hover:bg-indigo-950/20 cursor-pointer transition"
                        >
                          {/* Current Time Red Hairline */}
                          {isCurrentHourSlot && (
                            <div
                              className="absolute left-0 right-0 z-20 flex items-center pointer-events-none"
                              style={{
                                top: `${(nowTime.getMinutes() / 60) * 100}%`,
                              }}
                            >
                              <div className="w-2 h-2 rounded-full bg-red-500 -ml-1 shadow-sm" />
                              <div className="h-0.5 flex-1 bg-red-500" />
                            </div>
                          )}

                          {/* Events inside this hour */}
                          {hourItems.map((ev) => (
                            <div
                              key={ev._id}
                              onClick={(e) => {
                                e.stopPropagation();
                                sounds.playClick();
                                setSelectedEvent(ev);
                              }}
                              className="mb-1 p-1 rounded-lg text-xs font-bold border shadow-xs truncate hover:scale-102 transition"
                              style={{
                                backgroundColor: `${ev.color || '#6366f1'}20`,
                                borderColor: `${ev.color || '#6366f1'}50`,
                                color: ev.color || '#6366f1',
                              }}
                            >
                              <p className="truncate text-[11px] font-black">{ev.title}</p>
                              <p className="text-[9px] opacity-80">
                                {formatTimeSpan(ev.startDate, ev.endDate)}
                              </p>
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* VIEW 3: DAY VIEW */}
          {viewMode === 'day' && (
            <div className="rounded-3xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between bg-slate-50 dark:bg-zinc-950/60">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-black text-sm">
                    {currentDate.getDate()}
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {currentDate.toLocaleDateString('en-US', {
                        weekday: 'long',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {
                        filteredItems.filter(
                          (e) => toLocalDateStr(e.startDate) === toLocalDateStr(currentDate)
                        ).length
                      }{' '}
                      deliverables and meetings scheduled
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    openScheduleModal(
                      'online',
                      `${toLocalDateStr(currentDate)}T10:00`
                    )
                  }
                  className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition flex items-center gap-1.5"
                >
                  <Plus size={13} />
                  <span>Add for this day</span>
                </button>
              </div>

              {/* Day Hourly List */}
              <div className="max-h-[620px] overflow-y-auto divide-y divide-slate-100 dark:divide-zinc-800">
                {HOURS.map((hr) => {
                  const dayItems = filteredItems.filter((ev) => {
                    const evDate = new Date(ev.startDate);
                    return (
                      toLocalDateStr(evDate) === toLocalDateStr(currentDate) &&
                      evDate.getHours() === hr
                    );
                  });

                  const isToday = toLocalDateStr(currentDate) === toLocalDateStr(new Date());
                  const isCurrentHour = isToday && nowTime.getHours() === hr;

                  return (
                    <div
                      key={hr}
                      onClick={() =>
                        openScheduleModal(
                          'online',
                          `${toLocalDateStr(currentDate)}T${String(hr).padStart(2, '0')}:00`
                        )
                      }
                      className="grid grid-cols-12 min-h-[60px] p-2 hover:bg-slate-50 dark:hover:bg-zinc-800/40 cursor-pointer relative"
                    >
                      <div className="col-span-2 text-right pr-4 text-xs font-bold text-slate-400 pt-1 select-none">
                        {hr > 12 ? `${hr - 12} PM` : hr === 12 ? '12 PM' : `${hr} AM`}
                      </div>

                      <div className="col-span-10 space-y-1 relative pl-2">
                        {isCurrentHour && (
                          <div
                            className="absolute left-0 right-0 z-20 flex items-center pointer-events-none"
                            style={{
                              top: `${(nowTime.getMinutes() / 60) * 100}%`,
                            }}
                          >
                            <div className="w-2.5 h-2.5 rounded-full bg-red-500 -ml-1.5 shadow-sm" />
                            <div className="h-0.5 flex-1 bg-red-500" />
                          </div>
                        )}

                        {dayItems.map((ev) => (
                          <div
                            key={ev._id}
                            onClick={(e) => {
                              e.stopPropagation();
                              sounds.playClick();
                              setSelectedEvent(ev);
                            }}
                            className="p-2.5 rounded-xl border flex items-center justify-between gap-3 shadow-xs hover:scale-101 transition"
                            style={{
                              backgroundColor: `${ev.color || '#6366f1'}15`,
                              borderColor: `${ev.color || '#6366f1'}40`,
                              color: ev.color || '#6366f1',
                            }}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-black text-xs text-slate-900 dark:text-white">
                                  {ev.title}
                                </span>
                                <span className="text-[10px] font-bold opacity-75">
                                  {formatTimeSpan(ev.startDate, ev.endDate)}
                                </span>
                              </div>
                              {(ev.roomLocation || ev.location) && (
                                <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                                  📍 {ev.roomLocation || ev.location}
                                </p>
                              )}
                            </div>

                            {ev.meetingUrl && (
                              <a
                                href={ev.meetingUrl}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold flex items-center gap-1 shrink-0"
                              >
                                <Video size={11} />
                                <span>Join</span>
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* VIEW 4: AGENDA / TIMELINE VIEW */}
          {viewMode === 'agenda' && (
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
                <h3 className="font-bold text-sm text-slate-800 dark:text-zinc-200 flex items-center gap-2">
                  <CalendarIcon size={16} className="text-indigo-600 dark:text-indigo-400" />
                  <span>Upcoming Team Schedule & Meetings ({filteredItems.length})</span>
                </h3>
                <span className="text-[11px] text-slate-400 font-medium">Sorted chronologically</span>
              </div>

              <div className="space-y-3">
                {filteredItems.length === 0 ? (
                  <div className="py-16 text-center text-xs text-slate-400 space-y-2">
                    <p>No team events or meetings found matching current filters.</p>
                    <div className="flex items-center justify-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => openScheduleModal('online')}
                        className="text-cyan-600 dark:text-cyan-400 font-bold hover:underline flex items-center gap-1"
                      >
                        <Video size={13} />
                        <span>Schedule Video Meeting</span>
                      </button>
                      <span className="text-slate-300 dark:text-zinc-700">•</span>
                      <button
                        type="button"
                        onClick={() => openScheduleModal('offline')}
                        className="text-amber-600 dark:text-amber-400 font-bold hover:underline flex items-center gap-1"
                      >
                        <Building size={13} />
                        <span>Book Conference Room</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  filteredItems.map((item) => (
                    <div
                      key={item._id}
                      onClick={() => setSelectedEvent(item)}
                      className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-700/80 space-y-3 transition hover:border-indigo-400 dark:hover:border-indigo-500 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div
                            className="w-3.5 h-12 rounded-full shrink-0 mt-0.5"
                            style={{ backgroundColor: item.color || '#6366f1' }}
                          />
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                                {item.title}
                              </span>
                              <span className="text-[9px] font-extrabold px-2 py-0.5 rounded uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
                                {item.category}
                              </span>
                              {item.meetingType === 'online' && (
                                <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300 flex items-center gap-1">
                                  <Video size={10} />
                                  <span>Online Video</span>
                                </span>
                              )}
                              {item.meetingType === 'offline' && (
                                <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 flex items-center gap-1">
                                  <Building size={10} />
                                  <span>In-Person Room</span>
                                </span>
                              )}
                              {item.isTask && (
                                <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 flex items-center gap-1">
                                  <CheckSquare size={10} />
                                  <span>Task Milestone</span>
                                </span>
                              )}
                            </div>

                            <div className="text-[11px] text-slate-400 flex items-center gap-3 flex-wrap">
                              <span className="flex items-center gap-1">
                                <Clock size={12} className="text-indigo-500" />
                                <span>
                                  {new Date(item.startDate).toLocaleDateString([], {
                                    weekday: 'short',
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </span>

                              {(item.roomLocation || item.location) && (
                                <span className="flex items-center gap-1 text-slate-700 dark:text-zinc-300 font-semibold">
                                  <MapPin size={12} className="text-amber-500" />
                                  <span>{item.roomLocation || item.location}</span>
                                </span>
                              )}

                              {item.assignee && (
                                <span className="font-semibold text-slate-600 dark:text-zinc-300">
                                  Assignee: {item.assignee}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Top Right Action Tools */}
                        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                          {!item.isTask && (
                            <button
                              type="button"
                              onClick={() => generateIcsFile(item)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-zinc-700 transition"
                              title="Download calendar (.ics)"
                            >
                              <Download size={14} />
                            </button>
                          )}

                          {!item.isTask && (
                            <button
                              type="button"
                              onClick={() => handleDeleteEvent(item._id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                              title="Delete event"
                            >
                              <X size={15} />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Quick Actions Bar */}
                      {!item.isTask && (
                        <div
                          className="pt-2 border-t border-slate-200/60 dark:border-zinc-700/60 flex flex-wrap items-center justify-between gap-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            {item.meetingUrl && (
                              <a
                                href={item.meetingUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs"
                              >
                                <Video size={13} />
                                <span>Join Video Call</span>
                                <ExternalLink size={10} />
                              </a>
                            )}

                            {item.noteId ? (
                              <button
                                type="button"
                                onClick={() => navigate(`/notes?id=${item.noteId}`)}
                                className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center gap-1.5 border border-amber-200 dark:border-amber-800/60"
                              >
                                <FileText size={13} />
                                <span>Open Meeting Note 📄</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleCreateMeetingNote(item)}
                                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-700 dark:hover:bg-zinc-600 text-slate-700 dark:text-zinc-200 text-xs font-bold flex items-center gap-1.5"
                              >
                                <FileText size={13} />
                                <span>Create Notes 📝</span>
                              </button>
                            )}
                          </div>

                          {/* Attendee RSVPs */}
                          {item.attendees && item.attendees.length > 0 && (
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-slate-400 font-semibold">
                                RSVP:
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleRsvp(item._id, 'going')}
                                  className="px-2 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold"
                                >
                                  Going
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRsvp(item._id, 'tentative')}
                                  className="px-2 py-0.5 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 text-[10px] font-bold"
                                >
                                  Maybe
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRsvp(item._id, 'declined')}
                                  className="px-2 py-0.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-[10px] font-bold"
                                >
                                  Decline
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* 3. EVENT DETAILS MODAL */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider text-white shadow-2xs"
                  style={{ backgroundColor: selectedEvent.color || '#6366f1' }}
                >
                  {selectedEvent.category}
                </span>

                {selectedEvent.meetingType === 'online' && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider text-cyan-700 bg-cyan-100 dark:bg-cyan-950 dark:text-cyan-300 flex items-center gap-1 shadow-2xs">
                    <Video size={11} />
                    <span>Online Call</span>
                  </span>
                )}
                {selectedEvent.meetingType === 'offline' && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider text-amber-700 bg-amber-100 dark:bg-amber-950 dark:text-amber-300 flex items-center gap-1 shadow-2xs">
                    <Building size={11} />
                    <span>In-Person Room</span>
                  </span>
                )}
                {selectedEvent.isTask && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider text-rose-700 bg-rose-100 dark:bg-rose-950 dark:text-rose-300 flex items-center gap-1 shadow-2xs">
                    <CheckSquare size={11} />
                    <span>Deliverable Milestone</span>
                  </span>
                )}
              </div>

              <button
                onClick={() => setSelectedEvent(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <h3 className="text-xl font-black text-slate-900 dark:text-white">
                {selectedEvent.title}
              </h3>

              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-300">
                <Clock size={14} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span>
                  {new Date(selectedEvent.startDate).toLocaleString([], {
                    dateStyle: 'full',
                    timeStyle: 'short',
                  })}
                  {selectedEvent.endDate && selectedEvent.endDate !== selectedEvent.startDate && (
                    <>
                      {' — '}
                      {new Date(selectedEvent.endDate).toLocaleTimeString([], {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </>
                  )}
                </span>
              </div>

              {/* Online Video Call Banner */}
              {selectedEvent.meetingUrl && (
                <div className="p-3.5 rounded-2xl bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800 space-y-2 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold text-cyan-600 dark:text-cyan-400 block">
                      Encrypted Video Call Link
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyLink(selectedEvent.meetingUrl)}
                      className="text-[11px] font-bold text-cyan-700 dark:text-cyan-300 hover:underline flex items-center gap-1"
                    >
                      {copiedLink ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedLink ? 'Copied!' : 'Copy Link'}</span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-cyan-950 dark:text-cyan-100 truncate flex-1 font-mono">
                      {selectedEvent.meetingUrl}
                    </span>
                    <a
                      href={selectedEvent.meetingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 shadow-sm"
                    >
                      <Video size={13} />
                      <span>Join Call 📹</span>
                    </a>
                  </div>
                </div>
              )}

              {/* In-Person Room Banner */}
              {(selectedEvent.roomLocation || (selectedEvent.meetingType === 'offline' && selectedEvent.location)) && (
                <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200 font-semibold shadow-2xs">
                  <Building size={16} className="text-amber-600 dark:text-amber-400 shrink-0" />
                  <div>
                    <span className="text-[10px] uppercase font-bold text-amber-600 dark:text-amber-400 block">
                      Booked Office Space
                    </span>
                    <span>{selectedEvent.roomLocation || selectedEvent.location}</span>
                  </div>
                </div>
              )}

              {/* Task Milestone Assignee */}
              {selectedEvent.isTask && (
                <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-rose-600 dark:text-rose-400 block">
                      Assigned Deliverable
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-zinc-200">
                      Assignee: {selectedEvent.assignee}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const tId = selectedEvent.taskId;
                      setSelectedEvent(null);
                      navigate(tId ? `/todos?id=${tId}` : '/todos');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition flex items-center gap-1 shadow-sm hover:shadow"
                  >
                    <span>Open Task on Kanban</span>
                    <span>→</span>
                  </button>
                </div>
              )}

              {/* Agenda & Key Objectives */}
              {selectedEvent.agenda && selectedEvent.agenda.length > 0 && (
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 block">
                    📋 Meeting Agenda & Deliverables
                  </span>
                  <ul className="text-xs text-slate-700 dark:text-zinc-200 space-y-1 pl-1">
                    {selectedEvent.agenda.map((ag, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-indigo-500 font-bold">•</span>
                        <span>{ag}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Attendees List & Interactive RSVP */}
              {selectedEvent.attendees && selectedEvent.attendees.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      Team Attendees ({selectedEvent.attendees.length})
                    </span>
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                      {selectedEvent.attendees.filter((a) => a.rsvp === 'going').length} Going
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedEvent.attendees.map((att, i) => {
                      const rsvpColor =
                        att.rsvp === 'going'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : att.rsvp === 'declined'
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          : att.rsvp === 'tentative'
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-zinc-700 dark:text-zinc-300';
                      return (
                        <span
                          key={i}
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-medium flex items-center gap-1 ${rsvpColor}`}
                        >
                          <span>{att.name || att.email}</span>
                          <span className="text-[9px] font-bold opacity-75">
                            ({att.rsvp || 'pending'})
                          </span>
                        </span>
                      );
                    })}
                  </div>
                  <div className="pt-2 border-t border-slate-200 dark:border-zinc-700 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                      Your RSVP:
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleRsvp(selectedEvent._id, 'going')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold transition flex items-center gap-1"
                      >
                        <CheckCircle2 size={12} />
                        <span>Going</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRsvp(selectedEvent._id, 'tentative')}
                        className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 text-[11px] font-bold transition flex items-center gap-1"
                      >
                        <HelpCircle size={12} />
                        <span>Maybe</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRsvp(selectedEvent._id, 'declined')}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-[11px] font-bold transition flex items-center gap-1"
                      >
                        <XCircle size={12} />
                        <span>Decline</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Sync to External Calendar */}
              {!selectedEvent.isTask && (
                <button
                  type="button"
                  onClick={() => generateIcsFile(selectedEvent)}
                  className="w-full py-2 px-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 font-bold text-xs flex items-center justify-center gap-2 transition"
                >
                  <Download size={13} />
                  <span>Sync to Calendar / Phone (.ics)</span>
                </button>
              )}

              {/* Linked Meeting Notes */}
              {!selectedEvent.isTask && (
                <div>
                  {selectedEvent.noteId ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedEvent(null);
                        navigate(`/notes?id=${selectedEvent.noteId}`);
                      }}
                      className="w-full py-2.5 px-3 rounded-2xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-bold text-xs flex items-center justify-center gap-2 transition shadow-2xs"
                    >
                      <FileText size={14} className="text-amber-600 dark:text-amber-400" />
                      <span>Open Meeting Note 📄</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleCreateMeetingNote(selectedEvent)}
                      className="w-full py-2.5 px-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-xs"
                    >
                      <FileText size={14} />
                      <span>Create Meeting Notes 📝</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-zinc-800">
              {!selectedEvent.isTask && (
                <button
                  onClick={() => handleDeleteEvent(selectedEvent._id)}
                  className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <Trash2 size={14} />
                  <span>Delete</span>
                </button>
              )}
              <div className="ml-auto">
                <button
                  onClick={() => setSelectedEvent(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 text-xs font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. CREATE EVENT / SCHEDULE MEETING MODAL */}
      {showEventModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn"
          onClick={() => setShowEventModal(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
              <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                <CalendarIcon size={18} className="text-indigo-600 dark:text-indigo-400" />
                <span>Schedule Team Meeting & Event</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowEventModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateEvent} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Meeting Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Sprint Retrospective, Design Sync, All-Hands..."
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                />
              </div>

              {/* Format Switcher */}
              <div className="p-1 bg-slate-100 dark:bg-zinc-800 rounded-2xl flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setMeetingType('online');
                    setColor('#06b6d4');
                    if (!meetingUrl) generateJitsiRoom();
                  }}
                  className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    meetingType === 'online'
                      ? 'bg-cyan-500 text-white shadow-xs'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-cyan-600'
                  }`}
                >
                  <Video size={13} />
                  <span>Online Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMeetingType('offline');
                    setColor('#f59e0b');
                  }}
                  className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    meetingType === 'offline'
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-amber-600'
                  }`}
                >
                  <Building size={13} />
                  <span>In-Person Room</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMeetingType('none');
                    setColor('#6366f1');
                  }}
                  className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    meetingType === 'none'
                      ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <CalendarIcon size={13} />
                  <span>General Event</span>
                </button>
              </div>

              {/* Online Video Link Generator */}
              {meetingType === 'online' && (
                <div className="p-3.5 rounded-2xl bg-cyan-50/70 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-cyan-950 dark:text-cyan-200 flex items-center gap-1.5">
                      <Video size={14} className="text-cyan-600 dark:text-cyan-400" />
                      <span>Video Call Link</span>
                    </label>
                    <button
                      type="button"
                      onClick={generateJitsiRoom}
                      className="text-[11px] font-bold text-cyan-700 dark:text-cyan-300 hover:underline"
                    >
                      🔄 New Link
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={meetingUrl}
                      onChange={(e) => setMeetingUrl(e.target.value)}
                      placeholder="https://meet.jit.si/seyal-team-..."
                      className="flex-1 bg-white dark:bg-zinc-900 border border-cyan-300 dark:border-cyan-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
                    />
                    {meetingUrl && (
                      <a
                        href={meetingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shrink-0"
                      >
                        Test
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* In-Person Office Room Dropdown */}
              {meetingType === 'offline' && (
                <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 space-y-2">
                  <label className="text-xs font-bold text-amber-950 dark:text-amber-200 flex items-center gap-1.5">
                    <Building size={14} className="text-amber-600 dark:text-amber-400" />
                    <span>Select Meeting Room / Location</span>
                  </label>
                  <select
                    value={roomLocation}
                    onChange={(e) => setRoomLocation(e.target.value)}
                    className="w-full bg-white dark:bg-zinc-900 border border-amber-300 dark:border-amber-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none font-medium"
                  >
                    <option value="Main Conference Room (Floor 2 - 12 seats, Projector)">
                      Main Conference Room (Floor 2 - 12 seats, Projector)
                    </option>
                    <option value="Creative Studio (Floor 1 - 8 seats, Whiteboard)">
                      Creative Studio (Floor 1 - 8 seats, Whiteboard)
                    </option>
                    <option value="Executive Boardroom (Floor 3 - 20 seats, Video Bar)">
                      Executive Boardroom (Floor 3 - 20 seats, Video Bar)
                    </option>
                    <option value="Focus Pod A (Floor 2 - 2 seats)">
                      Focus Pod A (Floor 2 - 2 seats)
                    </option>
                    <option value="Focus Pod B (Floor 2 - 2 seats)">
                      Focus Pod B (Floor 2 - 2 seats)
                    </option>
                    <option value="Cafeteria Open Lounge">
                      Cafeteria Open Lounge
                    </option>
                  </select>
                </div>
              )}

              {/* Team Attendees */}
              {activeTeam?.members?.length > 0 && (
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
                      <Users size={14} className="text-indigo-600 dark:text-indigo-400" />
                      <span>Invite Team Members</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const all = (activeTeam?.members || []).map((m) => ({
                            userId: m.user || m._id || m.email,
                            name: m.name || m.email.split('@')[0],
                            email: m.email,
                            rsvp: 'pending',
                          }));
                          setSelectedAttendees(all);
                        }}
                        className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        Select All
                      </button>
                      <span className="text-slate-300 dark:text-zinc-600">•</span>
                      <button
                        type="button"
                        onClick={() => setSelectedAttendees([])}
                        className="text-[10px] font-bold text-slate-400 hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {activeTeam.members.map((m) => {
                      const isSelected = selectedAttendees.some((a) => a.email === m.email);
                      return (
                        <button
                          type="button"
                          key={m.email}
                          onClick={() => {
                            if (isSelected) {
                              setSelectedAttendees((prev) => prev.filter((a) => a.email !== m.email));
                            } else {
                              setSelectedAttendees((prev) => [
                                ...prev,
                                {
                                  userId: m.user || m._id || m.email,
                                  name: m.name || m.email.split('@')[0],
                                  email: m.email,
                                  rsvp: 'pending',
                                },
                              ]);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                            isSelected
                              ? 'bg-indigo-600 text-white shadow-2xs'
                              : 'bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:border-indigo-400'
                          }`}
                        >
                          <span>{m.name || m.email.split('@')[0]}</span>
                          {isSelected && <span>✓</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Start & End Dates */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Start Date & Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    End Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                  />
                </div>
              </div>

              {/* Meeting Agenda */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Agenda & Key Discussion Topics
                </label>
                <textarea
                  rows={2}
                  value={agenda}
                  onChange={(e) => setAgenda(e.target.value)}
                  placeholder="1. Review deliverable status&#10;2. Blockers & cross-functional needs"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none resize-none font-mono"
                />
              </div>

              {/* Auto Create Note Checkbox */}
              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={autoCreateNote}
                  onChange={(e) => setAutoCreateNote(e.target.checked)}
                  className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                  Auto-create linked Meeting Note in Notes 📝
                </span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowEventModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-bold text-slate-700 dark:text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-sm"
                >
                  {creating ? 'Scheduling...' : 'Confirm Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
