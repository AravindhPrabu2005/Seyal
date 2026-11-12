import React, { useState, useEffect } from 'react';
import { Download, X } from 'lucide-react';
import { LogoIcon } from '../Common/Logo';

export const PWAInstallPrompt = () => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsVisible(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsVisible(false);
    }
    setDeferredPrompt(null);
  };

  if (!isVisible) return null;

  return (
    <div className="fixed top-4 right-4 z-40 max-w-sm w-full bg-indigo-950/90 border border-indigo-500/40 p-4 rounded-2xl shadow-2xl backdrop-blur-md flex items-center justify-between text-sm">
      <div className="flex items-center gap-3">
        <LogoIcon size={38} />
        <div>
          <h4 className="font-semibold text-white">Install Seyal App</h4>
          <p className="text-xs text-indigo-200">Faster access, offline mode & alerts</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={handleInstall}
          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs flex items-center gap-1 shadow-lg shadow-indigo-600/30 transition"
        >
          <Download size={14} /> Install
        </button>
        <button
          onClick={() => setIsVisible(false)}
          className="p-1 rounded-lg text-slate-400 hover:text-white transition"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
};
