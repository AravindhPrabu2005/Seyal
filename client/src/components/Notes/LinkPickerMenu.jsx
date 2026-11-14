import React, { useEffect, useRef } from 'react';
import { FileText, CheckSquare, X } from 'lucide-react';

export const LinkPickerMenu = ({
  type = 'note', // 'note' | 'task'
  position,
  query = '',
  selectedIndex = 0,
  notes = [],
  tasks = [],
  onSelectNote,
  onSelectTask,
  onClose,
}) => {
  const menuRef = useRef(null);
  const selectedItemRef = useRef(null);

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

  const isNote = type === 'note';
  const q = query.toLowerCase().trim();

  const filteredItems = isNote
    ? notes.filter((n) => (n.title || 'Untitled').toLowerCase().includes(q)).slice(0, 8)
    : tasks.filter((t) => (t.title || '').toLowerCase().includes(q)).slice(0, 8);

  return (
    <div
      ref={menuRef}
      style={{
        position: 'fixed',
        left: `${Math.min(window.innerWidth - 300, Math.max(20, position.x || 40))}px`,
        top: `${Math.min(window.innerHeight - 340, Math.max(60, position.y || 100))}px`,
        zIndex: 9999,
      }}
      className="w-72 max-h-72 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-100 backdrop-blur-md ring-1 ring-black/5"
    >
      <div className="px-3 py-2 bg-slate-50 dark:bg-zinc-800/80 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-zinc-400">
        <span>{isNote ? 'LINK TO NOTE' : type === 'task_embed' ? 'EMBED INTERACTIVE TASK' : 'MENTION TASK'}</span>
        {query ? <span>Filter: "{query}"</span> : <span>Type to search</span>}
      </div>

      <div className="overflow-y-auto p-1.5 space-y-0.5">
        {filteredItems.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-400">
            {isNote ? 'No notes found' : 'No tasks found'}
          </div>
        ) : (
          filteredItems.map((item, idx) => {
            const isSelected = idx === selectedIndex;
            return (
              <button
                key={item._id}
                ref={isSelected ? selectedItemRef : null}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  if (isNote) onSelectNote(item);
                  else onSelectTask(item);
                }}
                className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center gap-2.5 transition text-xs ${
                  isSelected
                    ? isNote
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold'
                      : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-bold'
                    : 'text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800'
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                    isNote
                      ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400'
                      : 'bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {isNote ? <FileText size={13} /> : <CheckSquare size={13} />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-xs truncate leading-tight">
                    {item.title || (isNote ? 'Untitled Note' : 'Untitled Task')}
                  </p>
                  {isNote && item.folder && (
                    <p className="text-[10px] text-slate-400 dark:text-zinc-500 truncate leading-tight mt-0.5">
                      📁 {item.folder}
                    </p>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

export default LinkPickerMenu;
