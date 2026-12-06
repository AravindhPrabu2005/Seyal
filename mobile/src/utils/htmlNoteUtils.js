/**
 * Clean HTML <-> Plain Text & Block Parser utilities for Seyal Mobile Notes
 * Ensures notes authored on the Web/PWA rich-text editor render cleanly without raw HTML tags.
 */

const ENTITY_MAP = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
  '&apos;': "'",
  '&mdash;': '—',
  '&ndash;': '–',
  '&rarr;': '→',
  '&larr;': '←',
  '&bull;': '•',
  '&hellip;': '…',
};

export function decodeHtmlEntities(str = '') {
  if (!str) return '';
  return String(str)
    .replace(/&(nbsp|amp|lt|gt|quot|#39|#x27|apos|mdash|ndash|rarr|larr|bull|hellip);/gi, (m) => {
      return ENTITY_MAP[m.toLowerCase()] || m;
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return isNaN(code) ? '' : String.fromCharCode(code);
    });
}

/**
 * Strip HTML cleanly for note card preview snippets (preserves spaces across block boundaries)
 */
export function htmlToSnippet(html = '', maxLen = 140) {
  if (!html) return '';
  const withSpaces = String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|blockquote|tr)>/gi, ' ')
    .replace(/<[^>]+>/g, '');

  const decoded = decodeHtmlEntities(withSpaces).replace(/\s+/g, ' ').trim();
  if (!decoded) return '';
  return decoded.length > maxLen ? decoded.slice(0, maxLen).trim() + '...' : decoded;
}

/**
 * Parse HTML into inline styled spans (bold, italic, underline, strike, code, mark)
 */
export function parseInlineRuns(html = '') {
  const runs = [];
  if (!html) return runs;

  // Replace <br> with newline
  const normalized = String(html).replace(/<br\s*\/?>/gi, '\n');
  const tagRegex = /<(\/?)(strong|b|em|i|u|s|del|strike|code|mark|a|span)([^>]*)>/gi;

  let lastIdx = 0;
  const styleStack = {
    bold: 0,
    italic: 0,
    underline: 0,
    strike: 0,
    code: 0,
    highlight: 0,
  };

  let match;
  while ((match = tagRegex.exec(normalized)) !== null) {
    if (match.index > lastIdx) {
      const chunk = decodeHtmlEntities(
        normalized.slice(lastIdx, match.index).replace(/<[^>]+>/g, '')
      );
      if (chunk) {
        runs.push({
          text: chunk,
          bold: styleStack.bold > 0,
          italic: styleStack.italic > 0,
          underline: styleStack.underline > 0,
          strike: styleStack.strike > 0,
          code: styleStack.code > 0,
          highlight: styleStack.highlight > 0,
        });
      }
    }

    const isClose = match[1] === '/';
    const tag = match[2].toLowerCase();
    const delta = isClose ? -1 : 1;

    if (tag === 'strong' || tag === 'b') styleStack.bold = Math.max(0, styleStack.bold + delta);
    else if (tag === 'em' || tag === 'i') styleStack.italic = Math.max(0, styleStack.italic + delta);
    else if (tag === 'u') styleStack.underline = Math.max(0, styleStack.underline + delta);
    else if (tag === 's' || tag === 'del' || tag === 'strike')
      styleStack.strike = Math.max(0, styleStack.strike + delta);
    else if (tag === 'code') styleStack.code = Math.max(0, styleStack.code + delta);
    else if (tag === 'mark') styleStack.highlight = Math.max(0, styleStack.highlight + delta);

    lastIdx = tagRegex.lastIndex;
  }

  if (lastIdx < normalized.length) {
    const tail = decodeHtmlEntities(normalized.slice(lastIdx).replace(/<[^>]+>/g, ''));
    if (tail) {
      runs.push({
        text: tail,
        bold: styleStack.bold > 0,
        italic: styleStack.italic > 0,
        underline: styleStack.underline > 0,
        strike: styleStack.strike > 0,
        code: styleStack.code > 0,
        highlight: styleStack.highlight > 0,
      });
    }
  }

  return runs;
}

/**
 * Parse rich HTML content from PWA editor into structured blocks for native rendering
 */
