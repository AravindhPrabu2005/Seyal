import React, { useEffect } from 'react';
import {
  X,
  Command,
  Search,
  CheckSquare,
  FileText,
  Calendar,
  Flame,
  LayoutDashboard,
  User,
  Sparkles,
  HelpCircle,
  Hash,
} from 'lucide-react';

export const ShortcutsModal = ({ isOpen, onClose }) => {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sections = [
    {
      title: 'Global Navigation',
      items: [
        { label: 'Go to Dashboard', key: 'D' },
        { label: 'Go to Tasks (To-Dos)', key: 'T' },
        { label: 'Go to Notes', key: 'N' },
        { label: 'Go to Calendar', key: 'C' },
        { label: 'Go to Habits', key: 'H' },
        { label: 'Go to Profile & Settings', key: 'P' },
      ],
    },
    {
      title: 'Search & Tools',
      items: [
        { label: 'Voice Quick-Capture', key: 'V' },
        { label: 'Global Omnisearch', key: 'Ctrl + K' },
        { label: 'Natural Language Quick Add', key: 'Enter in Search' },
        { label: 'Keyboard Shortcuts', key: '?' },
        { label: 'Close Active Modal', key: 'Esc' },
      ],
    },
    {
      title: 'Connected Notes & Tasks',
      items: [
        { label: 'Open Block Menu', key: '/' },
        { label: 'Embed Interactive Task', key: '/task' },
        { label: 'Convert Highlight to Task', key: 'Select Text' },
        { label: 'Bold Text', key: 'Ctrl + B' },
        { label: 'Italic Text', key: 'Ctrl + I' },
        { label: 'Switch To-Do Views (Gantt/Board/List)', key: 'Toolbar' },
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between bg-slate-50/70 dark:bg-zinc-800/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
              <Command size={16} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Keyboard Shortcuts</h2>
              <p className="text-xs text-slate-400 dark:text-zinc-500">Power-user hotkeys for Seyal workspace</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Shortcuts Content */}
        <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
          {sections.map((sec) => (
            <div key={sec.title} className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-400">
                {sec.title}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {sec.items.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between px-3 py-2 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-700/60 text-xs"
                  >
                    <span className="text-slate-700 dark:text-zinc-300 font-medium truncate mr-2">
                      {item.label}
                    </span>
                    <kbd className="px-2 py-0.5 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-[11px] font-mono font-bold text-slate-800 dark:text-zinc-200 shadow-2xs shrink-0">
                      {item.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-800/20 text-center text-xs text-slate-400 dark:text-zinc-400">
          Tip: Press <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-zinc-700 font-mono text-[10px]">?</kbd> anywhere in the app to reopen this guide.
        </div>
      </div>
    </div>
  );
};

export default ShortcutsModal;
