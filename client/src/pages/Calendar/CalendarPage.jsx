import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Trash2,
  X,
  Bell,
  AlarmClock,
  Check,
  Search,
  Filter,
  Grid,
  List,
  Columns,
  Square,
  ChevronDown,
  Tag,
  AlertCircle,
  Eye,
  FileText,
  CheckSquare,
  Sparkles,
  Video,
  Building,
  Users,
  Download,
  ExternalLink,
  CheckCircle2,
  HelpCircle,
  XCircle,
} from 'lucide-react';
import { api } from '../../api';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';

const CATEGORIES = [
  { name: 'Work', color: '#6366f1', label: 'Work & Projects' },
  { name: 'Personal', color: '#10b981', label: 'Personal & Habits' },
  { name: 'Meeting', color: '#06b6d4', label: 'Meetings & Syncs' },
  { name: 'Urgent', color: '#ef4444', label: 'Urgent & Deadlines' },
];

const GOOGLE_PALETTE = [
  '#6366f1', // Indigo / Cobalt
  '#039be5', // Peacock Blue
  '#33b679', // Basil Green
  '#f6bf26', // Banana Yellow
  '#ea4335', // Tomato Red
  '#8e24aa', // Grape Purple
];

const HOURS = Array.from({ length: 16 }, (_, i) => i + 7); // 7:00 AM to 10:00 PM

