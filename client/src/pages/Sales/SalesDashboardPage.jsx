import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Users,
  DollarSign,
  HardDrive,
  TrendingUp,
  Ticket,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Copy,
  ExternalLink,
  Edit3,
  Trash2,
  RefreshCw,
  Sparkles,
  ShieldCheck,
  CreditCard,
  Gift,
  ArrowUpRight,
  Database,
  Calendar,
  AlertCircle,
  X,
  Mail,
  Zap,
  ChevronRight,
  FileText,
  CheckSquare,
  Clock,
  Layers,
  Activity,
  UserX,
  MessageSquare,
} from 'lucide-react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';

export const SalesDashboardPage = () => {
  const { user } = useAuth();
  const { toast } = useNotification();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Active Tab from URL query or default
  const activeTab = searchParams.get('tab') || 'overview';
  const setActiveTab = (tab) => {
    setSearchParams({ tab });
  };

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  // CRM Search, Filter & Sort
  const [searchTerm, setSearchTerm] = useState('');
  const [planFilter, setPlanFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'storage' | 'paid'

  // Selected customer for detailed CRM drawer
  const [inspectingUser, setInspectingUser] = useState(null);

  // Modals
  const [showCreateCouponModal, setShowCreateCouponModal] = useState(false);
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    discountType: 'percentage',
    discountValue: 20,
    applicablePlan: 'all',
    maxRedemptions: 100,
    expiresAt: '',
    description: '',
  });

  const [planModalData, setPlanModalData] = useState({ plan: 'individual', bonusStorageGB: '', crmNotes: '' });
  const [paymentModalData, setPaymentModalData] = useState({ amount: '', notes: '' });
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  // Churn Search & Filter
  const [churnSearch, setChurnSearch] = useState('');
  const [churnReasonFilter, setChurnReasonFilter] = useState('all');

  // Pricing config editing state
  const [pricingState, setPricingState] = useState(null);
  const [isSavingPricing, setIsSavingPricing] = useState(false);

  // Fetch 100% Real Sales Data
  const fetchSalesData = async () => {
    try {
      setLoading(true);
      const res = await api.getSalesOverview();
      if (res && res.analytics) {
        setData(res);
        setPricingState(res.pricingPlans);
        // If drawer is open, keep inspecting user updated
        if (inspectingUser) {
          const updated = res.users?.find((u) => u._id === inspectingUser._id);
          if (updated) setInspectingUser(updated);
        }
      }
    } catch (err) {
      console.error('Failed to load real sales data:', err.message);
      toast('Failed to load live data from database.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSalesData();
  }, []);

  // Format bytes into accurate readable string without fabricating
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

  // Filtered & Sorted CRM users
  const filteredUsers = useMemo(() => {
    if (!data?.users) return [];
    let list = [...data.users];

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      list = list.filter(
        (u) =>
          (u.name || '').toLowerCase().includes(q) ||
          (u.email || '').toLowerCase().includes(q) ||
          (u.plan || '').toLowerCase().includes(q)
      );
    }

    if (planFilter !== 'all') {
      list = list.filter((u) => (u.plan || 'individual').toLowerCase() === planFilter.toLowerCase());
    }

    if (sortBy === 'newest') {
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    } else if (sortBy === 'storage') {
      list.sort((a, b) => (b.storageUsedBytes || 0) - (a.storageUsedBytes || 0));
    } else if (sortBy === 'paid') {
      list.sort((a, b) => (b.totalPaidAmount || 0) - (a.totalPaidAmount || 0));
    }

    return list;
  }, [data?.users, searchTerm, planFilter, sortBy]);

  // Filtered Churn Records
  const filteredChurnList = useMemo(() => {
    const list = data?.churnAnalytics?.feedbacks || [];
    return list.filter((item) => {
      const matchesReason = churnReasonFilter === 'all' || item.reason === churnReasonFilter;
      const q = churnSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (item.userName && item.userName.toLowerCase().includes(q)) ||
        (item.userEmail && item.userEmail.toLowerCase().includes(q)) ||
        (item.feedback && item.feedback.toLowerCase().includes(q)) ||
        (item.reason && item.reason.toLowerCase().includes(q));
      return matchesReason && matchesSearch;
    });
  }, [data?.churnAnalytics?.feedbacks, churnSearch, churnReasonFilter]);

  // Handle Coupon Creation
  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    if (!newCoupon.code.trim()) {
      toast('Please enter a coupon code', 'error');
      return;
    }
    try {
      await api.createCoupon(newCoupon);
      toast(`Coupon ${newCoupon.code.toUpperCase()} created successfully!`, 'success');
      setShowCreateCouponModal(false);
      setNewCoupon({
        code: '',
        discountType: 'percentage',
        discountValue: 20,
        applicablePlan: 'all',
        maxRedemptions: 100,
        expiresAt: '',
        description: '',
      });
      fetchSalesData();
    } catch (err) {
      toast(err.message || 'Failed to create coupon', 'error');
    }
  };

  // Handle Toggle Coupon Active
  const handleToggleCoupon = async (coupon) => {
    try {
      await api.updateCoupon(coupon._id || coupon.id, { isActive: !coupon.isActive });
      toast(`Coupon ${coupon.code} ${coupon.isActive ? 'paused' : 'activated'}.`, 'info');
      fetchSalesData();
    } catch (err) {
      toast('Failed to update coupon', 'error');
    }
  };

  // Handle Delete Coupon
  const handleDeleteCoupon = async (couponId) => {
    if (!window.confirm('Are you sure you want to delete this coupon code?')) return;
    try {
      await api.deleteCoupon(couponId);
      toast('Coupon deleted', 'success');
      fetchSalesData();
    } catch (err) {
      toast('Failed to delete coupon', 'error');
    }
  };

  // Handle Update User Plan & Quota
  const handleSaveUserPlan = async () => {
    if (!inspectingUser) return;
    try {
      await api.updateUserPlan(inspectingUser._id, planModalData);
      toast(`Updated plan & quota for ${inspectingUser.name}`, 'success');
      fetchSalesData();
    } catch (err) {
      toast(err.message || 'Failed to update user', 'error');
    }
  };

  // Handle Record Payment
  const handleSavePayment = async () => {
    if (!inspectingUser || !paymentModalData.amount) return;
    try {
      await api.recordUserPayment(inspectingUser._id, paymentModalData);
      toast(`Recorded ₹${paymentModalData.amount} payment for ${inspectingUser.name}`, 'success');
      setShowPaymentModal(false);
      setPaymentModalData({ amount: '', notes: '' });
      fetchSalesData();
    } catch (err) {
      toast(err.message || 'Failed to record payment', 'error');
    }
  };

  // Handle Save Pricing Plans
  const handleSavePricing = async () => {
    try {
      setIsSavingPricing(true);
      await api.updatePricingPlans(pricingState);
      toast('Pricing matrix saved and published live!', 'success');
    } catch (err) {
      toast('Failed to save pricing configuration', 'error');
    } finally {
      setIsSavingPricing(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
          Connecting to MongoDB Atlas & Loading Live Sales Metrics...
        </p>
      </div>
    );
  }

  const { analytics, coupons } = data || {};

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 select-none">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
            {activeTab === 'crm'
              ? 'Customer CRM & Storage Intelligence'
              : activeTab === 'pricing'
              ? 'Pricing & Subscription Tiers'
              : activeTab === 'coupons'
              ? 'Coupons & Promotional Offers'
              : activeTab === 'churn'
              ? 'Churn Analytics & Exit Feedback'
              : 'Sales & Growth Velocity'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {activeTab === 'crm'
              ? `Real-time database footprint for ${data?.users?.length || 0} registered accounts`
              : activeTab === 'pricing'
              ? 'Configure plans, storage quotas, and feature flags live'
              : activeTab === 'coupons'
              ? 'Manage active promo codes and custom campaign discounts'
              : activeTab === 'churn'
              ? `Exit intelligence and deletion reasons for ${data?.churnAnalytics?.totalChurned || 0} accounts`
              : 'Direct MongoDB Atlas metrics & revenue pipeline'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'coupons' && (
            <button
              onClick={() => setShowCreateCouponModal(true)}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition active:scale-95"
            >
              <Plus size={13} />
              <span>New Coupon</span>
            </button>
          )}

          <button
            onClick={fetchSalesData}
            disabled={loading}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 transition"
            title="Refresh database metrics"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-indigo-500' : ''} />
          </button>
        </div>
      </div>

      {/* Interactive Tabs Strip */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-zinc-800/80 rounded-2xl w-fit max-w-full overflow-x-auto shadow-inner">
        {[
          { id: 'overview', label: 'Overview & Velocity', icon: Activity },
          { id: 'crm', label: `CRM (${data?.users?.length || 0})`, icon: Users },
          { id: 'pricing', label: 'Pricing Matrix', icon: CreditCard },
          { id: 'coupons', label: `Coupons (${data?.coupons?.length || 0})`, icon: Ticket },
          { id: 'churn', label: `Churn & Exit (${data?.churnAnalytics?.totalChurned || 0})`, icon: UserX },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap ${
                isActive
                  ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon size={13} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: OVERVIEW & REAL ANALYTICS                                          */}
      {/* ========================================================================= */}
      {activeTab === 'overview' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Real KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Total Signed Up Users */}
            <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Total Signed Up
                </span>
                <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Users size={16} />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-slate-900 dark:text-white">
                  {analytics?.totalUsers || 0}
                </span>
                <span className="text-xs font-bold text-slate-400">real accounts</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                Verified records in MongoDB Atlas
              </p>
            </div>

            {/* Total Revenue */}
            <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Total Revenue
                </span>
                <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <DollarSign size={16} />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-slate-900 dark:text-white">
                  ₹{(analytics?.totalRevenue || 0).toLocaleString()}
                </span>
                <span className="text-xs text-slate-400">MRR ₹{(analytics?.mrr || 0).toLocaleString()}</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                Paid accounts: {analytics?.paidUsersCount || 0} of {analytics?.totalUsers || 0}
              </p>
            </div>

            {/* Total Real Storage Used */}
            <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Platform Storage Used
                </span>
                <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                  <HardDrive size={16} />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl font-black text-slate-900 dark:text-white">
                  {formatBytes(analytics?.totalStorageUsedBytes || 0)}
                </span>
                <span className="text-xs text-slate-400">/ 500 GB Pool</span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden mt-2">
                <div
                  className="bg-purple-600 h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        1,
                        ((analytics?.totalStorageUsedBytes || 0) /
                          (analytics?.totalStorageLimitBytes || 500 * 1024 * 1024 * 1024)) *
                          100
                      )
                    )}%`,
                  }}
                />
              </div>
            </div>

            {/* Conversion Rate */}
            <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Paid Conversion
                </span>
                <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <TrendingUp size={16} />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-slate-900 dark:text-white">
                  {analytics?.conversionRate || '0.0%'}
                </span>
                <span className="text-xs text-slate-400">paid / total</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                Active coupons: {coupons?.length || 0}
              </p>
            </div>

            {/* Churned & Deleted Accounts */}
            <div
              onClick={() => setActiveTab('churn')}
              className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm cursor-pointer hover:border-rose-400 dark:hover:border-rose-600 transition group"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Churned Accounts
                </span>
                <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center group-hover:scale-110 transition">
                  <UserX size={16} />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-rose-600 dark:text-rose-400">
                  {data?.churnAnalytics?.totalChurned || 0}
                </span>
                <span className="text-xs text-slate-400">exit feedback</span>
              </div>
              <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold mt-1 flex items-center gap-1 group-hover:underline">
                <span>View exit reasons & insights</span>
                <ChevronRight size={12} />
              </p>
            </div>
          </div>

          {/* Real Sign-up Timeline */}
          <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Incoming Users Sign-Up Timeline
                </h3>
                <p className="text-xs text-slate-400 dark:text-zinc-500">
                  Actual user registrations recorded in the database
                </p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
                Exact Timestamps
              </span>
            </div>

            {/* Real Signups Breakdown */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              {analytics?.dailySignups?.map((s, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700/60 text-center"
                >
                  <span className="text-[11px] text-slate-400 block mb-1">{s.date}</span>
                  <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
                    +{s.signups}
                  </span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">user sign-ups</span>
                </div>
              ))}
            </div>
          </div>

          {/* Plan Breakdown & Real Registered Users Feed */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Plan Tier Distribution */}
            <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Plan Tier Distribution
              </h3>

              <div className="space-y-3">
                <div className="p-3 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                      Individual Free Plan
                    </span>
                  </div>
                  <span className="text-xs font-black text-slate-900 dark:text-white">
                    {analytics?.planCounts?.individual || 0} accounts
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                    <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                      Team Plan (Single Team)
                    </span>
                  </div>
                  <span className="text-xs font-black text-slate-900 dark:text-white">
                    {analytics?.planCounts?.team || 0} teams
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
                    <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                      Enterprise Organization
                    </span>
                  </div>
                  <span className="text-xs font-black text-slate-900 dark:text-white">
                    {analytics?.planCounts?.enterprise || 0} orgs
                  </span>
                </div>
              </div>
            </div>

            {/* Real Registered Users List */}
            <div className="lg:col-span-2 p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Real Users in Database ({data?.users?.length || 0})
                </h3>
                <button
                  onClick={() => setActiveTab('crm')}
                  className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Manage in CRM →
                </button>
              </div>

              <div className="space-y-2">
                {data?.users?.map((u) => (
                  <div
                    key={u._id}
                    onClick={() => {
                      setInspectingUser(u);
                      setPlanModalData({ plan: u.plan, bonusStorageGB: '', crmNotes: u.crmNotes || '' });
                      setActiveTab('crm');
                    }}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800 hover:border-indigo-400 transition cursor-pointer flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={u.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${u.name}`}
                        alt={u.name}
                        className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-zinc-700 object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {u.name}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">{u.email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0 text-xs">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-200 dark:bg-zinc-700 text-slate-700 dark:text-zinc-300 capitalize">
                        {u.plan}
                      </span>
                      <span className="font-mono text-slate-500 font-semibold">
                        {formatBytes(u.storageUsedBytes)}
                      </span>
                      <ChevronRight size={14} className="text-slate-400" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: REAL CUSTOMER CRM & STORAGE                                        */}
      {/* ========================================================================= */}
      {activeTab === 'crm' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Search, Filter & Sort Controls */}
          <div className="p-4 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative w-full md:w-80">
              <Search size={15} className="absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                placeholder="Search by customer name, email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs outline-none focus:border-indigo-500 text-slate-900 dark:text-white"
              />
            </div>

            {/* Plan filter pills & sort */}
            <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto">
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-800 p-1 rounded-xl text-xs font-semibold shrink-0">
                {['all', 'individual', 'team', 'enterprise'].map((p) => (
                  <button
                    key={p}
                    onClick={() => setPlanFilter(p)}
                    className={`px-2.5 py-1 rounded-lg capitalize transition ${
                      planFilter === p
                        ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs font-bold'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {p === 'all' ? 'All Plans' : p}
                  </button>
                ))}
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs font-semibold text-slate-700 dark:text-zinc-200 outline-none cursor-pointer shrink-0"
              >
                <option value="newest">Sort: Newest First</option>
                <option value="storage">Sort: Highest Storage</option>
                <option value="paid">Sort: Highest Paid</option>
              </select>
            </div>
          </div>

          {/* Customer CRM Table */}
          <div className="rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-zinc-950 border-b border-slate-200 dark:border-zinc-800 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  <tr>
                    <th className="py-3 px-4">Customer Details</th>
                    <th className="py-3 px-4">Signed Up</th>
                    <th className="py-3 px-4">Plan Tier</th>
                    <th className="py-3 px-4">Real Storage Used</th>
                    <th className="py-3 px-4">Paid to Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        No customers match the current search or filters.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const used = u.storageUsedBytes || 0;
                      const limit = u.storageLimitBytes || 5 * 1024 * 1024 * 1024;
                      const storagePercent = ((used / limit) * 100).toFixed(2);

                      return (
                        <tr
                          key={u._id}
                          onClick={() => navigate(`/sales/customer/${u._id}`)}
                          className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition cursor-pointer"
                        >
                          {/* Name & Email */}
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <img
                                src={u.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${u.name}`}
                                alt={u.name}
                                className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-zinc-800 object-cover shrink-0"
                              />
                              <div>
                                <p className="font-bold text-slate-900 dark:text-white">{u.name}</p>
                                <p className="text-[11px] text-slate-400">{u.email}</p>
                              </div>
                            </div>
                          </td>

                          {/* Created date */}
                          <td className="py-3.5 px-4 text-slate-500 dark:text-zinc-400">
                            {new Date(u.createdAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </td>

                          {/* Plan */}
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider ${
                                u.plan === 'enterprise'
                                  ? 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300'
                                  : u.plan === 'team'
                                  ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                                  : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              {u.plan}
                            </span>
                          </td>

                          {/* Exact Real Storage */}
                          <td className="py-3.5 px-4">
                            <div className="w-40 space-y-1">
                              <div className="flex justify-between text-[11px] text-slate-700 dark:text-zinc-300 font-mono">
                                <span>{formatBytes(used)}</span>
                                <span className="text-[10px] text-slate-400 font-sans">
                                  of {formatBytes(limit)}
                                </span>
                              </div>
                              <div className="w-full bg-slate-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-indigo-600 transition-all"
                                  style={{ width: `${Math.min(100, Math.max(used > 0 ? 3 : 0, Number(storagePercent)))}%` }}
                                />
                              </div>
                            </div>
                          </td>

                          {/* Total Paid (REAL) */}
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-slate-900 dark:text-white">
                              ₹{(u.totalPaidAmount || 0).toLocaleString()}
                            </span>
                          </td>

                          {/* Action Button */}
                          <td className="py-3.5 px-4 text-right">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/sales/customer/${u._id}`);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 font-bold text-[11px] transition"
                            >
                              Open CRM →
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: PRICING & TIER MANAGER                                             */}
      {/* ========================================================================= */}
      {activeTab === 'pricing' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Plan Pricing & Quota Configurations
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Set monthly prices, storage quotas, and toggle Public Beta Free Mode
              </p>
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pricingState?.isBetaFree ?? true}
                  onChange={(e) =>
                    setPricingState((prev) => ({ ...prev, isBetaFree: e.target.checked }))
                  }
                  className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                  Public Beta Free Mode (All Plans ₹0)
                </span>
              </label>

              <button
                onClick={handleSavePricing}
                disabled={isSavingPricing}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm transition active:scale-95 disabled:opacity-50"
              >
                {isSavingPricing ? 'Publishing...' : 'Save & Publish Live'}
              </button>
            </div>
          </div>

          {/* Plan Editor Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {pricingState?.plans?.map((p, idx) => (
              <div
                key={p.id}
                className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-extrabold text-base text-slate-900 dark:text-white">
                    {p.name}
                  </h4>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400">
                    {p.id}
                  </span>
                </div>

                <div className="space-y-3 pt-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Regular Price (₹ / mo)
                    </label>
                    <input
                      type="number"
                      value={p.regularPrice || 0}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setPricingState((prev) => {
                          const updated = [...prev.plans];
                          updated[idx] = { ...updated[idx], regularPrice: val };
                          return { ...prev, plans: updated };
                        });
                      }}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Storage Quota (GB)
                    </label>
                    <input
                      type="number"
                      value={p.storageLimitGB || 5}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setPricingState((prev) => {
                          const updated = [...prev.plans];
                          updated[idx] = { ...updated[idx], storageLimitGB: val };
                          return { ...prev, plans: updated };
                        });
                      }}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Included Features
                    </label>
                    <ul className="space-y-1.5 text-xs text-slate-600 dark:text-zinc-300">
                      {p.features?.map((f, fIdx) => (
                        <li key={fIdx} className="flex items-center gap-2">
                          <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: COUPONS & DISCOUNTS                                                */}
      {/* ========================================================================= */}
      {activeTab === 'coupons' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Active Promotional Codes & Coupons ({coupons?.length || 0})
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Issue discount vouchers for customers and marketing campaigns
              </p>
            </div>
            <button
              onClick={() => setShowCreateCouponModal(true)}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition active:scale-95 shrink-0"
            >
              <Plus size={14} />
              <span>Create Coupon</span>
            </button>
          </div>

          {/* Coupon Cards */}
          {coupons?.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800">
              <Ticket size={32} className="mx-auto text-slate-400 mb-3" />
              <h4 className="font-bold text-slate-800 dark:text-zinc-200 text-sm">No Active Coupons</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                No promotional codes have been created yet. Click "+ Create Coupon" above to issue your first discount code.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {coupons?.map((coupon) => (
                <div
                  key={coupon._id || coupon.code}
                  className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="px-3 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-mono font-black text-sm tracking-wide border border-indigo-200 dark:border-indigo-800">
                        {coupon.code}
                      </span>
                      <button
                        onClick={() => handleToggleCoupon(coupon)}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase transition ${
                          coupon.isActive
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-200 dark:bg-zinc-800 text-slate-500'
                        }`}
                      >
                        {coupon.isActive ? 'Active' : 'Paused'}
                      </button>
                    </div>

                    <div className="mb-2">
                      <span className="text-2xl font-black text-slate-900 dark:text-white">
                        {coupon.discountType === 'percentage'
                          ? `${coupon.discountValue}% OFF`
                          : `₹${coupon.discountValue} FLAT OFF`}
                      </span>
                      <span className="text-xs text-slate-400 block mt-0.5 capitalize">
                        Plan: {coupon.applicablePlan}
                      </span>
                    </div>

                    {coupon.description && (
                      <p className="text-xs text-slate-500 dark:text-zinc-400 mt-2 line-clamp-2">
                        {coupon.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between">
                    <span className="text-xs text-slate-400">
                      Used: <strong className="text-slate-800 dark:text-white">{coupon.redemptionsCount || 0}</strong> / {coupon.maxRedemptions || '∞'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          const link = `${window.location.origin}/pricing?coupon=${coupon.code}`;
                          navigator.clipboard.writeText(link);
                          toast(`Copied: ${link}`, 'success');
                        }}
                        className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-xs font-semibold hover:bg-slate-200 transition"
                      >
                        Copy Link
                      </button>
                      <button
                        onClick={() => handleDeleteCoupon(coupon._id || coupon.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 transition"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: CHURN ANALYTICS & EXIT FEEDBACK                                    */}
      {/* ========================================================================= */}
      {activeTab === 'churn' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Top Banner & Filters */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
                  <UserX size={16} />
                </span>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Customer Churn & Exit Intelligence ({data?.churnAnalytics?.totalChurned || 0})
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                Real-time exit reasons, feedback notes, and deleted workspace footprints to prevent churn
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              {/* Search */}
              <div className="relative">
                <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search user, email, feedback..."
                  value={churnSearch}
                  onChange={(e) => setChurnSearch(e.target.value)}
                  className="pl-9 pr-3.5 py-1.5 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none w-full sm:w-64 focus:border-indigo-500"
                />
              </div>

              {/* Reason Filter */}
              <select
                value={churnReasonFilter}
                onChange={(e) => setChurnReasonFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs text-slate-800 dark:text-zinc-200 font-semibold outline-none"
              >
                <option value="all">All Churn Reasons</option>
                <option value="Missing features I need">Missing features I need</option>
                <option value="Too complicated / difficult to use">Too complicated / difficult to use</option>
                <option value="Switching to an alternative tool">Switching to an alternative tool</option>
                <option value="Temporary break / no longer needed">Temporary break / no longer needed</option>
                <option value="Performance issues or bugs">Performance issues or bugs</option>
                <option value="Pricing / too expensive">Pricing / too expensive</option>
                <option value="Privacy or data concerns">Privacy or data concerns</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          {/* Churn Metrics Overview Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 block">
                Total Churned Accounts
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-black text-rose-600 dark:text-rose-400">
                  {data?.churnAnalytics?.totalChurned || 0}
                </span>
                <span className="text-xs text-slate-400">deleted</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                Permanently wiped from system
              </p>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 block">
                Top Reason for Leaving
              </span>
              <div className="mt-2">
                <span className="text-base font-black text-slate-900 dark:text-white line-clamp-1">
                  {Object.keys(data?.churnAnalytics?.reasonCounts || {}).sort(
                    (a, b) => (data?.churnAnalytics?.reasonCounts[b] || 0) - (data?.churnAnalytics?.reasonCounts[a] || 0)
                  )[0] || 'None recorded'}
                </span>
                <span className="text-xs text-slate-400 mt-1 block">
                  {data?.churnAnalytics?.totalChurned
                    ? `${(
                        ((data?.churnAnalytics?.reasonCounts[
                          Object.keys(data?.churnAnalytics?.reasonCounts || {}).sort(
                            (a, b) => (data?.churnAnalytics?.reasonCounts[b] || 0) - (data?.churnAnalytics?.reasonCounts[a] || 0)
                          )[0]
                        ] || 0) /
                          data.churnAnalytics.totalChurned) *
                        100
                      ).toFixed(0)}% of all departures`
                    : 'No exits'}
                </span>
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 block">
                Churn by Plan
              </span>
              <div className="mt-2 flex items-center gap-3">
                <div>
                  <span className="text-lg font-black text-slate-900 dark:text-white">
                    {data?.churnAnalytics?.planChurnCounts?.individual || 0}
                  </span>
                  <span className="text-[10px] text-slate-400 block font-semibold">Individual</span>
                </div>
                <div className="h-6 w-px bg-slate-200 dark:bg-zinc-800" />
                <div>
                  <span className="text-lg font-black text-indigo-600 dark:text-indigo-400">
                    {data?.churnAnalytics?.planChurnCounts?.team || 0}
                  </span>
                  <span className="text-[10px] text-slate-400 block font-semibold">Team</span>
                </div>
                <div className="h-6 w-px bg-slate-200 dark:bg-zinc-800" />
                <div>
                  <span className="text-lg font-black text-purple-600 dark:text-purple-400">
                    {data?.churnAnalytics?.planChurnCounts?.enterprise || 0}
                  </span>
                  <span className="text-[10px] text-slate-400 block font-semibold">Enterprise</span>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 block">
                Detailed Feedback Given
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-black text-indigo-600 dark:text-indigo-400">
                  {(data?.churnAnalytics?.feedbacks || []).filter((f) => f.feedback && f.feedback.trim().length > 0).length}
                </span>
                <span className="text-xs text-slate-400">
                  / {data?.churnAnalytics?.totalChurned || 0} users
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                Written suggestions & notes
              </p>
            </div>
          </div>

          {/* Reason Frequency Breakdown */}
          {data?.churnAnalytics?.totalChurned > 0 && Object.keys(data?.churnAnalytics?.reasonCounts || {}).length > 0 && (
            <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                Departure Reason Breakdown
              </h4>
              <div className="space-y-3">
                {Object.entries(data.churnAnalytics.reasonCounts)
                  .sort(([, a], [, b]) => b - a)
                  .map(([reason, count]) => {
                    const pct = Math.round((count / data.churnAnalytics.totalChurned) * 100);
                    return (
                      <div key={reason} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800 dark:text-zinc-200">{reason}</span>
                          <span className="text-slate-500 dark:text-zinc-400 font-mono">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-rose-500 to-amber-500 rounded-full transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Exit Feed / Feedbacks List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Exit Log & User Feedback ({filteredChurnList.length})
              </h4>
              <span className="text-xs text-slate-400">Sorted by most recent</span>
            </div>

            {filteredChurnList.length === 0 ? (
              <div className="p-12 text-center rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800">
                <UserX size={36} className="mx-auto text-slate-400 mb-3" />
                <h4 className="font-bold text-slate-800 dark:text-zinc-200 text-sm">
                  {data?.churnAnalytics?.totalChurned === 0
                    ? 'Zero Churn Recorded!'
                    : 'No matching exit records found'}
                </h4>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  {data?.churnAnalytics?.totalChurned === 0
                    ? 'No accounts have been deleted. All registered users are active on Seyal.'
                    : 'Try clearing your search keyword or reason filter to see all departures.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredChurnList.map((item, idx) => (
                  <div
                    key={item._id || idx}
                    className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold text-sm shrink-0">
                          {item.userName ? item.userName.charAt(0).toUpperCase() : 'U'}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h5 className="font-extrabold text-sm text-slate-900 dark:text-white">
                              {item.userName || 'Anonymous User'}
                            </h5>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300">
                              {item.userPlan || 'individual'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400">{item.userEmail || 'Email not captured'}</p>
                        </div>
                      </div>

                      <div className="text-left sm:text-right">
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/50 inline-block">
                          {item.reason}
                        </span>
                        <p className="text-[11px] text-slate-400 mt-1">
                          {item.createdAt ? new Date(item.createdAt).toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          }) : ''}
                        </p>
                      </div>
                    </div>

                    {/* Feedback Quote */}
                    {item.feedback ? (
                      <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-800 flex items-start gap-2.5">
                        <MessageSquare size={15} className="text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                        <p className="text-xs text-slate-700 dark:text-zinc-300 italic leading-relaxed">
                          "{item.feedback}"
                        </p>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 italic">No additional feedback text provided.</p>
                    )}

                    {/* Data Footprint at Exit */}
                    {item.dataSummary && (
                      <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-slate-100 dark:border-zinc-800/80 text-[11px] text-slate-500 dark:text-zinc-400">
                        <span className="font-semibold text-slate-400">Data footprint erased:</span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 font-mono">
                          📝 {item.dataSummary.notesCount || 0} notes
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 font-mono">
                          ✅ {item.dataSummary.todosCount || 0} tasks
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 font-mono">
                          🔥 {item.dataSummary.habitsCount || 0} habits
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 font-mono">
                          ⏰ {(item.dataSummary.remindersCount || 0) + (item.dataSummary.alarmsCount || 0)} alerts
                        </span>
                        {(item.dataSummary.teamsOwned || 0) > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-mono">
                            👥 {item.dataSummary.teamsOwned} teams
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Inspecting user CRM drawer moved to dedicated page /sales/customer/:userId */}
      {false && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-white dark:bg-zinc-900 border-l border-slate-200 dark:border-zinc-800 h-full overflow-y-auto p-6 space-y-6 shadow-2xl animate-in slide-in-from-right duration-200">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-3">
                <img
                  src={inspectingUser.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${inspectingUser.name}`}
                  alt={inspectingUser.name}
                  className="w-12 h-12 rounded-2xl bg-slate-200 dark:bg-zinc-800 object-cover"
                />
                <div>
                  <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                    {inspectingUser.name}
                  </h3>
                  <p className="text-xs text-slate-400">{inspectingUser.email}</p>
                </div>
              </div>
              <button
                onClick={() => setInspectingUser(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {/* Customer Summary Cards */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700/60">
                <span className="text-slate-400 block mb-1">Customer ID</span>
                <span className="font-mono font-bold text-slate-800 dark:text-zinc-200 truncate block">
                  {inspectingUser._id}
                </span>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700/60">
                <span className="text-slate-400 block mb-1">Signed Up On</span>
                <span className="font-bold text-slate-800 dark:text-zinc-200">
                  {new Date(inspectingUser.createdAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </span>
              </div>
            </div>

            {/* Exact Storage Breakdown */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200 dark:border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <HardDrive size={16} className="text-purple-600" />
                  <span className="font-bold text-xs text-slate-900 dark:text-white">
                    Exact Storage Consumed
                  </span>
                </div>
                <span className="font-mono font-bold text-xs text-purple-600 dark:text-purple-400">
                  {formatBytes(inspectingUser.storageUsedBytes)}
                </span>
              </div>

              <div className="w-full bg-slate-200 dark:bg-zinc-700 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-purple-600 h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        inspectingUser.storageUsedBytes > 0 ? 3 : 0,
                        (inspectingUser.storageUsedBytes / (inspectingUser.storageLimitBytes || 5368709120)) * 100
                      )
                    )}%`,
                  }}
                />
              </div>

              {/* Real Documents Count */}
              <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
                <div className="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800">
                  <span className="font-black text-slate-900 dark:text-white block">
                    {inspectingUser.metrics?.notesCount || 0}
                  </span>
                  <span className="text-[10px] text-slate-400">Notes</span>
                </div>
                <div className="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800">
                  <span className="font-black text-slate-900 dark:text-white block">
                    {inspectingUser.metrics?.todosCount || 0}
                  </span>
                  <span className="text-[10px] text-slate-400">Todos</span>
                </div>
                <div className="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800">
                  <span className="font-black text-slate-900 dark:text-white block">
                    {inspectingUser.metrics?.habitsCount || 0}
                  </span>
                  <span className="text-[10px] text-slate-400">Habits</span>
                </div>
              </div>
            </div>

            {/* Plan Tier Assignment */}
            <div className="space-y-3 pt-2 text-xs">
              <h4 className="font-extrabold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                Plan & Storage Management
              </h4>

              <div>
                <label className="font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                  Assigned Plan
                </label>
                <select
                  value={planModalData.plan}
                  onChange={(e) =>
                    setPlanModalData((prev) => ({ ...prev, plan: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 font-bold text-slate-900 dark:text-white outline-none"
                >
                  <option value="individual">Individual Plan (5 GB Quota)</option>
                  <option value="team">Team Plan (25 GB Quota)</option>
                  <option value="enterprise">Enterprise Organization (100 GB Quota)</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                  Grant Additional Storage (+GB)
                </label>
                <input
                  type="number"
                  placeholder="e.g. 5, 10, 20"
                  value={planModalData.bonusStorageGB}
                  onChange={(e) =>
                    setPlanModalData((prev) => ({ ...prev, bonusStorageGB: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white font-bold outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                  CRM Internal Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="Record customer preferences, deal terms, or special requirements..."
                  value={planModalData.crmNotes}
                  onChange={(e) =>
                    setPlanModalData((prev) => ({ ...prev, crmNotes: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white outline-none"
                />
              </div>

              <button
                onClick={handleSaveUserPlan}
                className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition shadow-sm"
              >
                Save Plan & Quota Updates
              </button>
            </div>

            {/* Payment Ledger */}
            <div className="pt-4 border-t border-slate-100 dark:border-zinc-800 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-extrabold text-slate-900 dark:text-white">
                    Payment Ledger
                  </h4>
                  <p className="text-[11px] text-slate-400">Total Paid: ₹{(inspectingUser.totalPaidAmount || 0).toLocaleString()}</p>
                </div>
                <button
                  onClick={() => setShowPaymentModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shadow-sm transition"
                >
                  + Record Payment
                </button>
              </div>
            </div>

            {/* Direct Contact */}
            <div className="pt-2">
              <a
                href={`mailto:${inspectingUser.email}`}
                className="w-full py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 font-bold text-xs flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-zinc-800 transition"
              >
                <Mail size={14} />
                <span>Send Email to {inspectingUser.email}</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: CREATE COUPON                                                      */}
      {/* ========================================================================= */}
      {showCreateCouponModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Ticket className="text-indigo-600" size={18} />
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                  Create Promotional Coupon
                </h3>
              </div>
              <button
                onClick={() => setShowCreateCouponModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateCoupon} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                  Coupon Code
                </label>
                <input
                  type="text"
                  placeholder="e.g. SEYAL50, LAUNCHVIP"
                  value={newCoupon.code}
                  onChange={(e) =>
                    setNewCoupon((prev) => ({ ...prev, code: e.target.value.toUpperCase() }))
                  }
                  required
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 font-mono font-bold text-slate-900 dark:text-white uppercase outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                    Discount Type
                  </label>
                  <select
                    value={newCoupon.discountType}
                    onChange={(e) =>
                      setNewCoupon((prev) => ({ ...prev, discountType: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white outline-none"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="flat">Flat Amount (₹)</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                    Discount Value
                  </label>
                  <input
                    type="number"
                    value={newCoupon.discountValue}
                    onChange={(e) =>
                      setNewCoupon((prev) => ({ ...prev, discountValue: e.target.value }))
                    }
                    required
                    min={1}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white font-bold outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                    Applicable Plan
                  </label>
                  <select
                    value={newCoupon.applicablePlan}
                    onChange={(e) =>
                      setNewCoupon((prev) => ({ ...prev, applicablePlan: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white outline-none"
                  >
                    <option value="all">All Plans</option>
                    <option value="individual">Individual Plan</option>
                    <option value="team">Team Plan</option>
                    <option value="enterprise">Enterprise Plan</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                    Max Redemptions
                  </label>
                  <input
                    type="number"
                    value={newCoupon.maxRedemptions}
                    onChange={(e) =>
                      setNewCoupon((prev) => ({ ...prev, maxRedemptions: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                  Campaign Description
                </label>
                <input
                  type="text"
                  placeholder="e.g. 50% Welcome discount for new early users"
                  value={newCoupon.description}
                  onChange={(e) =>
                    setNewCoupon((prev) => ({ ...prev, description: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateCouponModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold shadow-sm"
                >
                  Create & Activate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: RECORD PAYMENT                                                     */}
      {/* ========================================================================= */}
      {false && showPaymentModal && inspectingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                  Record Customer Payment
                </h3>
                <p className="text-xs text-slate-400">{inspectingUser.name}</p>
              </div>
              <button
                onClick={() => setShowPaymentModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                  Payment Amount (₹ INR)
                </label>
                <input
                  type="number"
                  placeholder="e.g. 1999"
                  value={paymentModalData.amount}
                  onChange={(e) =>
                    setPaymentModalData((prev) => ({ ...prev, amount: e.target.value }))
                  }
                  required
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 font-black text-lg text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                  Payment Notes / Invoice Ref
                </label>
                <input
                  type="text"
                  placeholder="e.g. Annual Team License via UPI"
                  value={paymentModalData.notes}
                  onChange={(e) =>
                    setPaymentModalData((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSavePayment}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-sm"
                >
                  Record Payment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
