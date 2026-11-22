import React, { useState, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { MobileNav } from './MobileNav';
import { BottomStatusDock } from './BottomStatusDock';
import { PWAInstallPrompt } from './PWAInstallPrompt';
import { ErrorBoundary } from '../Common/ErrorBoundary';
import { GlobalSearchModal } from '../Common/GlobalSearchModal';
import { ShortcutsModal } from '../Common/ShortcutsModal';
import { VoiceCaptureModal } from '../Common/VoiceCaptureModal';
import { api } from '../../api';
import { localDb } from '../../utils/localDb';

export const AppLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const isNotesPage = location.pathname.startsWith('/notes');
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [voiceCaptureOpen, setVoiceCaptureOpen] = useState(false);
  const [navigating, setNavigating] = useState(false);

  // Executive Top-edge Navigation Progress Bar on route change
  useEffect(() => {
    setNavigating(true);
    const timer = setTimeout(() => setNavigating(false), 380);
    return () => clearTimeout(timer);
  }, [location.pathname]);

  // Idle pre-warming for Global Search: fetch snapshot in background so 1st Ctrl+K search is 0ms instant
  useEffect(() => {
    const timer = setTimeout(() => {
      api.getSearchSnapshot().then((res) => {
        if (res?.data) {
          try {
            localStorage.setItem('seyal_search_cache_v2', JSON.stringify(res.data));
          } catch (e) {}
          localDb.set('seyal_search_cache_v2', res.data);
        }
      }).catch(() => {});
    }, 400);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handleOpen = () => setGlobalSearchOpen(true);
    const handleOpenShortcuts = () => setShortcutsOpen(true);
    const handleOpenVoice = () => setVoiceCaptureOpen(true);

    const handleKeyDown = (e) => {
      const tag = e.target.tagName;
      const isInput =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        e.target.isContentEditable ||
        e.target.closest('[contenteditable="true"]');

      // Ctrl+K / Cmd+K -> Global Search
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setGlobalSearchOpen((prev) => !prev);
        return;
      }

      // Escape -> close modals
      if (e.key === 'Escape') {
        if (shortcutsOpen) setShortcutsOpen(false);
        if (globalSearchOpen) setGlobalSearchOpen(false);
        if (voiceCaptureOpen) setVoiceCaptureOpen(false);
        return;
      }

      // Hotkeys when not typing in an input
      if (!isInput && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === '?' || (e.shiftKey && e.key === '/')) {
          e.preventDefault();
          setShortcutsOpen((prev) => !prev);
          return;
        }

        const k = e.key.toLowerCase();
        if (k === 'v') {
          e.preventDefault();
          setVoiceCaptureOpen(true);
        } else if (k === 'd') {
          e.preventDefault();
          navigate('/dashboard');
        } else if (k === 't') {
          e.preventDefault();
          navigate('/todos');
        } else if (k === 'n') {
          e.preventDefault();
          navigate('/notes');
        } else if (k === 'c') {
          e.preventDefault();
          navigate('/calendar');
        } else if (k === 'h') {
          e.preventDefault();
          navigate('/habits');
        } else if (k === 'p') {
          e.preventDefault();
          navigate('/profile');
        }
      }
    };

    window.addEventListener('seyal_open_global_search', handleOpen);
    window.addEventListener('seyal_open_shortcuts', handleOpenShortcuts);
    window.addEventListener('seyal_open_voice_capture', handleOpenVoice);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('seyal_open_global_search', handleOpen);
      window.removeEventListener('seyal_open_shortcuts', handleOpenShortcuts);
      window.removeEventListener('seyal_open_voice_capture', handleOpenVoice);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [navigate, shortcutsOpen, globalSearchOpen, voiceCaptureOpen]);

  return (
    <div className="flex min-h-[100dvh] h-[100dvh] bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 transition-colors overflow-hidden">
      <PWAInstallPrompt />
      <GlobalSearchModal
        isOpen={globalSearchOpen}
        onClose={() => setGlobalSearchOpen(false)}
      />
      <ShortcutsModal
        isOpen={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
      <VoiceCaptureModal
        isOpen={voiceCaptureOpen}
        onClose={() => setVoiceCaptureOpen(false)}
      />
      <ErrorBoundary title="Sidebar Error" description="Sidebar navigation encountered an issue.">
        <Sidebar />
      </ErrorBoundary>
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <ErrorBoundary title="Topbar Navigation" fallback={<div className="h-14 border-b border-slate-200 dark:border-zinc-800 bg-white/50 dark:bg-zinc-900/50" />}>
          <Topbar />
        </ErrorBoundary>
        {/* Executive Linear-style Route Transition Progress Bar */}
        <div className="relative w-full h-0 z-50 pointer-events-none">
          <div
            className={`absolute top-0 left-0 h-[2.5px] bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 transition-all duration-300 ease-out ${
              navigating ? 'w-full opacity-100' : 'w-0 opacity-0'
            }`}
          />
        </div>
        <main
          className={
            isNotesPage
              ? 'flex-1 flex flex-col min-w-0 overflow-hidden pb-16 md:pb-0'
              : 'flex-1 w-full min-w-0 p-3 sm:p-4 md:p-6 pb-24 md:pb-8 overflow-y-auto'
          }
        >
          <ErrorBoundary title="Page Load Error" description="This view encountered an issue. Click below to reload or return to dashboard.">
            <Outlet />
          </ErrorBoundary>
        </main>
        <BottomStatusDock />
        <MobileNav />
      </div>
    </div>
  );
};
