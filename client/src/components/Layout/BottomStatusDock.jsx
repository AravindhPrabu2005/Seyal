import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import {
  CheckCircle2,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Headphones,
  Maximize2,
  Sparkles,
  Command,
} from 'lucide-react';
import { sounds } from '../../utils/audio';

export const BottomStatusDock = () => {
  const location = useLocation();
  const isNotesPage = location.pathname.startsWith('/notes');

  // Ambient sound state
  const [ambientStatus, setAmbientStatus] = useState(() => sounds.getAmbientStatus());
  const [ambientVolume, setAmbientVolume] = useState(0.25);
  const [showVolumePopup, setShowVolumePopup] = useState(false);
  const [isZenMode, setIsZenMode] = useState(false);
  const volumePopupRef = useRef(null);

  // Close volume popup on outside click
  useEffect(() => {
    if (!showVolumePopup) return;
    const handleClickOutside = (e) => {
      if (volumePopupRef.current && !volumePopupRef.current.contains(e.target)) {
        setShowVolumePopup(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [showVolumePopup]);

  useEffect(() => {
    const handleAmbientChange = (e) => {
      setAmbientStatus({
        isPlaying: e.detail?.isPlaying ?? false,
        type: e.detail?.type ?? null,
      });
    };

    const handleZenChange = (e) => {
      setIsZenMode(e.detail?.active ?? false);
    };

    window.addEventListener('seyal_ambient_changed', handleAmbientChange);
    window.addEventListener('seyal_zen_mode_changed', handleZenChange);

    return () => {
      window.removeEventListener('seyal_ambient_changed', handleAmbientChange);
      window.removeEventListener('seyal_zen_mode_changed', handleZenChange);
    };
  }, []);

  const toggleAmbientSound = () => {
    sounds.playClick();
    if (ambientStatus.isPlaying) {
      sounds.stopAmbient();
    } else {
      sounds.startAmbient('rain', ambientVolume);
    }
  };

  const switchAmbientType = (type) => {
    sounds.playClick();
    sounds.startAmbient(type, ambientVolume);
  };

  const handleVolumeChange = (newVol) => {
    setAmbientVolume(newVol);
    sounds.setAmbientVolume(newVol);
  };

  const toggleZenMode = () => {
    sounds.playClick();
    const next = !isZenMode;
    setIsZenMode(next);
    window.dispatchEvent(new CustomEvent('seyal_toggle_zen_mode', { detail: { active: next } }));
  };

  // If in Zen mode on notes page, keep dock hidden to give 100% full-screen immersive writing
  if (isZenMode) return null;

  return (
    <footer className="h-7 border-t border-slate-200/90 dark:border-zinc-800/90 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-zinc-400 select-none z-10 shrink-0 transition-colors">
      {/* Left: Cloud Sync Status & Storage */}
      <div className="flex items-center gap-2">
        <span className="flex items-center gap-1.5" title="All changes are automatically synced to the cloud and stored locally in IndexedDB/localStorage for instant 0ms access">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          <span className="hidden sm:inline font-semibold text-slate-600 dark:text-zinc-300">
            Cloud Synced
          </span>
          <span className="text-[10px] text-slate-400 dark:text-zinc-500 hidden md:inline">
            • Offline Ready
          </span>
        </span>
      </div>

      {/* Center: Ambient Sound Mini-Player Pill */}
      <div className="relative flex items-center gap-2">
        {ambientStatus.isPlaying ? (
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/60 border border-purple-200/80 dark:border-purple-800/60 text-purple-700 dark:text-purple-300 text-[10px] font-bold shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-ping shrink-0" />
            <span>
              {ambientStatus.type === 'rain' ? '🌧️ Rain Ambient' : '📻 White Noise'}
            </span>
            <button
              type="button"
              onClick={toggleAmbientSound}
              className="ml-1 p-0.5 rounded hover:bg-purple-200 dark:hover:bg-purple-800 text-purple-700 dark:text-purple-300 transition"
              title="Pause Ambient Audio"
            >
              <Pause size={10} />
            </button>
            <button
              type="button"
              onClick={() => setShowVolumePopup(!showVolumePopup)}
              className="p-0.5 rounded hover:bg-purple-200 dark:hover:bg-purple-800 text-purple-700 dark:text-purple-300 transition"
              title="Adjust Volume"
            >
              <Volume2 size={10} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={toggleAmbientSound}
            className="flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-zinc-800/80 text-slate-500 dark:text-zinc-400 hover:text-purple-600 dark:hover:text-purple-400 transition cursor-pointer text-[10px] font-semibold"
            title="Start background ambient rain or white noise to improve focus"
          >
            <Headphones size={11} />
            <span className="hidden sm:inline">Focus Ambient Sound</span>
          </button>
        )}

        {/* Floating Volume & Sound Picker Popover */}
        {showVolumePopup && ambientStatus.isPlaying && (
          <div ref={volumePopupRef} className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-3 shadow-xl space-y-2 w-56 z-50 animate-in fade-in slide-in-from-bottom-2 duration-150">
            <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-zinc-200">
              <span>Ambient Sound</span>
              <span className="text-[10px] text-purple-600 font-mono">
                {Math.round(ambientVolume * 100)}%
              </span>
            </div>

            {/* Sound Profile Select */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => switchAmbientType('rain')}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                  ambientStatus.type === 'rain'
                    ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                    : 'bg-slate-50 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
                }`}
              >
                🌧️ Rain
              </button>
              <button
                type="button"
                onClick={() => switchAmbientType('whitenoise')}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                  ambientStatus.type === 'whitenoise'
                    ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                    : 'bg-slate-50 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
                }`}
              >
                📻 White Noise
              </button>
            </div>

            {/* Volume Slider */}
            <input
              type="range"
              min="0.05"
              max="1"
              step="0.05"
              value={ambientVolume}
              onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
              className="w-full accent-purple-600 h-1.5 bg-slate-200 dark:bg-zinc-800 rounded-lg cursor-pointer"
            />
          </div>
        )}
      </div>

      {/* Right: Zen Mode & Keyboard Shortcuts */}
      <div className="flex items-center gap-3">
        {/* Notes Zen Mode Toggle */}
        {isNotesPage && (
          <button
            type="button"
            onClick={toggleZenMode}
            className="flex items-center gap-1 hover:text-purple-600 dark:hover:text-purple-400 font-semibold transition cursor-pointer"
            title="Toggle Zen Distraction-Free Writing Mode (Ctrl+Shift+Z)"
          >
            <Maximize2 size={10} />
            <span className="hidden sm:inline">Zen Mode</span>
          </button>
        )}

        <div className="hidden lg:flex items-center gap-2 text-[10px] text-slate-400 dark:text-zinc-500">
          <span>
            <kbd className="font-mono bg-slate-100 dark:bg-zinc-800 px-1 py-0.5 rounded border border-slate-200 dark:border-zinc-700">Ctrl+K</kbd> Search
          </span>
          <span>
            <kbd className="font-mono bg-slate-100 dark:bg-zinc-800 px-1 py-0.5 rounded border border-slate-200 dark:border-zinc-700">Ctrl+B</kbd> Sidebar
          </span>
          <span>
            <kbd className="font-mono bg-slate-100 dark:bg-zinc-800 px-1 py-0.5 rounded border border-slate-200 dark:border-zinc-700">?</kbd> Shortcuts
          </span>
        </div>
      </div>
    </footer>
  );
};
