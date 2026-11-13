import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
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
  LogIn,
  UserPlus,
} from 'lucide-react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { Logo } from '../../components/Common/Logo';

export const PublicNotePage = () => {
  const { shareId } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, loading: authLoading } = useAuth();

  const [note, setNote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  // If user already has an active account session, seamlessly open in their own editor workspace
  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      navigate(`/notes?share=${encodeURIComponent(shareId)}`, { replace: true });
    }
  }, [authLoading, isAuthenticated, shareId, navigate]);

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

  // While checking auth for signed in users
  if (!authLoading && isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4" />
        <h3 className="text-base font-bold text-slate-800 dark:text-zinc-200">Opening document in your Seyal workspace...</h3>
        <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1">Detected active sign-in session. Preparing editor environment.</p>
      </div>
    );
  }

  if (loading || authLoading) {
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
  const currentPath = `/share/note/${shareId}`;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 flex flex-col relative pb-20">
      {/* Sticky Notion Top Bar */}
      <header className="h-14 px-4 md:px-8 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-2">
          <Link to="/" className="flex items-center gap-2 group">
            <Logo size={28} showText={true} textClassName="text-sm font-extrabold" />
          </Link>
          <span className="text-slate-300 dark:text-zinc-700">/</span>
          <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 truncate max-w-[130px] sm:max-w-xs">
            {note.title || 'Untitled'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* WhatsApp Share Button */}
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
            className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-xs font-semibold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-1.5 transition"
            title="Share on WhatsApp"
          >
            <Share2 size={13} className="text-emerald-600 dark:text-emerald-400" />
            <span className="hidden sm:inline">WhatsApp</span>
          </button>

          {/* Copy Link */}
          <button
            onClick={handleCopyLink}
            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 text-xs font-semibold text-slate-700 dark:text-zinc-300 flex items-center gap-1.5 transition"
          >
            {copied ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
            <span className="hidden sm:inline">{copied ? 'Copied' : 'Share Link'}</span>
          </button>

          {/* Sign In CTA */}
          <Link
            to={`/auth?mode=login&redirect=${encodeURIComponent(currentPath)}`}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
          >
            Log In
          </Link>

          {/* Sign Up Free CTA */}
          <Link
            to={`/auth?mode=register&redirect=${encodeURIComponent(currentPath)}`}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition active:scale-95"
          >
            <span>Sign Up Free</span>
            <Sparkles size={12} />
          </Link>
        </div>
      </header>

      {/* Ribbon Promo Banner for Visitors */}
      <div className="bg-gradient-to-r from-indigo-50 via-purple-50 to-pink-50 dark:from-indigo-950/40 dark:via-purple-950/30 dark:to-pink-950/30 border-b border-indigo-100/80 dark:border-indigo-900/30 py-2.5 px-4 text-center text-xs text-indigo-950 dark:text-indigo-200 flex items-center justify-center gap-2 flex-wrap">
        <span>✨ <strong>Organize your own thoughts & projects with Seyal</strong> — Unified Notes, Kanban, Tasks, Habits & Focus.</span>
        <Link
          to={`/auth?mode=register&redirect=${encodeURIComponent(currentPath)}`}
          className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1 ml-1"
        >
          <span>Claim Your Free Space</span>
          <ArrowRight size={12} />
        </Link>
      </div>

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

        {/* High-Converting Guest Onboarding Hero Card */}
        <div className="mt-8 bg-gradient-to-br from-indigo-950 via-slate-900 to-purple-950 text-white rounded-3xl p-6 sm:p-10 shadow-xl border border-indigo-800/40 text-center relative overflow-hidden">
          <div className="absolute -top-12 -right-12 w-48 h-48 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 max-w-xl mx-auto space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center mx-auto text-2xl shadow-inner">
              🚀
            </div>
            <h3 className="text-xl sm:text-2xl font-black tracking-tight">
              Create, organize, and execute with Seyal
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Join thousands of builders streamlining their notes, tasks, calendar, habits, and focus timer in one unified ecosystem.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                to={`/auth?mode=register&redirect=${encodeURIComponent(currentPath)}`}
                className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-white text-indigo-950 hover:bg-slate-100 font-extrabold text-xs shadow-lg transition flex items-center justify-center gap-2"
              >
                <span>Sign Up Free in 30 Seconds</span>
                <ArrowRight size={14} />
              </Link>
              <Link
                to={`/auth?mode=login&redirect=${encodeURIComponent(currentPath)}`}
                className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition flex items-center justify-center"
              >
                Already have an account? Log In
              </Link>
            </div>
            <p className="text-[11px] text-slate-400 pt-1">
              Free forever personal plan • No credit card required • Instant setup
            </p>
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

      {/* Floating Bottom Conversion Bar */}
      <div className="fixed bottom-4 inset-x-0 z-40 flex justify-center pointer-events-none px-4">
        <div className="pointer-events-auto bg-slate-900/90 dark:bg-zinc-900/95 backdrop-blur-md text-white rounded-2xl py-2 px-4 shadow-2xl border border-white/10 flex items-center gap-3 sm:gap-4 text-xs animate-in slide-in-from-bottom duration-300">
          <span className="hidden sm:inline font-medium text-slate-300">
            Want your own notes & productivity workspace?
          </span>
          <div className="flex items-center gap-2">
            <Link
              to={`/auth?mode=register&redirect=${encodeURIComponent(currentPath)}`}
              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition shadow-sm"
            >
              Sign Up Free
            </Link>
            <Link
              to={`/auth?mode=login&redirect=${encodeURIComponent(currentPath)}`}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 font-semibold text-xs transition"
            >
              Log In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};