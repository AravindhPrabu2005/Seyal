import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Square,
  Play,
  Pause,
  Sun,
  FileText,
  RotateCcw,
  Copy,
  X,
  Sparkles,
  Volume2,
  Check,
} from 'lucide-react';
import { api } from '../../api';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';
import { parseNaturalLanguageTask } from '../../utils/nlpTaskParser';

export const VoiceCaptureModal = ({ isOpen, onClose, onNoteCreated, onTaskCreated }) => {
  const { toast } = useNotification();
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [isSaving, setIsSaving] = useState(false);

  const mediaRecorderRef = useRef(null);
  const recognitionRef = useRef(null);
  const timerRef = useRef(null);
  const audioPlayerRef = useRef(null);

  // Initialize Speech Recognition & MediaRecorder
  useEffect(() => {
    if (!isOpen) {
      stopRecording();
      setTranscript('');
      setAudioBlob(null);
      setAudioUrl(null);
      setDuration(0);
      setIsPlaying(false);
      return;
    }

    // Auto-start recording when modal opens
    startRecording();

    return () => {
      stopRecording();
    };
  }, [isOpen]);

  // Handle ESC key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      const chunks = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        setAudioBlob(blob);
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start(250);
      setIsRecording(true);
      sounds.playClick();

      // Start duration timer
      setDuration(0);
      timerRef.current = setInterval(() => {
        setDuration((prev) => prev + 1);
      }, 1000);

      // Start Web Speech API transcription
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognitionRef.current = recognition;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onresult = (event) => {
          let currentTranscript = '';
          for (let i = 0; i < event.results.length; i++) {
            currentTranscript += event.results[i][0].transcript + ' ';
          }
          setTranscript(currentTranscript.trim());
        };

        recognition.onerror = (err) => {
          console.warn('Speech recognition warning:', err);
        };

        recognition.start();
      }
    } catch (err) {
      console.error('Microphone access denied:', err);
      toast('Microphone access is required for voice capture', 'error');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    setIsRecording(false);
  };

  const handleTogglePlay = () => {
    if (!audioUrl) return;
    if (!audioPlayerRef.current) {
      audioPlayerRef.current = new Audio(audioUrl);
      audioPlayerRef.current.onended = () => setIsPlaying(false);
    }
    if (isPlaying) {
      audioPlayerRef.current.pause();
      setIsPlaying(false);
    } else {
      audioPlayerRef.current.play();
      setIsPlaying(true);
    }
  };

  const handleSaveToMyDay = async () => {
    if (isRecording) {
      stopRecording();
    }
    const textToSave = transcript.trim();
    if (!textToSave && !audioBlob && duration === 0) {
      toast('Please say something or type your thought first!', 'info');
      return;
    }
    // Close modal immediately upon clicking save
    onClose();
    sounds.playClick();
    toast('Saving task to My Day... ☀️', 'info');

    try {
      const parsed = textToSave ? parseNaturalLanguageTask(textToSave) : null;
      const title = parsed?.cleanTitle || textToSave || `Voice Task (${formatDuration(duration || 1)})`;
      const dueDate = parsed?.dueDate ? parsed.dueDate.toISOString() : new Date().toISOString();
      const priority = parsed?.priority || 'medium';
      const category = parsed?.category || 'Personal';

      await api.createTodo({
        title,
        description: audioUrl ? `Transcribed from voice memo (${formatDuration(duration)})` : 'Dictated via voice quick-capture',
        category,
        priority,
        isMyDay: true,
        dueDate,
      });

      sounds.playSuccess();
      toast('Voice task saved to My Day! ☀️', 'success');
      window.dispatchEvent(new CustomEvent('seyal_todos_updated'));
      window.dispatchEvent(new CustomEvent('seyal_dashboard_updated'));
      if (onTaskCreated) onTaskCreated();
    } catch (err) {
      console.error('Failed to save voice todo:', err);
      toast(err.message || 'Failed to save task', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAsNote = async () => {
    if (isRecording) {
      stopRecording();
    }
    const textToSave = transcript.trim();
    if (!textToSave && !audioBlob && duration === 0) {
      toast('Please record or dictate your note first!', 'info');
      return;
    }
    // Close modal immediately upon clicking save
    onClose();
    sounds.playClick();
    toast('Saving voice memo to Notes... 📝', 'info');

    try {
      let uploadedAudioUrl = '';
      if (audioBlob) {
        try {
          const uploadRes = await api.uploadAudio(audioBlob);
          uploadedAudioUrl = uploadRes.data?.url || uploadRes.url || '';
        } catch (e) {
          console.warn('Audio upload fallback to data URL:', e);
          const reader = new FileReader();
          uploadedAudioUrl = await new Promise((res) => {
            reader.onload = () => res(reader.result);
            reader.readAsDataURL(audioBlob);
          });
        }
      }
      if (!uploadedAudioUrl && audioUrl) {
        uploadedAudioUrl = audioUrl;
      }

      const noteContent = `
        <div class="note-audio-card my-4 p-4 rounded-2xl bg-gradient-to-r from-violet-500/10 via-indigo-500/10 to-purple-500/10 dark:from-violet-950/40 dark:to-indigo-950/40 border border-violet-200 dark:border-violet-800/60 shadow-xs flex flex-col gap-2.5 max-w-lg" contenteditable="false">
          <div class="flex items-center justify-between text-xs font-bold text-violet-800 dark:text-violet-300">
            <span class="flex items-center gap-2"><span class="w-2.5 h-2.5 rounded-full bg-violet-600 animate-pulse"></span>🎙️ Voice Memo (${formatDuration(duration || 1)})</span>
            <span class="text-[11px] font-mono text-slate-400 dark:text-zinc-500">${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
          ${
            uploadedAudioUrl
              ? `<audio controls class="w-full h-9 rounded-xl outline-none" src="${uploadedAudioUrl}"></audio>`
              : ''
          }
        </div>
        <p>${textToSave || 'Voice memo recording attached above.'}</p>
        <p class="editor-trailing-p"><br></p>
      `;

      const titleWords = textToSave ? textToSave.split(/\s+/).slice(0, 6).join(' ') : '';
      const title = titleWords ? `${titleWords}...` : `Voice Memo Note (${formatDuration(duration || 1)})`;

      const res = await api.createNote({
        title,
        content: noteContent,
        icon: '🎙️',
        folder: 'Ideas',
      });

      sounds.playSuccess();
      toast('Voice note saved to Notes! 📝', 'success');
      window.dispatchEvent(new CustomEvent('seyal_notes_updated'));
      window.dispatchEvent(new CustomEvent('seyal_dashboard_updated'));
      if (onNoteCreated) onNoteCreated(res.data);
    } catch (err) {
      console.error('Failed to save voice note:', err);
      toast(err.message || 'Failed to save note', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyTranscript = () => {
    if (!transcript) return;
    navigator.clipboard.writeText(transcript);
    toast('Transcript copied to clipboard! 📋', 'success');
  };

  const formatDuration = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-2xl flex items-center justify-center font-bold shadow-2xs transition ${
                isRecording
                  ? 'bg-rose-500 text-white animate-pulse'
                  : 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
              }`}
            >
              <Mic size={18} />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <span>Voice Quick-Capture</span>
                {isRecording && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 text-[10px] font-bold animate-pulse">
                    LIVE
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-400 dark:text-zinc-500">
                Dictate thoughts, meetings, or tasks instantly
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
          >
            <X size={16} />
          </button>
        </div>

        {/* Visualizer & Timer */}
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700/60 flex flex-col items-center justify-center space-y-3">
          <div className="flex items-center gap-1.5 h-8">
            {[40, 70, 95, 60, 85, 100, 45, 90, 65, 80, 50, 75].map((h, i) => (
              <span
                key={i}
                className={`w-1 rounded-full transition-all duration-150 ${
                  isRecording ? 'bg-indigo-500 animate-pulse' : 'bg-slate-300 dark:bg-zinc-700'
                }`}
                style={{
                  height: isRecording ? `${Math.max(15, (h * Math.random()).toFixed(0))}%` : '20%',
                }}
              />
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xl font-mono font-bold text-slate-900 dark:text-white">
              {formatDuration(duration)}
            </span>

            {isRecording ? (
              <button
                type="button"
                onClick={stopRecording}
                className="px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition"
              >
                <Square size={13} className="fill-white" />
                <span>Stop Recording</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={startRecording}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition"
                >
                  <RotateCcw size={13} />
                  <span>Record Again</span>
                </button>
                {audioUrl && (
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    className="p-2 rounded-xl bg-slate-200 dark:bg-zinc-700 hover:bg-slate-300 text-slate-800 dark:text-zinc-100 transition"
                    title={isPlaying ? 'Pause' : 'Play audio preview'}
                  >
                    {isPlaying ? <Pause size={14} /> : <Play size={14} className="fill-current" />}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Live Transcription Box */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-zinc-400">
            <span className="flex items-center gap-1">
              <Sparkles size={12} className="text-purple-500" />
              <span>Transcribed Speech (Editable)</span>
            </span>
            {transcript && (
              <button
                type="button"
                onClick={handleCopyTranscript}
                className="hover:underline flex items-center gap-1 text-[11px]"
              >
                <Copy size={11} /> Copy
              </button>
            )}
          </div>
          <textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder={
              isRecording
                ? 'Listening to your voice... Speak naturally...'
                : 'Your transcribed voice note will appear here. You can also edit it directly.'
            }
            rows={4}
            className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl p-3 text-xs leading-relaxed text-slate-900 dark:text-white outline-none focus:border-indigo-500 resize-none font-medium"
          />
        </div>

        {/* Destination Actions */}
        <div className="pt-2 flex flex-col sm:flex-row items-center gap-2.5">
          <button
            type="button"
            disabled={isSaving || (!transcript.trim() && !audioBlob && duration === 0)}
            onClick={handleSaveToMyDay}
            className="w-full sm:w-auto flex-1 px-4 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition"
          >
            <Sun size={15} className="fill-white" />
            <span>Send to My Day</span>
          </button>
          <button
            type="button"
            disabled={isSaving || (!transcript.trim() && !audioBlob && duration === 0)}
            onClick={handleSaveAsNote}
            className="w-full sm:w-auto flex-1 px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition"
          >
            <FileText size={15} />
            <span>Save as Note</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default VoiceCaptureModal;