export function parseHtmlToBlocks(html = '') {
  if (!html || !String(html).trim()) return [];
  const raw = String(html).trim();

  // If plain text with no HTML tags at all
  if (!/<[a-z][\s\S]*>/i.test(raw)) {
    return raw.split(/\r?\n/).map((line, i) => ({
      id: `txt-${i}`,
      type: line.trim() === '' ? 'spacer' : 'paragraph',
      runs: [{ text: decodeHtmlEntities(line) }],
    }));
  }

  const blocks = [];
  // Tokenize top-level HTML blocks cleanly
  const blockPattern =
    /<(h1|h2|h3|h4|blockquote|pre|hr|ul|ol|div|p)(?:\s[^>]*)?>([\s\S]*?)<\/\1>|<hr\s*\/?>/gi;

  let cursor = 0;
  let match;
  let idx = 0;

  while ((match = blockPattern.exec(raw)) !== null) {
    if (match.index > cursor) {
      const between = raw.slice(cursor, match.index).trim();
      const plainBetween = decodeHtmlEntities(
        between.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
      ).trim();
      if (plainBetween) {
        blocks.push({
          id: `b-${idx++}`,
          type: 'paragraph',
          runs: parseInlineRuns(between),
        });
      }
    }

    const fullTag = match[0];
    if (/^<hr/i.test(fullTag)) {
      blocks.push({ id: `b-${idx++}`, type: 'hr' });
      cursor = blockPattern.lastIndex;
      continue;
    }

    const tag = match[1].toLowerCase();
    const inner = match[2] || '';

    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
      blocks.push({
        id: `b-${idx++}`,
        type: tag,
        runs: parseInlineRuns(inner),
      });
    } else if (tag === 'blockquote') {
      blocks.push({
        id: `b-${idx++}`,
        type: 'blockquote',
        runs: parseInlineRuns(inner),
      });
    } else if (tag === 'pre') {
      const codeText = decodeHtmlEntities(inner.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''));
      blocks.push({
        id: `b-${idx++}`,
        type: 'code',
        text: codeText,
      });
    } else if (tag === 'ul' || tag === 'ol') {
      const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
      let liMatch;
      let itemIndex = 1;
      while ((liMatch = liRegex.exec(inner)) !== null) {
        const liInner = liMatch[1];
        const hasCheckbox = /type=["']checkbox["']/i.test(liInner);
        if (hasCheckbox) {
          const checked = /checked/i.test(liInner);
          blocks.push({
            id: `b-${idx++}`,
            type: 'checklist',
            checked,
            runs: parseInlineRuns(liInner.replace(/<input[^>]*>/gi, '')),
          });
        } else {
          blocks.push({
            id: `b-${idx++}`,
            type: tag === 'ol' ? 'ol_item' : 'ul_item',
            index: itemIndex++,
            runs: parseInlineRuns(liInner),
          });
        }
      }
    } else if (tag === 'div') {
      const isChecklist = /class=["'][^"']*checklist-item/i.test(fullTag) || /type=["']checkbox["']/i.test(inner);
      const isCallout = /class=["'][^"']*callout-box/i.test(fullTag);

      if (isChecklist) {
        const checked = /checked/i.test(inner);
        blocks.push({
          id: `b-${idx++}`,
          type: 'checklist',
          checked,
          rawFragment: fullTag,
          runs: parseInlineRuns(inner.replace(/<input[^>]*>/gi, '')),
        });
      } else if (isCallout) {
        blocks.push({
          id: `b-${idx++}`,
          type: 'callout',
          runs: parseInlineRuns(inner),
        });
      } else {
        // Recursive flatten if nested blocks inside div, or simple paragraph
        const nestedHasBlocks = /<(h[1-4]|p|ul|ol|div|blockquote|pre)/i.test(inner);
        if (nestedHasBlocks) {
          const nested = parseHtmlToBlocks(inner);
          nested.forEach((nb) => blocks.push({ ...nb, id: `b-${idx++}` }));
        } else {
          const runs = parseInlineRuns(inner);
          if (runs.length > 0) {
            blocks.push({ id: `b-${idx++}`, type: 'paragraph', runs });
          }
        }
      }
    } else if (tag === 'p') {
      const runs = parseInlineRuns(inner);
      blocks.push({
        id: `b-${idx++}`,
        type: runs.length === 0 ? 'spacer' : 'paragraph',
        runs,
      });
    }

    cursor = blockPattern.lastIndex;
  }

  if (cursor < raw.length) {
    const rest = raw.slice(cursor).trim();
    const plainRest = decodeHtmlEntities(
      rest.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
    ).trim();
    if (plainRest) {
      blocks.push({
        id: `b-${idx++}`,
        type: 'paragraph',
        runs: parseInlineRuns(rest),
      });
    }
  }

  return blocks;
}

/**
 * Convert HTML to clean, human-readable editable text (NO raw HTML tags!)
 */
export function htmlToEditableText(html = '') {
  if (!html) return '';
  const blocks = parseHtmlToBlocks(html);
  if (blocks.length === 0) {
    return decodeHtmlEntities(String(html).replace(/<[^>]+>/g, ''));
  }

  return blocks
    .map((b) => {
      if (b.type === 'hr') return '---';
      if (b.type === 'spacer') return '';
      if (b.type === 'code') return `\`\`\`\n${b.text || ''}\n\`\`\``;
      const text = (b.runs || []).map((r) => r.text).join('').trim();
      if (b.type === 'h1') return `# ${text}`;
      if (b.type === 'h2') return `## ${text}`;
      if (b.type === 'h3' || b.type === 'h4') return `### ${text}`;
      if (b.type === 'blockquote') return `> ${text}`;
      if (b.type === 'callout') return `💡 ${text}`;
      if (b.type === 'ul_item') return `• ${text}`;
      if (b.type === 'ol_item') return `${b.index}. ${text}`;
      if (b.type === 'checklist') return `${b.checked ? '[x]' : '[ ]'} ${text}`;
      return text;
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function escapeHtml(text = '') {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Convert clean human-edited text back into semantic HTML compatible with Web/PWA Notes
 */
export function editableTextToHtml(text = '') {
  if (!text || !text.trim()) return '';
  const lines = String(text).split(/\r?\n/);
  const out = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      out.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      out.push('</ol>');
      inOl = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeLists();
      continue;
    }

    if (line === '---') {
      closeLists();
      out.push('<hr/>');
    } else if (line.startsWith('### ')) {
      closeLists();
      out.push(`<h3>${escapeHtml(line.slice(4))}</h3>`);
    } else if (line.startsWith('## ')) {
      closeLists();
      out.push(`<h2>${escapeHtml(line.slice(3))}</h2>`);
    } else if (line.startsWith('# ')) {
      closeLists();
      out.push(`<h1>${escapeHtml(line.slice(2))}</h1>`);
    } else if (line.startsWith('> ')) {
      closeLists();
      out.push(`<blockquote>${escapeHtml(line.slice(2))}</blockquote>`);
    } else if (/^\[([ xX])\]\s+/.test(line)) {
      closeLists();
      const checked = /^\[[xX]\]/.test(line);
      const label = line.replace(/^\[([ xX])\]\s+/, '');
      out.push(
        `<div class="checklist-item"><input type="checkbox"${checked ? ' checked' : ''}/> <span>${escapeHtml(label)}</span></div>`
      );
    } else if (/^[•\-\*]\s+/.test(line)) {
      if (inOl) {
        out.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        out.push('<ul>');
        inUl = true;
      }
      out.push(`<li>${escapeHtml(line.replace(/^[•\-\*]\s+/, ''))}</li>`);
    } else if (/^\d+\.\s+/.test(line)) {
      if (inUl) {
        out.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        out.push('<ol>');
        inOl = true;
      }
      out.push(`<li>${escapeHtml(line.replace(/^\d+\.\s+/, ''))}</li>`);
    } else {
      closeLists();
      out.push(`<p>${escapeHtml(line)}</p>`);
    }
  }

  closeLists();
  return out.join('');
}

/**
 * Toggle a checklist item inside HTML content when user taps it in Read View
 */
export function toggleChecklistInHtml(html = '', targetIndex = 0) {
  let count = 0;
  return String(html).replace(/<input([^>]*type=["']checkbox["'][^>]*)>/gi, (full, attrs) => {
    if (count === targetIndex) {
      count++;
      if (/checked/i.test(attrs)) {
        return `<input${attrs.replace(/\s*checked(=["'][^"']*["'])?/gi, '')}>`;
      } else {
        return `<input${attrs} checked>`;
      }
    }
    count++;
    return full;
  });
}
