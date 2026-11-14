import React, { useEffect, useRef } from 'react';
import {
  Heading1,
  Heading2,
  Heading3,
  CheckSquare,
  List,
  ListOrdered,
  Quote,
  Code,
  Minus,
  Table,
  Info,
  Type,
  Mic,
  Volume2,
  Image as ImageIcon,
  Link2,
  Paperclip,
} from 'lucide-react';

export const SLASH_COMMANDS = [
  {
    id: 'text',
    title: 'Text',
    description: 'Plain body paragraph text',
    icon: Type,
    badge: 'Basic',
    action: 'p',
  },
  {
    id: 'h1',
    title: 'Heading 1',
    description: 'Large top-level section header',
    icon: Heading1,
    badge: '#',
    action: 'h1',
  },
  {
    id: 'h2',
    title: 'Heading 2',
    description: 'Medium subsection header',
    icon: Heading2,
    badge: '##',
    action: 'h2',
  },
  {
    id: 'h3',
    title: 'Heading 3',
    description: 'Small subsection header',
    icon: Heading3,
    badge: '###',
    action: 'h3',
  },
  {
    id: 'todo',
    title: 'To-do List',
    description: 'Interactive checklist task with checkbox',
    icon: CheckSquare,
    badge: '[ ]',
    action: 'todo',
  },
  {
    id: 'kanban_task',
    title: 'Send to Kanban Task',
    description: 'Convert or send line to To-Do Manager as a live Kanban card',
    icon: CheckSquare,
    badge: 'To-Do',
    action: 'kanban_task',
  },
  {
    id: 'task',
    title: 'Interactive Task Embed',
    description: 'Insert or create a live, interactive task card directly in note',
    icon: CheckSquare,
    badge: '⚡ Embed',
    action: 'task_embed',
  },
  {
    id: 'bullet',
    title: 'Bulleted List',
    description: 'Simple bullet point list',
    icon: List,
    badge: '•',
    action: 'ul',
  },
  {
    id: 'number',
    title: 'Numbered List',
    description: 'Ordered sequence list with numbers',
    icon: ListOrdered,
    badge: '1.',
    action: 'ol',
  },
  {
    id: 'callout',
    title: 'Callout Box',
    description: 'Notion-style highlighted insight box',
    icon: Info,
    badge: '💡',
    action: 'callout',
  },
  {
    id: 'code',
    title: 'Code Block',
    description: 'Preformatted monospace code block',
    icon: Code,
    badge: '< >',
    action: 'code',
  },
  {
    id: 'quote',
    title: 'Quote',
    description: 'Indented inspirational blockquote',
    icon: Quote,
    badge: '”',
    action: 'quote',
  },
  {
    id: 'divider',
    title: 'Divider',
    description: 'Visual horizontal dividing line',
    icon: Minus,
    badge: '---',
    action: 'divider',
  },
  {
    id: 'table',
    title: 'Table',
    description: 'Simple 3x3 responsive grid table',
    icon: Table,
    badge: 'Grid',
    action: 'table',
  },
  {
    id: 'voice',
    title: 'Voice Recording',
    description: 'Record microphone audio inside note',
    icon: Mic,
    badge: '🎙️ Voice',
    action: 'voice',
  },
  {
    id: 'audio',
    title: 'Audio File / Player',
    description: 'Upload MP3, WAV or embed audio track',
    icon: Volume2,
    badge: '🎵 Audio',
    action: 'audio',
  },
  {
    id: 'image',
    title: 'Image / Photo',
    description: 'Upload photo or insert image URL',
    icon: ImageIcon,
    badge: '🖼️ Image',
    action: 'image',
  },
  {
    id: 'attachment',
    title: 'File / Attachment',
    description: 'Attach PDF, document, spreadsheet, or archive',
    icon: Paperclip,
    badge: '📎 File',
    action: 'attachment',
  },
  {
    id: 'linkNote',
    title: 'Link to Note (`[[`)',
    description: 'Bi-directional link to another note document',
    icon: Link2,
    badge: '[[ ]]',
    action: 'linkNote',
  },
  {
    id: 'mentionTask',
    title: 'Mention Task (`@`)',
    description: 'Embed or reference a To-Do item',
    icon: CheckSquare,
    badge: '@Task',
    action: 'mentionTask',
  },
];

export const SlashCommandMenu = ({
  position,
  query = '',
  selectedIndex = 0,
  onSelect,
  onClose,
}) => {
  const menuRef = useRef(null);
  const selectedItemRef = useRef(null);

  const filtered = SLASH_COMMANDS.filter((cmd) => {
    const q = query.toLowerCase();
    return (
      cmd.id.includes(q) ||
      cmd.title.toLowerCase().includes(q) ||
      cmd.description.toLowerCase().includes(q) ||
      cmd.badge.toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    if (selectedItemRef.current) {
      selectedItemRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  if (!position) return null;

  return (
    <div
      ref={menuRef}
      style={{
        position: 'fixed',
        left: `${Math.min(window.innerWidth - 300, Math.max(20, position.x || 40))}px`,
        top: `${Math.min(window.innerHeight - 340, Math.max(60, position.y || 100))}px`,
        zIndex: 9999,
      }}
      className="w-72 max-h-80 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-100 backdrop-blur-md ring-1 ring-black/5"
    >
      <div className="px-3 py-2 bg-slate-50 dark:bg-zinc-800/80 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-zinc-400">
        <span>BASIC BLOCKS</span>
        {query ? <span>Filter: "{query}"</span> : <span>Type to filter</span>}
      </div>

      <div className="overflow-y-auto p-1.5 space-y-0.5">
        {filtered.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-400">
            No matching blocks found
          </div>
        ) : (
          filtered.map((item, idx) => {
            const Icon = item.icon;
            const isSelected = idx === selectedIndex;
            return (
              <button
                key={item.id}
                ref={isSelected ? selectedItemRef : null}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelect(item);
                }}
                className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between gap-2.5 transition text-xs ${
                  isSelected
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold ring-1 ring-indigo-500/30'
                    : 'text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                      isSelected
                        ? 'bg-indigo-600 text-white border-indigo-500 shadow-2xs'
                        : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
                    }`}
                  >
                    <Icon size={14} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-xs truncate leading-tight">{item.title}</p>
                    <p className="text-[10px] text-slate-400 dark:text-zinc-500 truncate leading-tight mt-0.5">
                      {item.description}
                    </p>
                  </div>
                </div>

                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-400 dark:text-zinc-500 shrink-0">
                  {item.badge}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

export default SlashCommandMenu;
