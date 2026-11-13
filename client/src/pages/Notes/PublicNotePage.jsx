import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  FileText,
  Copy,
  Check,
  ExternalLink,
  Sparkles,
  ArrowRight,
  Clock,
  User,
  Share2,
} from 'lucide-react';
import { api } from '../../api';

export const PublicNotePage = () => {
  const { shareId } = useParams();
  const [note, setNote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const fetchPublicNote = async () => {
      try {
        const res = await api.getPublicNote(shareId);
        if (res.success && res.data) {
          setNote(res.data);
        } else {
          setError('This note is not public or has been removed.');
        }
      } catch (err) {
        setError(err.message || 'Note not found or private.');
      } finally {
        setLoading(false);
      }
    };

    fetchPublicNote();
  }, [shareId]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const renderMarkdown = (text = '') => {
    if (!text.trim()) {
      return <div className="text-slate-400 italic">Empty document.</div>;
    }

    const lines = text.split('\n');
    return lines.map((line, idx) => {
      if (line.startsWith('# ')) {
        return (
          <h1 key={idx} className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white mt-6 mb-2">
            {line.slice(2)}
          </h1>
        );
      }
      if (line.startsWith('## ')) {
        return (
          <h2 key={idx} className="text-xl font-bold text-slate-800 dark:text-zinc-100 mt-5 mb-2">
            {line.slice(3)}
          </h2>
        );
      }
      if (line.startsWith('### ')) {
        return (
          <h3 key={idx} className="text-lg font-semibold text-slate-800 dark:text-zinc-200 mt-4 mb-1">
            {line.slice(4)}
          </h3>
        );
      }
      if (line.startsWith('[ ] ') || line.startsWith('[x] ')) {
        const isDone = line.startsWith('[x] ');
        const itemText = line.slice(4);
        return (
          <div key={idx} className="flex items-center gap-2.5 my-1.5">
            <div
              className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] ${
                isDone
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : 'border-slate-400 dark:border-zinc-600'
              }`}
            >
              {isDone && <Check size={12} strokeWidth={3} />}
            </div>
            <span
              className={`text-sm ${
                isDone ? 'line-through text-slate-400 dark:text-zinc-500' : 'text-slate-800 dark:text-zinc-200'
              }`}
            >
              {itemText}
            </span>
          </div>
        );
      }
      if (line.startsWith('>! ') || line.startsWith('💡 ')) {
        return (
          <div
            key={idx}
            className="my-3 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 text-amber-900 dark:text-amber-200 text-sm flex items-start gap-2.5"
          >
            <span className="text-lg">💡</span>
            <span className="flex-1">{line.slice(line.startsWith('>! ') ? 3 : 2)}</span>
          </div>
        );
      }
      if (line.startsWith('> ')) {
        return (
          <blockquote
            key={idx}
            className="border-l-4 border-indigo-500 pl-4 py-1 my-3 text-slate-600 dark:text-zinc-300 italic text-sm"
          >
            {line.slice(2)}
          </blockquote>
        );
      }
      if (line.startsWith('- ') || line.startsWith('* ') || line.startsWith('• ')) {
        return (
          <div key={idx} className="flex items-start gap-2 text-sm text-slate-700 dark:text-zinc-200 my-1 ml-2">
            <span className="text-indigo-600 dark:text-indigo-400 font-bold">•</span>
            <span>{line.slice(2)}</span>
          </div>
        );
      }
      if (line.startsWith('---') || line.startsWith('***')) {
        return <hr key={idx} className="my-5 border-slate-200 dark:border-zinc-800" />;
      }
      if (!line.trim()) {
        return <div key={idx} className="h-2" />;
      }
      return (
        <p key={idx} className="text-sm md:text-base leading-relaxed text-slate-700 dark:text-zinc-300 my-1.5">
          {line}
        </p>
      );
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !note) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-3xl bg-slate-200 dark:bg-zinc-800 flex items-center justify-center text-3xl mb-4">
          🔒
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Note Unavailable</h2>
        <p className="text-sm text-slate-500 dark:text-zinc-400 max-w-md mb-6">
          {error || 'This page has not been made public or the link has expired.'}
        </p>
        <Link
          to="/"
          className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold shadow-sm hover:bg-indigo-500 transition"
        >
          Go to Seyal Workspace
        </Link>
      </div>
    );
  }

  const wordCount = (note.content || '').trim().split(/\s+/).filter(Boolean).length;
  const readingTime = Math.ceil(wordCount / 200) || 1;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 flex flex-col">
      {/* Sticky Notion Top Bar */}
      <header className="h-14 px-4 md:px-8 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-2">
          <Link to="/" className="flex items-center gap-2 group">
            <div className="w-7 h-7 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-zinc-900 flex items-center justify-center font-black text-sm">
              S
            </div>
            <span className="font-extrabold text-sm tracking-tight text-slate-900 dark:text-white">
              Seyal
            </span>
          </Link>
          <span className="text-slate-300 dark:text-zinc-700">/</span>
          <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 truncate max-w-[150px] sm:max-w-xs">
            {note.title || 'Untitled'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const url = window.location.href;
              const snippet = (note.content || '')
                .replace(/<[^>]+>/g, ' ')
                .replace(/&nbsp;/g, ' ')
                .replace(/\s+/g, ' ')
                .trim()
                .slice(0, 140);
              const text = encodeURIComponent(`*${note.title || 'Shared Note'}* | Seyal\n${snippet ? snippet + '\n\n' : ''}${url}`);
              window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
            }}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-xs font-semibold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-1.5 transition"
            title="Share on WhatsApp"
          >
            <Share2 size={13} className="text-emerald-600 dark:text-emerald-400" />
            <span className="hidden sm:inline">WhatsApp</span>
          </button>

          <button
            onClick={handleCopyLink}
            className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 text-xs font-semibold text-slate-700 dark:text-zinc-300 flex items-center gap-1.5 transition"
          >
            {copied ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
            <span>{copied ? 'Copied Link!' : 'Share Link'}</span>
          </button>

          <Link
            to="/auth"
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1 shadow-sm transition"
          >
            <span>Open in Seyal</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      </header>

      {/* Main Document Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 md:p-8">
        <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-800 shadow-sm overflow-hidden">
          {/* Optional Cover Banner */}
          {note.cover && note.cover !== 'none' && (
            <div
              className="h-32 md:h-44 w-full bg-cover bg-center"
              style={{
                backgroundImage: note.cover.startsWith('http') ? `url(${note.cover})` : undefined,
                background: !note.cover.startsWith('http') ? note.cover : undefined,
              }}
            />
          )}

          <div className="p-6 md:p-12">
            {/* Emoji Icon */}
            <div className="text-5xl select-none mb-4">{note.icon || '📝'}</div>

            {/* Document Title */}
            <h1 className="text-3xl md:text-5xl font-black text-slate-900 dark:text-white tracking-tight mb-4 leading-tight">
              {note.title || 'Untitled'}
            </h1>

            {/* Document Metadata Bar */}
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-zinc-400 pb-6 mb-6 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-1.5 font-medium">
                <User size={14} className="text-indigo-600 dark:text-indigo-400" />
                <span>Published by {note.authorName || 'Author'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock size={14} />
                <span>
                  {new Date(note.updatedAt || note.createdAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </span>
              </div>
              <span>•</span>
              <span>{wordCount} words</span>
              <span>•</span>
              <span>{readingTime} min read</span>
            </div>

            {/* Rendered Body */}
            <div className="notion-content pb-10">
              {note.content && note.content.includes('<') ? (
                <div dangerouslySetInnerHTML={{ __html: note.content }} />
              ) : (
                renderMarkdown(note.content)
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center py-8 text-xs text-slate-400 dark:text-zinc-500 flex items-center justify-center gap-1.5">
          <span>Created and published with</span>
          <Link to="/" className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
            Seyal
          </Link>
          <span>— Peak Execution Workspace</span>
        </div>
      </main>
    </div>
  );
};
