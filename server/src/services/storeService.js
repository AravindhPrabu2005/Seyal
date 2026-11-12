import { CollectionStore } from '../storage/dataStore.js';
import User from '../models/User.js';
import Todo from '../models/Todo.js';
import Note from '../models/Note.js';
import Reminder from '../models/Reminder.js';
import Alarm from '../models/Alarm.js';
import Habit from '../models/Habit.js';
import CalendarEvent from '../models/CalendarEvent.js';
import FocusSession from '../models/FocusSession.js';

export const userStore = new CollectionStore('users', User);
export const todoStore = new CollectionStore('todos', Todo);
export const noteStore = new CollectionStore('notes', Note);
export const reminderStore = new CollectionStore('reminders', Reminder);
export const alarmStore = new CollectionStore('alarms', Alarm);
export const habitStore = new CollectionStore('habits', Habit);
export const eventStore = new CollectionStore('events', CalendarEvent);
export const focusStore = new CollectionStore('focusSessions', FocusSession);
