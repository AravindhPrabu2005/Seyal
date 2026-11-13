import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  ArrowRight,
  Lock,
  Mail,
  User,
  CheckCircle2,
  Shield,
  Smartphone,
  Zap,
  Sparkles,
  Users,
  Building2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { useTheme } from '../../context/ThemeContext';
import { Logo } from '../../components/Common/Logo';

export const AuthPage = () => {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const initialMode = searchParams.get('mode');
  const initialPlan = searchParams.get('plan') || 'individual';

  const [isLogin, setIsLogin] = useState(initialMode !== 'register');
  const [selectedPlan, setSelectedPlan] = useState(
    ['individual', 'team', 'enterprise'].includes(initialPlan) ? initialPlan : 'individual'
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { login, register } = useAuth();
  const { toast } = useNotification();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('mode') === 'register') {
      setIsLogin(false);
    } else if (params.get('mode') === 'login') {
      setIsLogin(true);
    }
    const p = params.get('plan');
    if (p && ['individual', 'team', 'enterprise'].includes(p)) {
      setSelectedPlan(p);
    }
  }, [location.search]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        const res = await login(email, password);
        toast('Welcome back to Seyal!', 'success');
        if (
          email.toLowerCase().trim() === 'sales@email.com' ||
          res?.user?.role === 'sales' ||
          res?.role === 'sales'
        ) {
          navigate('/sales');
          return;
        }
      } else {
        await register(name, email, password, selectedPlan);
        toast(`Account created on ${selectedPlan.toUpperCase()} Plan! Welcome to Seyal.`, 'success');
      }
      const redirectUrl = searchParams.get('redirect');
      if (redirectUrl && redirectUrl.startsWith('/')) {
        navigate(redirectUrl);
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 flex flex-col justify-center items-center p-4 relative transition-colors">
      {/* Top right theme toggle */}
      <div className="absolute top-4 right-4">
        <button
          onClick={toggleTheme}
          className="px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-700 dark:text-zinc-300 shadow-sm transition"
        >
          {isDark ? '☀️ Light' : '🌙 Dark'}
        </button>
      </div>

      {/* Main Container */}
      <div className="w-full max-w-4xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-lg overflow-hidden z-10 transition-colors">
        {/* Multi-Color Brand Hairline Accent */}
        <div className="h-1 w-full bg-gradient-to-r from-red-500 via-green-500 via-amber-400 to-blue-500" />
        <div className="grid md:grid-cols-2">
          {/* Left Side: Brand Showcase */}
          <div className="p-8 md:p-10 bg-slate-50 dark:bg-zinc-950 border-b md:border-b-0 md:border-r border-slate-200 dark:border-zinc-800 flex flex-col justify-between">
          <div>
            <div className="mb-6">
              <Logo
                size={42}
                showText={true}
                textClassName="text-2xl"
                subtitle="செயல் • Action & Peak Execution"
              />
            </div>

            <h2 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white mb-3 leading-snug">
              A distraction-free, all-in-one productivity suite.
            </h2>
            <p className="text-xs md:text-sm text-slate-600 dark:text-zinc-400 mb-6 leading-relaxed">
              Consolidate your dashboard, rich notes, todos, habits, calendar, alarms, and focus timer in a clean, high-performance workspace.
            </p>

            {/* Feature Bullets */}
            <div className="space-y-2.5">
              {[
                'Full-featured document editor with markdown & live checklists',
                'Dual-view Kanban board & subtask progress meters',
                'Pomodoro timer with synthesized ambient noise & chimes',
                'Multi-user isolation with secure JWT & PWA offline readiness',
              ].map((feat, idx) => (
                <div key={idx} className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-zinc-300">
                  <CheckCircle2 size={16} className="text-emerald-500 flex-shrink-0" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 dark:border-zinc-800 flex items-center gap-4 text-xs text-slate-500 dark:text-zinc-400 font-medium">
            <div className="flex items-center gap-1.5">
              <Shield size={14} className="text-indigo-600 dark:text-indigo-400" /> Secure JWT
            </div>
            <div className="flex items-center gap-1.5">
              <Smartphone size={14} className="text-cyan-600 dark:text-cyan-400" /> PWA Ready
            </div>
            <div className="flex items-center gap-1.5">
              <Zap size={14} className="text-amber-500" /> Zero Clutter
            </div>
          </div>
        </div>

        {/* Right Side: Form */}
        <div className="p-8 md:p-10 flex flex-col justify-center bg-white dark:bg-zinc-900">
          {/* Tab Toggle */}
          <div className="flex p-1 bg-slate-100 dark:bg-zinc-800 rounded-2xl border border-slate-200 dark:border-zinc-700 mb-6">
            <button
              type="button"
              onClick={() => {
                setIsLogin(true);
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-xl transition ${
                isLogin
                  ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setIsLogin(false);
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-xl transition ${
                !isLogin
                  ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between">
              <span>{error}</span>
              <button onClick={() => setError('')} className="opacity-70 hover:opacity-100">
                ✕
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Alex Johnson"
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl py-2.5 pl-10 pr-4 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl py-2.5 pl-10 pr-4 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl py-2.5 pl-10 pr-4 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none"
                />
              </div>
            </div>

            {!isLogin && (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                    Choose Workspace Tier
                  </label>
                  <Link
                    to="/pricing"
                    className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                  >
                    Compare plans →
                  </Link>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPlan('individual')}
                    className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between ${
                      selectedPlan === 'individual'
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 shadow-2xs'
                        : 'border-slate-200 dark:border-zinc-700 bg-slate-50/50 dark:bg-zinc-800/40 text-slate-600 dark:text-zinc-400 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-1">
                      <User size={13} className={selectedPlan === 'individual' ? 'text-indigo-600' : 'text-slate-400'} />
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">Free</span>
                    </div>
                    <span className="text-xs font-bold leading-tight">Individual</span>
                    <span className="text-[10px] text-slate-400 leading-tight mt-0.5">Solo focus</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedPlan('team')}
                    className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between relative ${
                      selectedPlan === 'team'
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 shadow-2xs'
                        : 'border-slate-200 dark:border-zinc-700 bg-slate-50/50 dark:bg-zinc-800/40 text-slate-600 dark:text-zinc-400 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-1">
                      <Users size={13} className={selectedPlan === 'team' ? 'text-indigo-600' : 'text-slate-400'} />
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">Free</span>
                    </div>
                    <span className="text-xs font-bold leading-tight">Team</span>
                    <span className="text-[10px] text-slate-400 leading-tight mt-0.5">Single team</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedPlan('enterprise')}
                    className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between ${
                      selectedPlan === 'enterprise'
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 shadow-2xs'
                        : 'border-slate-200 dark:border-zinc-700 bg-slate-50/50 dark:bg-zinc-800/40 text-slate-600 dark:text-zinc-400 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-1">
                      <Building2 size={13} className={selectedPlan === 'enterprise' ? 'text-indigo-600' : 'text-slate-400'} />
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">Free</span>
                    </div>
                    <span className="text-xs font-bold leading-tight">Enterprise</span>
                    <span className="text-[10px] text-slate-400 leading-tight mt-0.5">Multi-team</span>
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              {loading ? (
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <span>{isLogin ? 'Sign In' : 'Get Started'}</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>

            {/* Quick Fill for Sales Operations */}
            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => {
                  setIsLogin(true);
                  setEmail('sales@email.com');
                  setPassword('sales@123');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 dark:bg-zinc-800 dark:hover:bg-indigo-950/40 text-slate-600 hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-300 text-[11px] font-bold transition border border-slate-200/80 dark:border-zinc-700/60"
                title="Fill Sales Team demo credentials"
              >
                <Sparkles size={12} className="text-indigo-500" />
                <span>Sales Team Login (sales@email.com)</span>
              </button>
            </div>
          </form>

          <div className="mt-8 pt-4 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
            <Link to="/" className="hover:text-indigo-600 dark:hover:text-indigo-400 font-medium transition">
              ← Back to Home
            </Link>
            <Link to="/pricing" className="hover:text-indigo-600 dark:hover:text-indigo-400 font-medium transition">
              View Pricing & Plans →
            </Link>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
};
