import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { api } from '../../api';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';

export const TeamCalendarPage = () => {
  const { activeTeam, activeTeamId } = useWorkspace();
  const { toast } = useNotification();
  const navigate = useNavigate();

  const [events, setEvents] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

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

  // Auto-init video room when opening modal
  const openScheduleModal = (mode = 'online') => {
    sounds.playClick();
    setMeetingType(mode);
    setCategory('Team Meeting');
    setColor(mode === 'online' ? '#06b6d4' : mode === 'offline' ? '#f59e0b' : '#6366f1');
    const now = new Date();
    now.setMinutes(0, 0, 0);
    now.setHours(now.getHours() + 1);
    const startStr = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const endStr = new Date(now.getTime() + 60 * 60 * 1000 - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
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
        toast('Meeting note created! Opening in Notes... 📝', 'success');
        navigate(`/notes?id=${res.data._id}`);
      }
    } catch (err) {
      toast('Failed to create meeting note', 'error');
    }
  };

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
      toast('Event removed', 'info');
    } catch (err) {
      toast('Failed to delete event', 'error');
    }
  };

  // Combine events and deadlines
  const deadlineEvents = tasks
    .filter((t) => t.deadline)
    .map((t) => ({
      _id: `task-${t._id}`,
      title: `Task Deadline: ${t.title}`,
      startDate: t.deadline,
      endDate: t.deadline,
      category: 'Task Deadline',
      color: t.priority === 'urgent' ? '#ef4444' : '#f59e0b',
      isTask: true,
      assignee: t.assignedTo?.name,
    }));

  const allCalendarItems = [...events, ...deadlineEvents].sort(
    (a, b) => new Date(a.startDate) - new Date(b.startDate)
  );

  return (
    <div className="space-y-6 pb-12">
      {/* 1. HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80 dark:border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Shared Schedule
            </span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Team Calendar & Milestones
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Collaborative team schedule, sprint events, and synchronized task deadlines.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
          <button
            type="button"
            onClick={() => openScheduleModal('online')}
            className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5"
          >
            <Video size={14} />
            <span>Schedule Video Call</span>
          </button>

          <button
            type="button"
            onClick={() => openScheduleModal('offline')}
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5"
          >
            <Building size={14} />
            <span>Book Room</span>
          </button>

          <button
            type="button"
            onClick={() => openScheduleModal('none')}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 text-xs font-bold transition flex items-center gap-1.5"
          >
            <Plus size={14} />
            <span>Add Event</span>
          </button>
        </div>
      </div>

      {/* 2. CALENDAR ITEMS TIMELINE */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
          <h3 className="font-bold text-sm text-slate-800 dark:text-zinc-200 flex items-center gap-2">
            <CalendarIcon size={16} className="text-indigo-600 dark:text-indigo-400" />
            <span>Upcoming Team Schedule & Meetings ({allCalendarItems.length})</span>
          </h3>
          <span className="text-[11px] text-slate-400 font-medium">Sorted chronologically</span>
        </div>

        <div className="space-y-3">
          {allCalendarItems.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400 space-y-2">
              <p>No team events or meetings scheduled yet.</p>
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
            allCalendarItems.map((item) => (
              <div
                key={item._id}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-700/80 space-y-3 transition hover:border-indigo-400 dark:hover:border-indigo-500"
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
                  <div className="flex items-center gap-1.5 shrink-0">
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

                {/* Meeting Quick Actions Bar: Join Call, Room, Note Link, RSVP */}
                {!item.isTask && (
                  <div className="pt-2 border-t border-slate-200/60 dark:border-zinc-700/60 flex flex-wrap items-center justify-between gap-3">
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

      {/* CREATE EVENT / SCHEDULE MEETING MODAL */}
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
