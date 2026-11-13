import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Mail,
  HardDrive,
  CreditCard,
  FileText,
  CheckSquare,
  Activity,
  Calendar,
  Sparkles,
  ShieldCheck,
  Plus,
  Save,
  Clock,
  DollarSign,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { api } from '../../api';
import { useNotification } from '../../context/NotificationContext';

export const CustomerDetailPage = () => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { toast } = useNotification();

  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Editable Plan & Quota state
  const [selectedPlan, setSelectedPlan] = useState('individual');
  const [bonusStorageGB, setBonusStorageGB] = useState('');
  const [crmNotes, setCrmNotes] = useState('');
  const [isSavingPlan, setIsSavingPlan] = useState(false);

  // Payment Recording state
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [isSavingPayment, setIsSavingPayment] = useState(false);

  const fetchCustomer = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.getSalesUser(userId);
      if (res && res.user) {
        setCustomer(res.user);
        setSelectedPlan(res.user.plan || 'individual');
        setCrmNotes(res.user.crmNotes || '');
      } else {
        setError('Customer record not found.');
      }
    } catch (err) {
      console.error('Failed to load customer:', err);
      setError(err.message || 'Unable to retrieve customer details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userId) {
      fetchCustomer();
    }
  }, [userId]);

  const formatBytes = (bytes = 0) => {
    if (!bytes || bytes === 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(2)} KB`;
    const mb = kb / 1024;
    if (mb < 1024) return `${mb.toFixed(2)} MB`;
    const gb = mb / 1024;
    return `${gb.toFixed(2)} GB`;
  };

  const handleSavePlan = async () => {
    try {
      setIsSavingPlan(true);
      await api.updateUserPlan(userId, {
        plan: selectedPlan,
        bonusStorageGB: bonusStorageGB ? Number(bonusStorageGB) : 0,
        crmNotes,
      });
      toast(`Successfully updated plan & quota for ${customer.name}`, 'success');
      setBonusStorageGB('');
      fetchCustomer();
    } catch (err) {
      toast(err.message || 'Failed to update user plan', 'error');
    } finally {
      setIsSavingPlan(false);
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!paymentAmount || Number(paymentAmount) <= 0) {
      toast('Please enter a valid payment amount', 'error');
      return;
    }

    try {
      setIsSavingPayment(true);
      await api.recordUserPayment(userId, {
        amount: Number(paymentAmount),
        notes: paymentNotes || 'Direct customer payment / invoice settlement',
      });
      toast(`Recorded payment of ₹${paymentAmount} for ${customer.name}`, 'success');
      setShowPaymentModal(false);
      setPaymentAmount('');
      setPaymentNotes('');
      fetchCustomer();
    } catch (err) {
      toast(err.message || 'Failed to record payment', 'error');
    } finally {
      setIsSavingPayment(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
          Loading live customer footprint from database...
        </p>
      </div>
    );
  }

  if (error || !customer) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4 text-center">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 mx-auto flex items-center justify-center mb-4">
          <AlertCircle size={28} />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Customer Not Found</h2>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mb-6">{error || 'This customer record does not exist.'}</p>
        <button
          onClick={() => navigate('/sales?tab=crm')}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-500 transition"
        >
          &larr; Back to Customer CRM
        </button>
      </div>
    );
  }

  const used = customer.storageUsedBytes || 0;
  const limit = customer.storageLimitBytes || 5 * 1024 * 1024 * 1024;
  const percent = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
  const fp = customer.footprint || {};

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20 select-none">
      {/* Top Breadcrumb Back Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/sales?tab=crm')}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white transition"
        >
          <ArrowLeft size={14} />
          <span>Back to Customer CRM</span>
        </button>

        <span className="text-[11px] font-mono text-slate-400 dark:text-zinc-500">
          ID: {customer._id}
        </span>
      </div>

      {/* Customer Header Card */}
      <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 text-white flex items-center justify-center font-black text-2xl shadow-md shrink-0 overflow-hidden">
            {customer.avatar ? (
              <img src={customer.avatar} alt={customer.name} className="w-full h-full object-cover" />
            ) : (
              customer.name?.charAt(0)?.toUpperCase() || 'U'
            )}
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {customer.name}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
                {customer.plan || 'individual'}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400">
                {customer.role || 'user'}
              </span>
              {customer.isEmailVerified && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 flex items-center gap-1">
                  <ShieldCheck size={11} /> Verified
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 flex items-center gap-3">
              <span>{customer.email}</span>
              <span>•</span>
              <span>Joined {new Date(customer.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={`mailto:${customer.email}?subject=Seyal%20Workspace%20Support`}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-bold flex items-center gap-1.5 transition"
          >
            <Mail size={13} />
            <span>Send Email</span>
          </a>
          <button
            onClick={() => setShowPaymentModal(true)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
          >
            <Plus size={13} />
            <span>Record Payment</span>
          </button>
        </div>
      </div>

      {/* Real Live Database Footprint Metrics */}
      <div>
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-3">
          100% Real Live Footprint (From MongoDB Atlas)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xs">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[11px] font-bold uppercase">Notes Documented</span>
              <FileText size={15} className="text-indigo-500" />
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {fp.notesCount || 0}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Live collection count
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xs">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[11px] font-bold uppercase">Tasks / To-Dos</span>
              <CheckSquare size={15} className="text-purple-500" />
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {fp.todosCount || 0}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Active & completed tasks
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xs">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[11px] font-bold uppercase">Habits Tracked</span>
              <Activity size={15} className="text-emerald-500" />
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {fp.habitsCount || 0}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Habit streak pipelines
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xs">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[11px] font-bold uppercase">Calendar Events</span>
              <Calendar size={15} className="text-amber-500" />
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {fp.eventsCount || 0}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Scheduled diary entries
            </div>
          </div>
        </div>
      </div>

      {/* Storage & Plan Management Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Storage Meter & Plan Upgrade Console */}
        <div className="lg:col-span-2 space-y-6">
          {/* Storage Quota Card */}
          <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HardDrive size={18} className="text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Database Storage Meter
                </h3>
              </div>
              <span className="text-xs font-mono font-bold text-slate-700 dark:text-zinc-300">
                {formatBytes(used)} / {formatBytes(limit)} ({percent.toFixed(2)}%)
              </span>
            </div>

            <div className="h-3 w-full bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  percent > 90 ? 'bg-rose-500' : percent > 75 ? 'bg-amber-500' : 'bg-indigo-600'
                }`}
                style={{ width: `${Math.max(2, percent)}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-zinc-500">
              <span>Used: {formatBytes(used)}</span>
              <span>Available Remaining: {formatBytes(Math.max(0, limit - used))}</span>
            </div>
          </div>

          {/* Plan & Quota Editor */}
          <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-5">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Modify Subscription & Quota
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Grant enterprise tiers, add promotional quota, or update sales notes.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                  Subscription Tier
                </label>
                <select
                  value={selectedPlan}
                  onChange={(e) => setSelectedPlan(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                >
                  <option value="individual">Individual Plan (5 GB Base Quota)</option>
                  <option value="team">Team Workspace Plan (25 GB Base Quota)</option>
                  <option value="enterprise">Enterprise Plan (100 GB Base Quota)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                  Grant Bonus Storage (GB)
                </label>
                <input
                  type="number"
                  min="0"
                  max="1000"
                  placeholder="e.g. 10 (adds +10 GB)"
                  value={bonusStorageGB}
                  onChange={(e) => setBonusStorageGB(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                Internal CRM Account Notes
              </label>
              <textarea
                rows={4}
                value={crmNotes}
                onChange={(e) => setCrmNotes(e.target.value)}
                placeholder="Log customer discussions, contractual discounts, deal status, custom requirements, or renewal dates..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs text-slate-800 dark:text-zinc-200 outline-none focus:border-indigo-500 resize-none font-sans"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                disabled={isSavingPlan}
                onClick={handleSavePlan}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition active:scale-95 disabled:opacity-50"
              >
                <Save size={13} />
                <span>{isSavingPlan ? 'Saving Changes...' : 'Save Plan & Notes'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Col: Revenue & Payment Ledger */}
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <CreditCard size={16} className="text-emerald-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Payment Ledger
                </h3>
              </div>
              <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                Total Paid: ₹{customer.totalPaidAmount || 0}
              </span>
            </div>

            {customer.paymentHistory && customer.paymentHistory.length > 0 ? (
              <div className="space-y-2.5 max-h-[350px] overflow-y-auto pr-1">
                {customer.paymentHistory.map((p, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-800 text-xs flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        ₹{p.amount}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {p.notes || 'Direct payment recorded'}
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {new Date(p.date || Date.now()).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-slate-400 dark:text-zinc-500">
                <DollarSign size={24} className="mx-auto mb-2 opacity-40" />
                <p>No offline payments recorded yet.</p>
                <p className="text-[10px] text-slate-400 mt-1">
                  Click "Record Payment" to log subscriptions or invoices.
                </p>
              </div>
            )}

            <button
              onClick={() => setShowPaymentModal(true)}
              className="w-full py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-xs font-bold flex items-center justify-center gap-1.5 transition"
            >
              <Plus size={13} />
              <span>Record New Payment</span>
            </button>
          </div>
        </div>
      </div>

      {/* Record Payment Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Record Payment for {customer.name}
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Log an invoice, subscription renewal, or manual wire transfer payment.
            </p>

            <form onSubmit={handleRecordPayment} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Amount (₹ INR)
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  placeholder="e.g. 1999"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-sm font-bold text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Notes / Reference
                </label>
                <input
                  type="text"
                  placeholder="e.g. Annual Team Plan Invoice #1024"
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingPayment}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition disabled:opacity-50"
                >
                  {isSavingPayment ? 'Recording...' : 'Record Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