export const CalendarPage = () => {
  const { toast } = useNotification();
  const navigate = useNavigate();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState('month'); // 'month' | 'week' | 'day' | 'agenda'
  const [events, setEvents] = useState([]);
  const [todos, setTodos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategories, setActiveCategories] = useState(CATEGORIES.map((c) => c.name));
  const [showSidebar, setShowSidebar] = useState(true);
  const [nowTime, setNowTime] = useState(new Date());

  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [allDay, setAllDay] = useState(false);
  const [category, setCategory] = useState('Work');
  const [color, setColor] = useState('#6366f1');
  const [location, setLocation] = useState('');

  // Event Alerts
  const [addReminder, setAddReminder] = useState(false);
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState(15);
  const [addAlarm, setAddAlarm] = useState(false);

  // Team Meeting Scheduling State (Connected Online & Offline)
  const [meetingType, setMeetingType] = useState('none'); // 'none' | 'online' | 'offline'
  const [meetingUrl, setMeetingUrl] = useState('');
  const [roomLocation, setRoomLocation] = useState('Main Conference Room (Floor 2)');
  const [agenda, setAgenda] = useState('');
  const [teamsList, setTeamsList] = useState([]);
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [selectedAttendees, setSelectedAttendees] = useState([]);
  const [autoCreateNote, setAutoCreateNote] = useState(true);

  // Update current time hairline every 60s
  useEffect(() => {
    const timer = setInterval(() => setNowTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const fetchEvents = async () => {
    try {
      const res = await api.getEvents();
      setEvents(res.data || []);
    } catch (err) {
      toast('Failed to load calendar events', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchTodos = async () => {
    try {
      const res = await api.getTodos();
      setTodos(res.data || []);
    } catch (err) {}
  };

  useEffect(() => {
    fetchEvents();
    fetchTodos();
    api.getTeams().then((res) => {
      const teams = res.data || [];
      setTeamsList(teams);
      if (teams.length > 0) setSelectedTeamId(teams[0]._id);
    }).catch(() => {});
  }, []);

  // Generate instant zero-login private video room
  const generateJitsiRoom = () => {
    sounds.playClick();
    const code = Math.random().toString(36).substring(2, 9);
    const room = `https://meet.jit.si/seyal-team-${code}`;
    setMeetingUrl(room);
    toast('Generated private encrypted video room! 📹', 'success');
  };

  // Generate .ics calendar download file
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
DTEND:${toIcsDate(ev.endDate)}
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

  // Attendee RSVP Handler
  const handleRsvp = async (eventId, rsvpStatus) => {
    sounds.playClick();
    try {
      const res = await api.rsvpEvent(eventId, rsvpStatus);
      setEvents((prev) => prev.map((e) => (e._id === eventId ? res.data : e)));
      setSelectedEvent(res.data);
      sounds.playSuccess();
      toast(`RSVP updated: ${rsvpStatus.toUpperCase()}! 👍`, 'success');
    } catch (err) {
      toast('Failed to update RSVP', 'error');
    }
  };

  // 1-Click Meeting Note Creator (Calendar ⟷ Notes Bridge)
  const handleCreateMeetingNote = async (event) => {
    sounds.playClick();
    try {
      const dateStr = new Date(event.startDate).toLocaleDateString([], { dateStyle: 'full' });
      const timeStr = `${new Date(event.startDate).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} - ${new Date(event.endDate).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;

      const content = `<h2>📅 Meeting: ${event.title}</h2>
<p><strong>Date & Time:</strong> ${dateStr} • ${timeStr}</p>
${event.location ? `<p><strong>Location / Meet:</strong> ${event.location}</p>` : ''}
${event.description ? `<p><strong>Agenda:</strong> ${event.description}</p>` : ''}
<hr/>
<h3>📝 Discussion & Key Points</h3>
<p>Record key discussion points, insights, and decisions here...</p>
<br/>
<h3>☑️ Action Items & Follow-ups</h3>
<p>[ ] Follow up on agreed deliverables</p>`;

      const res = await api.createNote({
        title: `Meeting: ${event.title}`,
        content,
        category: 'Meetings',
        tags: ['meeting', 'calendar', 'notes'],
      });

      if (res.data?._id) {
        await api.updateEvent(event._id, { noteId: res.data._id });
        setEvents((prev) =>
          prev.map((e) => (e._id === event._id ? { ...e, noteId: res.data._id } : e))
        );
        setSelectedEvent((prev) => (prev ? { ...prev, noteId: res.data._id } : null));
        toast('Meeting note created! Opening in Notes... 📝', 'success');
        navigate(`/notes?id=${res.data._id}`);
      }
    } catch (err) {
      toast('Failed to create meeting note', 'error');
    }
  };

  // 1-Click Toggle Todo from Calendar View
  const handleToggleTodoFromCalendar = async (todoId, e) => {
    e?.stopPropagation();
    sounds.playClick();
    try {
      const res = await api.toggleTodo(todoId);
      setTodos((prev) => prev.map((t) => (t._id === todoId ? res.data : t)));
      sounds.playSuccess();
      toast(res.data.completed ? 'Task completed! 🎯' : 'Task pending', 'success');
      window.dispatchEvent(new CustomEvent('seyal_todos_updated'));
      window.dispatchEvent(new CustomEvent('seyal_dashboard_updated'));
    } catch (err) {
      toast('Failed to update task', 'error');
    }
  };

  // Filtered Events by category and search query
  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      const matchesCategory = activeCategories.includes(ev.category || 'Work');
      const matchesSearch =
        !searchQuery ||
        ev.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ev.location?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ev.description?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [events, activeCategories, searchQuery]);

  // Navigation handlers
  const handlePrev = () => {
    const d = new Date(currentDate);
    if (viewMode === 'month') {
      d.setMonth(d.getMonth() - 1);
    } else if (viewMode === 'week') {
      d.setDate(d.getDate() - 7);
    } else {
      d.setDate(d.getDate() - 1);
    }
    setCurrentDate(d);
  };

  const handleNext = () => {
    const d = new Date(currentDate);
    if (viewMode === 'month') {
      d.setMonth(d.getMonth() + 1);
    } else if (viewMode === 'week') {
      d.setDate(d.getDate() + 7);
    } else {
      d.setDate(d.getDate() + 1);
    }
    setCurrentDate(d);
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  // Open Create Modal with default dates & meeting type
  const openCreateModal = (prefillStart = null, prefillMeetingType = 'none') => {
    const start = prefillStart || new Date().toISOString().slice(0, 16);
    const end = new Date(new Date(start).getTime() + 60 * 60 * 1000).toISOString().slice(0, 16);
    setStartDate(start);
    setEndDate(end);
    setAllDay(false);
    setMeetingType(prefillMeetingType);
    if (prefillMeetingType === 'online') {
      const code = Math.random().toString(36).substring(2, 9);
      setMeetingUrl(`https://meet.jit.si/seyal-team-${code}`);
      setCategory('Meeting');
      setColor('#06b6d4');
      setAddReminder(true);
    } else if (prefillMeetingType === 'offline') {
      setRoomLocation('Main Conference Room (Floor 2)');
      setCategory('Meeting');
      setColor('#f59e0b');
      setAddReminder(true);
    }
    setShowModal(true);
  };

  // Close modals on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (showModal) setShowModal(false);
        if (selectedEvent) setSelectedEvent(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showModal, selectedEvent]);

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    if (!title || !startDate) {
      toast('Please enter title and start time', 'error');
      return;
    }

    try {
      const payload = {
        title,
        description,
        startDate: new Date(startDate).toISOString(),
        endDate: endDate ? new Date(endDate).toISOString() : new Date(startDate).toISOString(),
        allDay,
        category: category || (meetingType !== 'none' ? 'Meeting' : 'Work'),
        color: color || (meetingType === 'online' ? '#06b6d4' : meetingType === 'offline' ? '#f59e0b' : '#6366f1'),
        location: meetingType === 'offline' ? roomLocation : location,
        meetingType,
        meetingUrl: meetingType === 'online' ? meetingUrl : '',
        roomLocation: meetingType === 'offline' ? roomLocation : '',
        agenda: agenda ? agenda.split('\n').map((a) => a.trim()).filter(Boolean) : [],
        attendees: selectedAttendees,
        teamId: selectedTeamId || null,
        reminderMinutes: reminderMinutesBefore,
        alarmAtStart: addAlarm,
      };

      const res = await api.createEvent(payload);
      let createdEvent = res.data;

      // Auto-create collaborative Meeting Note if requested
      if (autoCreateNote && meetingType !== 'none') {
        try {
          const dateStr = new Date(startDate).toLocaleDateString([], { dateStyle: 'full' });
          const timeStr = `${new Date(startDate).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} - ${new Date(endDate).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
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
<h3>📋 Agenda & Objectives</h3>
${agendaList}
<br/>
<h3>📝 Discussion & Notes</h3>
<p>Record key discussion points and decisions here...</p>
<br/>
<h3>☑️ Action Items</h3>
<p>[ ] Follow up with team</p>`,
            category: 'Meetings',
            tags: ['meeting', meetingType, 'team'],
          });

          if (noteRes.data?._id) {
            await api.updateEvent(createdEvent._id, { noteId: noteRes.data._id });
            createdEvent = { ...createdEvent, noteId: noteRes.data._id };
          }
        } catch (noteErr) {
          console.warn('Note auto-creation skipped:', noteErr);
        }
      }

      setEvents((prev) => [...prev, createdEvent]);

      // Reminder integration
      if (addReminder) {
        try {
          const eventTime = new Date(startDate).getTime();
          const remTime = new Date(eventTime - reminderMinutesBefore * 60 * 1000).toISOString();
          await api.createReminder({
            title: `Reminder: ${title}`,
            description: meetingType === 'online' ? `Join Video: ${meetingUrl}` : `Room: ${roomLocation || location}`,
            date: remTime,
            priority: 'high',
            category: 'meeting',
          });
        } catch (e) {
          console.warn('Could not create reminder for event', e);
        }
      }

      // Alarm integration
      if (addAlarm) {
        try {
          const startDt = new Date(startDate);
          const hours = String(startDt.getHours()).padStart(2, '0');
          const mins = String(startDt.getMinutes()).padStart(2, '0');
          const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
          await api.createAlarm({
            title: `Alarm: ${title}`,
            time: `${hours}:${mins}`,
            days: [dayNames[startDt.getDay()]],
            active: true,
            sound: 'gentle-bell',
          });
        } catch (e) {
          console.warn('Could not create alarm for event', e);
        }
      }

      toast(
        meetingType === 'online'
          ? 'Online meeting scheduled with video link! 📹'
          : meetingType === 'offline'
          ? 'In-person meeting scheduled & room booked! 📍'
          : 'Event scheduled successfully! 📅',
        'success'
      );
      setShowModal(false);
      resetForm();
    } catch (err) {
      toast(err.message || 'Failed to create event', 'error');
    }
  };

  const handleDeleteEvent = async (id) => {
    try {
      await api.deleteEvent(id);
      setEvents((prev) => prev.filter((ev) => ev._id !== id));
      setSelectedEvent(null);
      toast('Event deleted', 'success');
    } catch (err) {
      toast('Failed to delete event', 'error');
    }
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setStartDate('');
    setEndDate('');
    setAllDay(false);
    setCategory('Work');
    setColor('#6366f1');
    setLocation('');
    setAddReminder(false);
    setReminderMinutesBefore(15);
    setAddAlarm(false);
    setMeetingType('none');
    setMeetingUrl('');
    setRoomLocation('Main Conference Room (Floor 2)');
    setAgenda('');
    setSelectedAttendees([]);
    setAutoCreateNote(true);
  };

  const toggleCategory = (catName) => {
    setActiveCategories((prev) =>
      prev.includes(catName) ? prev.filter((c) => c !== catName) : [...prev, catName]
    );
  };

  // Calendar Calculation Helpers
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  // Month days array
  const monthDays = useMemo(() => {
    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const days = [];
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, daysInPrevMonth - i);
      days.push({
        day: daysInPrevMonth - i,
        isCurrentMonth: false,
        dateStr: d.toISOString().slice(0, 10),
        date: d,
      });
    }
    for (let i = 1; i <= daysInMonth; i++) {
      const d = new Date(year, month, i);
      days.push({
        day: i,
        isCurrentMonth: true,
        dateStr: d.toISOString().slice(0, 10),
        isToday: new Date().toISOString().slice(0, 10) === d.toISOString().slice(0, 10),
        date: d,
      });
    }
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(year, month + 1, i);
      days.push({
        day: i,
        isCurrentMonth: false,
        dateStr: d.toISOString().slice(0, 10),
        date: d,
      });
    }
    return days;
  }, [year, month]);

  // Week days array (Sunday to Saturday)
  const weekDays = useMemo(() => {
    const curr = new Date(currentDate);
    const first = curr.getDate() - curr.getDay();
    const week = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(curr.setDate(first + i));
      week.push({
        date: d,
        dateStr: d.toISOString().slice(0, 10),
        dayName: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i],
        dayNum: d.getDate(),
        isToday: new Date().toISOString().slice(0, 10) === d.toISOString().slice(0, 10),
      });
    }
    return week;
  }, [currentDate]);

  // Mini Calendar calculation for left sidebar
  const miniCalendarDays = useMemo(() => {
    const mYear = currentDate.getFullYear();
    const mMonth = currentDate.getMonth();
    const firstDay = new Date(mYear, mMonth, 1).getDay();
    const totalDays = new Date(mYear, mMonth + 1, 0).getDate();
    const prevTotal = new Date(mYear, mMonth, 0).getDate();

    const result = [];
    for (let i = firstDay - 1; i >= 0; i--) {
      result.push({ day: prevTotal - i, isCurrentMonth: false });
    }
    for (let i = 1; i <= totalDays; i++) {
      const d = new Date(mYear, mMonth, i);
      result.push({
        day: i,
        isCurrentMonth: true,
        isToday: new Date().toISOString().slice(0, 10) === d.toISOString().slice(0, 10),
        isSelected: currentDate.getDate() === i,
        date: d,
      });
    }
    return result;
  }, [currentDate]);

  // Header Title Text
  const headerTitle = useMemo(() => {
    if (viewMode === 'month') {
      return `${monthNames[month]} ${year}`;
    }
    if (viewMode === 'week') {
      const start = weekDays[0].date;
      const end = weekDays[6].date;
      const sMonth = monthNames[start.getMonth()].slice(0, 3);
      const eMonth = monthNames[end.getMonth()].slice(0, 3);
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
    return `Agenda & Schedule • ${events.length} Events`;
  }, [viewMode, currentDate, month, year, weekDays, events.length]);

  // Format time utility
  const formatTimeSpan = (start, end, isAllDay) => {
    if (isAllDay) return 'All Day';
    try {
      const s = new Date(start);
      const e = new Date(end);
      return `${s.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} – ${e.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
    } catch {
      return '';
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. TOP GOOGLE CALENDAR-STYLE CONTROL BAR */}
      <div className="p-4 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors">
        {/* Left: Title & Nav controls */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowSidebar(!showSidebar)}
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

          <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
            {headerTitle}
          </h2>
        </div>

        {/* Right: Search, View Switcher & Create Event Button */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Quick Search Input */}
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search events..."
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

          {/* Google Calendar View Switcher Pills */}
          <div className="p-1 rounded-2xl bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center gap-0.5 text-xs font-bold">
            {[
              { id: 'month', label: 'Month', icon: Grid },
              { id: 'week', label: 'Week', icon: Columns },
              { id: 'day', label: 'Day', icon: Square },
              { id: 'agenda', label: 'Schedule', icon: List },
            ].map((v) => {
              const Icon = v.icon;
              const isSelected = viewMode === v.id;
              return (
                <button
                  key={v.id}
                  onClick={() => setViewMode(v.id)}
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

          {/* Schedule Team Meeting Button (Connected Hub) */}
          <button
            onClick={() => openCreateModal(null, 'online')}
            className="px-4 py-2 rounded-2xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shadow-md hover:shadow-lg transition flex items-center gap-1.5"
            title="Schedule a team meeting (Online Video or In-Person Room)"
          >
            <Video size={15} />
            <span>Schedule Meeting</span>
          </button>

          {/* Create Button (Google Calendar FAB style) */}
          <button
            onClick={() => openCreateModal()}
            className="px-4 py-2 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md hover:shadow-lg transition flex items-center gap-2 group"
          >
            <Plus size={16} className="group-hover:rotate-90 transition-transform duration-200" />
            <span>Create</span>
          </button>
        </div>
      </div>

      {/* 2. MAIN CALENDAR BODY (SIDEBAR + MAIN CANVAS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT SIDEBAR: MINI CALENDAR & CATEGORY FILTERS */}
        {showSidebar && (
          <aside className="lg:col-span-3 space-y-4 animate-fadeIn">
            {/* Google Calendar Multi-Color Create Pill */}
            <div className="p-4 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
              <button
                onClick={() => openCreateModal()}
                className="w-full py-2.5 px-4 rounded-2xl bg-white dark:bg-zinc-800 border border-slate-200/90 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-700/60 shadow-sm flex items-center justify-center gap-2.5 text-xs font-black text-slate-800 dark:text-zinc-100 transition group"
              >
                <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-red-500 via-amber-400 via-green-500 to-blue-500 flex items-center justify-center text-white">
                  <Plus size={13} className="group-hover:rotate-90 transition-transform" />
                </div>
                <span>New Calendar Event</span>
              </button>

              {/* Mini Interactive Month Calendar */}
              <div>
                <div className="flex items-center justify-between mb-2 px-1">
                  <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                    {monthNames[month]} {year}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={handlePrev}
                      className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800"
                    >
                      <ChevronLeft size={13} />
                    </button>
                    <button
                      onClick={handleNext}
                      className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800"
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

                <div className="grid grid-cols-7 gap-0.5 text-center text-xs">
                  {miniCalendarDays.map((item, idx) => {
                    const isSelected = item.date && currentDate.toDateString() === item.date.toDateString();
                    return (
                      <button
                        key={idx}
                        disabled={!item.isCurrentMonth}
                        onClick={() => item.date && setCurrentDate(item.date)}
                        className={`w-7 h-7 mx-auto rounded-full flex items-center justify-center text-[11px] font-medium transition ${
                          !item.isCurrentMonth
                            ? 'text-slate-300 dark:text-zinc-700 cursor-default'
                            : isSelected
                            ? 'bg-indigo-600 text-white font-bold shadow-xs'
                            : item.isToday
                            ? 'text-indigo-600 dark:text-indigo-400 font-bold border border-indigo-400'
                            : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {item.day}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* My Calendars / Categories Filter (Google Calendar style) */}
              <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 space-y-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 dark:text-zinc-500 block">
                  My Calendars
                </span>
                <div className="space-y-1.5">
                  {CATEGORIES.map((cat) => {
                    const isActive = activeCategories.includes(cat.name);
                    const count = events.filter((e) => (e.category || 'Work') === cat.name).length;
                    return (
                      <label
                        key={cat.name}
                        className="flex items-center justify-between p-1.5 rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-800/50 cursor-pointer transition text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isActive}
                            onChange={() => toggleCategory(cat.name)}
                            className="w-3.5 h-3.5 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                          />
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: cat.color }}
                          />
                          <span className={`font-semibold ${isActive ? 'text-slate-800 dark:text-zinc-200' : 'text-slate-400 dark:text-zinc-600'}`}>
                            {cat.label}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-bold">
                          {count}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Connected Tasks in Calendar (Calendar ⟷ Todos Bridge) */}
            <div className="p-4 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-purple-600 dark:text-purple-400 flex items-center gap-1.5">
                  <CheckSquare size={13} />
                  <span>Tasks Due & My Day</span>
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/todos')}
                  className="text-[10px] font-bold text-purple-600 dark:text-purple-400 hover:underline"
                >
                  To-Do Board →
                </button>
              </div>

              {todos.filter((t) => !t.completed && (t.dueDate || t.isMyDay)).length === 0 ? (
                <p className="text-xs text-slate-400 italic">No scheduled tasks pending.</p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                  {todos
                    .filter((t) => !t.completed && (t.dueDate || t.isMyDay))
                    .slice(0, 8)
                    .map((t) => (
                      <div
                        key={t._id}
                        className="p-2 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-700/60 flex items-center justify-between gap-2 text-xs hover:border-purple-300 dark:hover:border-purple-700 transition"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <button
                            type="button"
                            onClick={(e) => handleToggleTodoFromCalendar(t._id, e)}
                            className="w-3.5 h-3.5 rounded border border-slate-300 dark:border-zinc-600 hover:border-purple-500 flex items-center justify-center shrink-0 bg-white dark:bg-zinc-900"
                          >
                            {t.completed && <Check size={9} strokeWidth={3} />}
                          </button>
                          <span
                            onClick={() => navigate(`/todos?id=${t._id}`)}
                            className="truncate text-slate-800 dark:text-zinc-200 font-medium cursor-pointer hover:text-purple-600"
                            title="Open task details"
                          >
                            {t.title}
                          </span>
                        </div>
                        {t.dueDate && (
                          <span className="text-[10px] text-slate-400 shrink-0 font-medium">
                            {new Date(t.dueDate).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                          </span>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </div>
          </aside>
        )}

        {/* MAIN CANVAS: CALENDAR VIEW */}
        <main className={`${showSidebar ? 'lg:col-span-9' : 'lg:col-span-12'} transition-all`}>
          {/* VIEW 1: MONTH VIEW */}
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
                  const dayEvents = filteredEvents.filter((e) => {
                    const eDate = new Date(e.startDate).toISOString().slice(0, 10);
                    return eDate === item.dateStr;
                  });

                  return (
                    <div
                      key={index}
                      onClick={() => openCreateModal(`${item.dateStr}T09:00`)}
                      className={`min-h-[110px] p-2 transition cursor-pointer flex flex-col justify-between ${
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
                        {dayEvents.length > 0 && (
                          <span className="text-[10px] text-slate-400 font-bold">
                            {dayEvents.length}
                          </span>
                        )}
                      </div>

                      {/* Event Chips */}
                      <div className="space-y-1 mt-1 overflow-hidden">
                        {dayEvents.slice(0, 3).map((ev) => (
                          <div
                            key={ev._id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedEvent(ev);
                            }}
                            className="px-1.5 py-0.5 rounded text-[10px] font-semibold truncate border shadow-2xs hover:scale-102 transition"
                            style={{
                              backgroundColor: `${ev.color || '#6366f1'}20`,
                              borderColor: `${ev.color || '#6366f1'}40`,
                              color: ev.color || '#6366f1',
                            }}
                          >
                            <span className="font-extrabold mr-1">
                              {new Date(ev.startDate).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                            </span>
                            {ev.title}
                          </div>
                        ))}
                        {dayEvents.length > 3 && (
                          <p className="text-[9px] text-slate-500 dark:text-zinc-400 pl-1 font-bold">
                            +{dayEvents.length - 3} more
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* VIEW 2: WEEK VIEW (Google Calendar Signature Grid with Live Red Current-Time Line) */}
          {viewMode === 'week' && (
            <div className="rounded-3xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm overflow-hidden">
              {/* Week Day Header */}
              <div className="grid grid-cols-8 border-b border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 text-center py-2 text-xs">
                <div className="text-slate-400 font-bold py-1">GMT</div>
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
                  <div key={hr} className="grid grid-cols-8 min-h-[52px]">
                    <div className="p-1.5 text-right text-[11px] font-bold text-slate-400 border-r border-slate-100 dark:border-zinc-800 select-none">
                      {hr > 12 ? `${hr - 12} PM` : hr === 12 ? '12 PM' : `${hr} AM`}
                    </div>

                    {weekDays.map((d, dIdx) => {
                      const hourEvents = filteredEvents.filter((ev) => {
                        const evDate = new Date(ev.startDate);
                        const matchDate = evDate.toISOString().slice(0, 10) === d.dateStr;
                        const matchHour = evDate.getHours() === hr;
                        return matchDate && matchHour;
                      });

                      const isCurrentHourSlot =
                        d.isToday && nowTime.getHours() === hr;

                      return (
                        <div
                          key={dIdx}
                          onClick={() => openCreateModal(`${d.dateStr}T${String(hr).padStart(2, '0')}:00`)}
                          className={`relative border-r border-slate-100 dark:border-zinc-800/80 p-1 hover:bg-indigo-50/20 dark:hover:bg-indigo-950/20 cursor-pointer transition`}
                        >
                          {/* Google Calendar Current Time Red Hairline */}
                          {isCurrentHourSlot && (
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

                          {/* Events inside this hour */}
                          {hourEvents.map((ev) => (
                            <div
                              key={ev._id}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedEvent(ev);
                              }}
                              className="mb-1 p-1.5 rounded-lg text-xs font-bold border shadow-xs truncate hover:scale-102 transition"
                              style={{
                                backgroundColor: `${ev.color || '#6366f1'}25`,
                                borderColor: `${ev.color || '#6366f1'}60`,
                                color: ev.color || '#6366f1',
                              }}
                            >
                              <p className="truncate text-[11px] font-black">{ev.title}</p>
                              <p className="text-[9px] opacity-80">
                                {formatTimeSpan(ev.startDate, ev.endDate, ev.allDay)}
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

          {/* VIEW 3: DAY VIEW (Detailed Single Day Hourly Blocks) */}
          {viewMode === 'day' && (
            <div className="rounded-3xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between bg-slate-50 dark:bg-zinc-950/60">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-black text-sm">
                    {currentDate.getDate()}
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {currentDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {filteredEvents.filter((e) => new Date(e.startDate).toISOString().slice(0, 10) === currentDate.toISOString().slice(0, 10)).length} events scheduled
                    </p>
                  </div>
                </div>
              </div>

              {/* Day Hourly list */}
              <div className="max-h-[620px] overflow-y-auto divide-y divide-slate-100 dark:divide-zinc-800">
                {HOURS.map((hr) => {
                  const dayEvents = filteredEvents.filter((ev) => {
                    const evDate = new Date(ev.startDate);
                    return (
                      evDate.toISOString().slice(0, 10) === currentDate.toISOString().slice(0, 10) &&
                      evDate.getHours() === hr
                    );
                  });

                  const isToday = currentDate.toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10);
                  const isCurrentHour = isToday && nowTime.getHours() === hr;

                  return (
                    <div
                      key={hr}
                      onClick={() => openCreateModal(`${currentDate.toISOString().slice(0, 10)}T${String(hr).padStart(2, '0')}:00`)}
                      className="grid grid-cols-12 min-h-[60px] p-2 hover:bg-slate-50 dark:hover:bg-zinc-800/40 cursor-pointer relative"
                    >
                      <div className="col-span-2 sm:col-span-1 text-right pr-3 text-xs font-bold text-slate-400 select-none">
                        {hr > 12 ? `${hr - 12} PM` : hr === 12 ? '12 PM' : `${hr} AM`}
                      </div>

                      <div className="col-span-10 sm:col-span-11 relative space-y-1">
                        {/* Red hairline */}
                        {isCurrentHour && (
                          <div
                            className="absolute left-0 right-0 z-20 flex items-center pointer-events-none"
                            style={{ top: `${(nowTime.getMinutes() / 60) * 100}%` }}
                          >
                            <div className="w-2.5 h-2.5 rounded-full bg-red-500 -ml-1 shadow-sm" />
                            <div className="h-0.5 flex-1 bg-red-500" />
                          </div>
                        )}

                        {dayEvents.map((ev) => (
                          <div
                            key={ev._id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedEvent(ev);
                            }}
                            className="p-2 rounded-xl text-xs font-bold border shadow-xs flex items-center justify-between"
                            style={{
                              backgroundColor: `${ev.color || '#6366f1'}15`,
                              borderColor: `${ev.color || '#6366f1'}40`,
                              color: ev.color || '#6366f1',
                            }}
                          >
                            <div>
                              <p className="font-black text-sm">{ev.title}</p>
                              <p className="text-xs opacity-80 mt-0.5">
                                {formatTimeSpan(ev.startDate, ev.endDate, ev.allDay)} {ev.location ? `• 📍 ${ev.location}` : ''}
                              </p>
                            </div>
                            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-md font-bold bg-white/60 dark:bg-zinc-800/60">
                              {ev.category}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* VIEW 4: AGENDA / SCHEDULE VIEW (Chronological Event Feed) */}
          {viewMode === 'agenda' && (
            <div className="rounded-3xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm p-6 space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">Upcoming Agenda</h3>
                  <p className="text-xs text-slate-400">All planned syncs, deadlines, and milestones</p>
                </div>
                <button
                  onClick={() => openCreateModal()}
                  className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
                >
                  <Plus size={14} />
                  <span>Add Event</span>
                </button>
              </div>

              {filteredEvents.length === 0 ? (
                <div className="py-16 text-center text-slate-400 dark:text-zinc-500 space-y-2">
                  <CalendarIcon size={36} className="mx-auto opacity-40" />
                  <p className="font-bold text-sm">No scheduled events found</p>
                  <p className="text-xs max-w-sm mx-auto">
                    Click "Create" or select any calendar slot to schedule meetings, tasks, and deadlines.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredEvents
                    .slice()
                    .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))
                    .map((ev) => {
                      const dt = new Date(ev.startDate);
                      const isPast = dt < new Date();
                      return (
                        <div
                          key={ev._id}
                          onClick={() => setSelectedEvent(ev)}
                          className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700/80 hover:border-indigo-400 cursor-pointer transition flex items-center justify-between gap-4 group"
                        >
                          <div className="flex items-center gap-4">
                            <div
                              className="w-12 h-12 rounded-2xl flex flex-col items-center justify-center font-black text-white shrink-0 shadow-sm"
                              style={{ backgroundColor: ev.color || '#6366f1' }}
                            >
                              <span className="text-[10px] uppercase tracking-wider">
                                {dt.toLocaleDateString('en-US', { month: 'short' })}
                              </span>
                              <span className="text-base leading-none">{dt.getDate()}</span>
                            </div>

                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                                  {ev.title}
                                </h4>
                                <span
                                  className="text-[10px] font-extrabold px-2 py-0.2 rounded-md uppercase"
                                  style={{
                                    backgroundColor: `${ev.color || '#6366f1'}20`,
                                    color: ev.color || '#6366f1',
                                  }}
                                >
                                  {ev.category}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-zinc-400">
                                <span className="flex items-center gap-1 font-semibold">
                                  <Clock size={12} className="text-indigo-500" />
                                  {formatTimeSpan(ev.startDate, ev.endDate, ev.allDay)}
                                </span>
                                {ev.location && (
                                  <span className="flex items-center gap-1">
                                    <MapPin size={12} className="text-cyan-500" />
                                    {ev.location}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteEvent(ev._id);
                              }}
                              className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 opacity-0 group-hover:opacity-100 transition"
                              title="Delete event"
                            >
                              <Trash2 size={15} />
                            </button>
                            <span className="text-slate-400 group-hover:translate-x-1 transition-transform">
                              <ChevronRight size={16} />
                            </span>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* 3. ADD EVENT MODAL (Enhanced with All-Day & Google Palette) */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn"
          onClick={() => setShowModal(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
                  <CalendarIcon size={16} />
                </div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">Schedule Event</h3>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateEvent} className="space-y-4 mt-4 max-h-[75vh] overflow-y-auto pr-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Event Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Sprint Review & Product Sync"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-zinc-100 outline-none"
                />
              </div>

              {/* Meeting Mode Switcher: Personal vs Online vs Offline */}
              <div className="p-1 bg-slate-100 dark:bg-zinc-800 rounded-2xl flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setMeetingType('none');
                    setCategory('Work');
                    setColor('#6366f1');
                  }}
                  className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    meetingType === 'none'
                      ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <CalendarIcon size={13} />
                  <span>Personal</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMeetingType('online');
                    setCategory('Meeting');
                    setColor('#06b6d4');
                    if (!meetingUrl) generateJitsiRoom();
                  }}
                  className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    meetingType === 'online'
                      ? 'bg-cyan-500 text-white shadow-xs'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-cyan-600 dark:hover:text-cyan-400'
                  }`}
                >
                  <Video size={13} />
                  <span>Online Call</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMeetingType('offline');
                    setCategory('Meeting');
                    setColor('#f59e0b');
                    if (!roomLocation) setRoomLocation('Main Conference Room (Floor 2)');
                  }}
                  className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    meetingType === 'offline'
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-amber-600 dark:hover:text-amber-400'
                  }`}
                >
                  <Building size={13} />
                  <span>In-Person Room</span>
                </button>
              </div>

              {/* Online Video Link Settings */}
              {meetingType === 'online' && (
                <div className="p-3.5 rounded-2xl bg-cyan-50/70 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800/60 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-cyan-950 dark:text-cyan-200 flex items-center gap-1.5">
                      <Video size={14} className="text-cyan-600 dark:text-cyan-400" />
                      <span>Video Call Link (Jitsi / Meet / Zoom)</span>
                    </label>
                    <button
                      type="button"
                      onClick={generateJitsiRoom}
                      className="text-[11px] font-bold text-cyan-700 dark:text-cyan-300 hover:underline flex items-center gap-1"
                    >
                      <span>🔄 New Link</span>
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
                        className="px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center gap-1 shrink-0 shadow-2xs"
                      >
                        <ExternalLink size={12} />
                        <span>Test</span>
                      </a>
                    )}
                  </div>
                  <p className="text-[10px] text-cyan-800/80 dark:text-cyan-300/70">
                    ⚡ Instant encrypted WebRTC video call. No login or installation required for attendees.
                  </p>
                </div>
              )}

              {/* In-Person Room Booking Settings */}
              {meetingType === 'offline' && (
                <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 space-y-2.5">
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

              {/* Team Attendees Selection (When scheduling a meeting) */}
              {meetingType !== 'none' && (
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700/80 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
                      <Users size={14} className="text-indigo-600 dark:text-indigo-400" />
                      <span>Invite Team Members</span>
                    </label>
                    {teamsList.length > 0 && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const curTeam = teamsList.find((t) => t._id === selectedTeamId) || teamsList[0];
                            const all = (curTeam?.members || []).map((m) => ({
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
                    )}
                  </div>

                  {teamsList.length > 1 && (
                    <div>
                      <select
                        value={selectedTeamId}
                        onChange={(e) => setSelectedTeamId(e.target.value)}
                        className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-800 dark:text-zinc-200 outline-none"
                      >
                        {teamsList.map((t) => (
                          <option key={t._id} value={t._id}>
                            Team: {t.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Team Member Chips */}
                  {(() => {
                    const activeTeam = teamsList.find((t) => t._id === selectedTeamId) || teamsList[0];
                    const members = activeTeam?.members || [];
                    if (members.length === 0) {
                      return (
                        <p className="text-[11px] text-slate-400 italic">
                          No team members found. Go to Teams page to invite members.
                        </p>
                      );
                    }
                    return (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {members.map((m) => {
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
                              <span className="w-4 h-4 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] flex items-center justify-center font-bold">
                                {(m.name || m.email)[0].toUpperCase()}
                              </span>
                              <span>{m.name || m.email.split('@')[0]}</span>
                              {isSelected && <span>✓</span>}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {/* Meeting Agenda bullets */}
                  <div className="pt-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                      Meeting Agenda & Key Objectives
                    </label>
                    <textarea
                      rows={2}
                      value={agenda}
                      onChange={(e) => setAgenda(e.target.value)}
                      placeholder="1. Review sprint goals&#10;2. Blockers and dependencies&#10;3. Action item sign-offs"
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl p-2.5 text-xs text-slate-900 dark:text-zinc-100 outline-none resize-none font-mono"
                    />
                  </div>

                  {/* Auto-create collaborative note checkbox */}
                  <label className="flex items-center gap-2 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={autoCreateNote}
                      onChange={(e) => setAutoCreateNote(e.target.checked)}
                      className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                      Auto-create structured Meeting Note in Seyal Notes 📝
                    </span>
                  </label>
                </div>
              )}

              {/* All-Day Checkbox */}
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allDay}
                    onChange={(e) => setAllDay(e.target.checked)}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                    All-Day Event
                  </span>
                </label>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-semibold">
                  <span>Quick duration:</span>
                  {[30, 60, 120].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        if (startDate) {
                          const e = new Date(new Date(startDate).getTime() + mins * 60 * 1000).toISOString().slice(0, 16);
                          setEndDate(e);
                        }
                      }}
                      className="px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-200 text-[10px]"
                    >
                      {mins >= 60 ? `${mins / 60}h` : `${mins}m`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Start & End Date Inputs */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Start Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    End Time
                  </label>
                  <input
                    type="datetime-local"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
                  />
                </div>
              </div>

              {/* Category & Google Color Palette */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat.name} value={cat.name}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Color Tag
                  </label>
                  <div className="flex items-center gap-1.5 mt-1">
                    {GOOGLE_PALETTE.map((c) => (
                      <button
                        type="button"
                        key={c}
                        onClick={() => setColor(c)}
                        style={{ backgroundColor: c }}
                        className={`w-6 h-6 rounded-full transition ${
                          color === c ? 'ring-2 ring-slate-800 dark:ring-white scale-110 shadow-sm' : 'opacity-70 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {meetingType === 'none' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Location / Link
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Office / Café / Zoom"
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Description / General Notes
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Add meeting agenda or notes..."
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl p-3 text-xs text-slate-900 dark:text-zinc-100 outline-none resize-none"
                />
              </div>

              {/* Event Alerts: Reminder & Alarm Options */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 space-y-3">
                <span className="text-[11px] font-bold text-slate-800 dark:text-zinc-200 uppercase tracking-wider block">
                  Alerts & Reminders
                </span>

                <div className="space-y-2">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={addReminder}
                      onChange={(e) => setAddReminder(e.target.checked)}
                      className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-zinc-200">
                      <Bell size={13} className="text-amber-500" />
                      <span>Create Reminder notification</span>
                    </div>
                  </label>

                  {addReminder && (
                    <div className="pl-6.5 flex items-center gap-2">
                      <span className="text-[11px] text-slate-500 dark:text-zinc-400">Notify me:</span>
                      <select
                        value={reminderMinutesBefore}
                        onChange={(e) => setReminderMinutesBefore(Number(e.target.value))}
                        className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg px-2.5 py-1 text-xs text-slate-900 dark:text-zinc-100 outline-none"
                      >
                        <option value={0}>At time of event</option>
                        <option value={10}>10 minutes before</option>
                        <option value={15}>15 minutes before</option>
                        <option value={30}>30 minutes before</option>
                        <option value={60}>1 hour before</option>
                        <option value={1440}>1 day before</option>
                      </select>
                    </div>
                  )}
                </div>

                <div>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={addAlarm}
                      onChange={(e) => setAddAlarm(e.target.checked)}
                      className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-zinc-200">
                      <AlarmClock size={13} className="text-rose-500" />
                      <span>Set Audio Alarm at start time</span>
                    </div>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm"
                >
                  Save Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. EVENT DETAILS MODAL */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-md w-full p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-1.5 flex-wrap">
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
              </div>
              <button
                onClick={() => setSelectedEvent(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="my-4 space-y-3 max-h-[70vh] overflow-y-auto pr-1">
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
                  {' — '}
                  {new Date(selectedEvent.endDate).toLocaleTimeString([], {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              {/* Online Video Call Banner */}
              {selectedEvent.meetingUrl && (
                <div className="p-3.5 rounded-2xl bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800 flex items-center justify-between gap-3 shadow-2xs">
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] uppercase font-bold text-cyan-600 dark:text-cyan-400 block">
                      Video Meeting Link
                    </span>
                    <span className="text-xs font-semibold text-cyan-950 dark:text-cyan-100 truncate block">
                      {selectedEvent.meetingUrl}
                    </span>
                  </div>
                  <a
                    href={selectedEvent.meetingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 shadow-sm"
                  >
                    <Video size={13} />
                    <span>Join Call 📹</span>
                  </a>
                </div>
              )}

              {/* In-Person Booked Room Banner */}
              {(selectedEvent.roomLocation || (selectedEvent.meetingType === 'offline' && selectedEvent.location)) && (
                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200 font-semibold shadow-2xs">
                  <Building size={16} className="text-amber-600 dark:text-amber-400 shrink-0" />
                  <div>
                    <span className="text-[10px] uppercase font-bold text-amber-600 dark:text-amber-400 block">
                      Booked Office Room
                    </span>
                    <span>{selectedEvent.roomLocation || selectedEvent.location}</span>
                  </div>
                </div>
              )}

              {selectedEvent.location && !selectedEvent.roomLocation && selectedEvent.meetingType === 'none' && (
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-300">
                  <MapPin size={14} className="text-cyan-600 dark:text-cyan-400 shrink-0" />
                  <span>{selectedEvent.location}</span>
                </div>
              )}

              {/* Meeting Agenda & Objectives */}
              {selectedEvent.agenda && selectedEvent.agenda.length > 0 && (
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 block">
                    📋 Agenda & Key Objectives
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

              {selectedEvent.description && (
                <p className="text-xs text-slate-600 dark:text-zinc-400 bg-slate-50 dark:bg-zinc-800 p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 leading-relaxed">
                  {selectedEvent.description}
                </p>
              )}

              {/* 1-Click Phone/External Calendar Download (.ics) */}
              <button
                type="button"
                onClick={() => generateIcsFile(selectedEvent)}
                className="w-full py-2 px-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 font-bold text-xs flex items-center justify-center gap-2 transition"
              >
                <Download size={13} />
                <span>Sync to Phone / Calendar (.ics)</span>
              </button>

              {/* Connected Meeting Notes Action (Calendar ⟷ Notes Bridge) */}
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
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-zinc-800">
              <button
                onClick={() => handleDeleteEvent(selectedEvent._id)}
                className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 transition"
              >
                <Trash2 size={14} />
                <span>Delete</span>
              </button>
              <button
                onClick={() => setSelectedEvent(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
