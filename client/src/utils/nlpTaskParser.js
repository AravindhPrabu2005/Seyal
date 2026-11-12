// Natural Language Task & Event Parser for Seyal
// Extracts dates, times, priorities, categories, and My Day flags from casual text

export function parseNaturalLanguageTask(rawText = '') {
  if (!rawText || !rawText.trim()) {
    return {
      cleanTitle: '',
      dueDate: null,
      priority: null,
      category: null,
      isMyDay: false,
      isImportant: false,
      tags: [],
    };
  }

  let text = rawText.trim();
  const tags = [];
  let dueDate = null;
  let priority = null;
  let category = null;
  let isMyDay = false;
  let isImportant = false;

  // 1. Parse Priorities (#urgent, #high, #low, !urgent, p1, etc.)
  const priorityRegex = /(?:^|\s)(#urgent|!urgent|\bp1\b|!!!|#high|!high|\bp2\b|!!|#medium|\bp3\b|!|#low|\bp4\b)(?:\s|$)/i;
  const pMatch = text.match(priorityRegex);
  if (pMatch) {
    const rawP = pMatch[1].toLowerCase();
    if (rawP.includes('urgent') || rawP === 'p1' || rawP === '!!!') {
      priority = 'urgent';
      tags.push({ type: 'priority', label: '⚡ Urgent', color: 'bg-rose-500 text-white' });
    } else if (rawP.includes('high') || rawP === 'p2' || rawP === '!!') {
      priority = 'high';
      tags.push({ type: 'priority', label: '🔥 High', color: 'bg-amber-500 text-white' });
    } else if (rawP.includes('medium') || rawP === 'p3' || rawP === '!') {
      priority = 'medium';
      tags.push({ type: 'priority', label: '📌 Medium', color: 'bg-indigo-500 text-white' });
    } else if (rawP.includes('low') || rawP === 'p4') {
      priority = 'low';
      tags.push({ type: 'priority', label: '🌱 Low', color: 'bg-slate-500 text-white' });
    }
    text = text.replace(pMatch[0], ' ');
  }

  // 2. Parse Category (@work, @personal, @shopping, etc.)
  const categoryRegex = /(?:^|\s)@([a-zA-Z0-9_-]+)(?:\s|$)/;
  const catMatch = text.match(categoryRegex);
  if (catMatch) {
    const rawCat = catMatch[1];
    category = rawCat.charAt(0).toUpperCase() + rawCat.slice(1).toLowerCase();
    tags.push({ type: 'category', label: `📁 ${category}`, color: 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300' });
    text = text.replace(catMatch[0], ' ');
  }

  // 3. Parse Special Flags (#myday, #important, #star)
  if (/(?:^|\s)#myday(?:\s|$)/i.test(text)) {
    isMyDay = true;
    tags.push({ type: 'myday', label: '☀️ My Day', color: 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300' });
    text = text.replace(/(?:^|\s)#myday(?:\s|$)/i, ' ');
  }
  if (/(?:^|\s)(?:#important|#star)(?:\s|$)/i.test(text)) {
    isImportant = true;
    tags.push({ type: 'important', label: '⭐ Important', color: 'bg-amber-400 text-black' });
    text = text.replace(/(?:^|\s)(?:#important|#star)(?:\s|$)/i, ' ');
  }

  // 4. Parse Dates & Times
  const now = new Date();
  let targetDate = new Date();
  let hasDate = false;
  let hasTime = false;
  let hours = 17; // Default 5 PM if date is specified without time
  let minutes = 0;

  // Time extraction (e.g. at 3pm, at 3:30pm, at 14:00, 9am, 10:30am)
  const timeRegex = /(?:at\s+)?(\b\d{1,2})(?::(\d{2}))?\s*(am|pm)\b|(?:\bat\s+)(\d{1,2}):(\d{2})\b/i;
  const timeMatch = text.match(timeRegex);
  if (timeMatch) {
    hasTime = true;
    if (timeMatch[3]) {
      // 12-hour AM/PM format
      let h = parseInt(timeMatch[1], 10);
      const m = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
      const meridiem = timeMatch[3].toLowerCase();
      if (meridiem === 'pm' && h < 12) h += 12;
      if (meridiem === 'am' && h === 12) h = 0;
      hours = h;
      minutes = m;
    } else if (timeMatch[4]) {
      // 24-hour format
      hours = parseInt(timeMatch[4], 10);
      minutes = parseInt(timeMatch[5], 10);
    }
    text = text.replace(timeMatch[0], ' ');
  }

  // Date relative matchers
  const lowerText = text.toLowerCase();

  if (/\b(today|tonight)\b/i.test(text)) {
    hasDate = true;
    isMyDay = true;
    targetDate = new Date(now);
    text = text.replace(/\b(today|tonight)\b/gi, ' ');
  } else if (/\b(tomorrow|tmrw)\b/i.test(text)) {
    hasDate = true;
    targetDate = new Date(now);
    targetDate.setDate(targetDate.getDate() + 1);
    text = text.replace(/\b(tomorrow|tmrw)\b/gi, ' ');
  } else if (/\bin (\d+)\s*days?\b/i.test(text)) {
    const m = text.match(/\bin (\d+)\s*days?\b/i);
    const daysToAdd = parseInt(m[1], 10);
    hasDate = true;
    targetDate = new Date(now);
    targetDate.setDate(targetDate.getDate() + daysToAdd);
    text = text.replace(m[0], ' ');
  } else if (/\bin (\d+)\s*weeks?\b/i.test(text)) {
    const m = text.match(/\bin (\d+)\s*weeks?\b/i);
    const weeksToAdd = parseInt(m[1], 10);
    hasDate = true;
    targetDate = new Date(now);
    targetDate.setDate(targetDate.getDate() + weeksToAdd * 7);
    text = text.replace(m[0], ' ');
  } else {
    // Days of week (e.g. next monday, this friday, on sunday)
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const dayRegex = /\b(?:on\s+|next\s+|this\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i;
    const dayMatch = text.match(dayRegex);
    if (dayMatch) {
      hasDate = true;
      const targetDay = dayNames.indexOf(dayMatch[1].toLowerCase());
      const currentDay = now.getDay();
      let diff = targetDay - currentDay;
      if (diff <= 0) diff += 7; // Next occurrence
      targetDate = new Date(now);
      targetDate.setDate(targetDate.getDate() + diff);
      text = text.replace(dayMatch[0], ' ');
    }
  }

  if (hasDate || hasTime) {
    targetDate.setHours(hours, minutes, 0, 0);
    dueDate = targetDate.toISOString();

    const dateFormatted = targetDate.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    const timeFormatted = hasTime
      ? targetDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
      : '';

    tags.push({
      type: 'date',
      label: `📅 ${dateFormatted}${timeFormatted ? ' at ' + timeFormatted : ''}`,
      color: 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300',
    });
  }

  // Clean trailing punctuation and multiple spaces
  const cleanTitle = text.replace(/\s+/g, ' ').trim();

  return {
    cleanTitle: cleanTitle || rawText.trim(),
    dueDate,
    priority,
    category,
    isMyDay,
    isImportant,
    tags,
  };
}
