/**
 * Natural Language Task Parser for Seyal's Global Search & Quick-Capture.
 * Converts human speech / fast keystrokes into structured Task objects.
 * Examples:
 *  - "Design landing page wireframes Friday !urgent @sarah #design"
 *  - "+task Deploy staging server tomorrow p:high"
 *  - "Dentist appointment in 3 days"
 */

export const parseNaturalLanguageTask = (rawText) => {
  if (!rawText || typeof rawText !== 'string') {
    return {
      title: '',
      priority: 'medium',
      dueDate: null,
      dueLabel: null,
      assignee: null,
      tag: null,
      isCommand: false,
    };
  }

  let text = rawText.trim();
  let isCommand = false;

  // 1. Detect explicit command prefixes (+task, +todo, task:, todo:, add task)
  const cmdPrefixRegex = /^(?:\+task|\+todo|\+t|task:|todo:|add task:?|new task:?)\s*/i;
  if (cmdPrefixRegex.test(text)) {
    isCommand = true;
    text = text.replace(cmdPrefixRegex, '').trim();
  }

  let priority = 'medium';
  let dueDate = null;
  let dueLabel = null;
  let assignee = null;
  let tag = null;

  // 2. Parse Priority (!urgent, !high, !med, !low, p:urgent, p:high, p1, p2, etc.)
  const priorityPatterns = [
    { regex: /(?:^|\s)(?:!urgent|p:urgent|priority:urgent|\bp1\b)(?:\s|$)/i, val: 'urgent' },
    { regex: /(?:^|\s)(?:!high|p:high|priority:high|\bp2\b)(?:\s|$)/i, val: 'high' },
    { regex: /(?:^|\s)(?:!med|!medium|p:med|p:medium|priority:medium|\bp3\b)(?:\s|$)/i, val: 'medium' },
    { regex: /(?:^|\s)(?:!low|p:low|priority:low|\bp4\b)(?:\s|$)/i, val: 'low' },
  ];

  for (const { regex, val } of priorityPatterns) {
    if (regex.test(text)) {
      priority = val;
      text = text.replace(regex, ' ').trim();
      break;
    }
  }

  // 3. Parse Assignee (@username or @email)
  const assigneeMatch = text.match(/(?:^|\s)@([a-zA-Z0-9._-]+)/);
  if (assigneeMatch) {
    assignee = assigneeMatch[1];
    text = text.replace(assigneeMatch[0], ' ').trim();
  }

  // 4. Parse Tag (#tag)
  const tagMatch = text.match(/(?:^|\s)#([a-zA-Z0-9_-]+)/);
  if (tagMatch) {
    tag = tagMatch[1];
    text = text.replace(tagMatch[0], ' ').trim();
  }

  // 5. Parse Dates (today, tomorrow, weekday names, in X days, next week, due:YYYY-MM-DD)
  const today = new Date();
  const formatYMD = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const formatFriendly = (d) => {
    return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  };

  // 5A. Explicit due:YYYY-MM-DD
  const explicitDueMatch = text.match(/(?:^|\s)due:(\d{4}-\d{2}-\d{2})(?:\s|$)/i);
  if (explicitDueMatch) {
    dueDate = explicitDueMatch[1];
    dueLabel = dueDate;
    text = text.replace(explicitDueMatch[0], ' ').trim();
  }

  // 5B. "today" / "tonight"
  if (!dueDate && /(?:^|\s)(?:today|tonight)(?:\s|$)/i.test(text)) {
    const d = new Date(today);
    dueDate = formatYMD(d);
    dueLabel = `Today (${formatFriendly(d)})`;
    text = text.replace(/(?:^|\s)(?:today|tonight)(?:\s|$)/i, ' ').trim();
  }

  // 5C. "tomorrow" / "tmrw"
  if (!dueDate && /(?:^|\s)(?:tomorrow|tmrw)(?:\s|$)/i.test(text)) {
    const d = new Date(today);
    d.setDate(d.getDate() + 1);
    dueDate = formatYMD(d);
    dueLabel = `Tomorrow (${formatFriendly(d)})`;
    text = text.replace(/(?:^|\s)(?:tomorrow|tmrw)(?:\s|$)/i, ' ').trim();
  }

  // 5D. "in X days" / "in X d"
  const inDaysMatch = text.match(/(?:^|\s)in\s+(\d+)\s*(?:days?|d)(?:\s|$)/i);
  if (!dueDate && inDaysMatch) {
    const daysToAdd = parseInt(inDaysMatch[1], 10);
    const d = new Date(today);
    d.setDate(d.getDate() + daysToAdd);
    dueDate = formatYMD(d);
    dueLabel = `In ${daysToAdd} days (${formatFriendly(d)})`;
    text = text.replace(inDaysMatch[0], ' ').trim();
  }

  // 5E. "next week"
  if (!dueDate && /(?:^|\s)next week(?:\s|$)/i.test(text)) {
    const d = new Date(today);
    d.setDate(d.getDate() + 7);
    dueDate = formatYMD(d);
    dueLabel = `Next Week (${formatFriendly(d)})`;
    text = text.replace(/(?:^|\s)next week(?:\s|$)/i, ' ').trim();
  }

  // 5F. Weekdays (monday, tuesday, wednesday, thursday, friday, saturday, sunday)
  const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const weekdayRegex = /(?:^|\s)(?:on\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?:\s|$)/i;
  const weekdayMatch = text.match(weekdayRegex);
  if (!dueDate && weekdayMatch) {
    const targetDayIndex = weekdays.indexOf(weekdayMatch[1].toLowerCase());
    if (targetDayIndex !== -1) {
      const currentDayIndex = today.getDay();
      let diff = targetDayIndex - currentDayIndex;
      if (diff <= 0) diff += 7; // next occurrence
      const d = new Date(today);
      d.setDate(d.getDate() + diff);
      dueDate = formatYMD(d);
      dueLabel = `${weekdayMatch[1].charAt(0).toUpperCase() + weekdayMatch[1].slice(1)} (${formatFriendly(d)})`;
      text = text.replace(weekdayMatch[0], ' ').trim();
    }
  }

  const cleanTitle = text.replace(/\s+/g, ' ').trim();

  return {
    title: cleanTitle,
    priority,
    dueDate,
    dueLabel,
    assignee,
    tag,
    isCommand: isCommand || Boolean(dueDate || priority !== 'medium' || assignee || tag),
  };
};
