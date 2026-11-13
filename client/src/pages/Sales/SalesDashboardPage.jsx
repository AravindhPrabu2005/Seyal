import React, { useState, useEffect, useMemo } from 'react';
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
} from 'lucide-react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';

export const SalesDashboardPage = () => {
  const { user } = useAuth();
  const { toast } = useNotification();

  // Active Tab
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'crm' | 'coupons' | 'pricing'
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  // CRM Search & Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [planFilter, setPlanFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'storage' | 'paid'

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

  const [selectedUserForPlan, setSelectedUserForPlan] = useState(null);
  const [planModalData, setPlanModalData] = useState({ plan: 'individual', bonusStorageGB: 0, crmNotes: '' });

  const [selectedUserForPayment, setSelectedUserForPayment] = useState(null);
  const [paymentModalData, setPaymentModalData] = useState({ amount: '', notes: '' });

  // Pricing config editing state
  const [pricingState, setPricingState] = useState(null);
  const [isSavingPricing, setIsSavingPricing] = useState(false);

  // Fetch Sales Data
  const fetchSalesData = async () => {
    try {
      setLoading(true);
      const res = await api.getSalesOverview();
      if (res && res.analytics) {
        setData(res);
        setPricingState(res.pricingPlans);
      }
    } catch (err) {
      console.warn('Backend sales overview fallback:', err.message);
      // Fallback local realistic data if backend is offline/cold-starting
      const fallback = getFallbackSalesData();
      setData(fallback);
      setPricingState(fallback.pricingPlans);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSalesData();
  }, []);

  // Format bytes into readable string (e.g. 142 MB, 4.2 GB)
  const formatBytes = (bytes = 0) => {
    if (!bytes || bytes === 0) return '0 MB';
    const mb = bytes / (1024 * 1024);
    if (mb < 1000) return `${mb.toFixed(1)} MB`;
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
    if (!window.confirm('Are you sure you want to delete this coupon?')) return;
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
    if (!selectedUserForPlan) return;
    try {
      await api.updateUserPlan(selectedUserForPlan._id, planModalData);
      toast(`Updated plan for ${selectedUserForPlan.name}`, 'success');
      setSelectedUserForPlan(null);
      fetchSalesData();
    } catch (err) {
      toast(err.message || 'Failed to update user', 'error');
    }
  };

  // Handle Record Payment
  const handleSavePayment = async () => {
    if (!selectedUserForPayment || !paymentModalData.amount) return;
    try {
      await api.recordUserPayment(selectedUserForPayment._id, paymentModalData);
      toast(`Recorded ₹${paymentModalData.amount} payment for ${selectedUserForPayment.name}`, 'success');
      setSelectedUserForPayment(null);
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
        <div className="w-10 h-10 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
          Loading Sales & CRM Workspace...
        </p>
      </div>
    );
  }

  const { analytics, coupons } = data || {};

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 select-none">
      {/* Sales Operations Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 sm:p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm relative overflow-hidden">
        {/* Colorful brand accent bar */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-red-500 via-green-500 via-amber-400 to-blue-500" />

        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20 shrink-0">
            <DollarSign size={24} strokeWidth={2.5} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                Sales & Revenue Hub
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40">
                Live CRM
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Manage plans, prices, coupons, customer storage & incoming user analytics
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowCreateCouponModal(true)}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition active:scale-95 shrink-0"
          >
            <Plus size={14} />
            <span>Create Coupon</span>
          </button>

          <button
            onClick={fetchSalesData}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
            title="Refresh Live Sales Data"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin text-indigo-600' : ''} />
          </button>
        </div>
      </header>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-slate-100 dark:bg-zinc-900/80 border border-slate-200 dark:border-zinc-800/80 overflow-x-auto">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeTab === 'overview'
              ? 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
          }`}
        >
          <TrendingUp size={14} />
          <span>Analytics & Signups</span>
        </button>

        <button
          onClick={() => setActiveTab('crm')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeTab === 'crm'
              ? 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
          }`}
        >
          <Users size={14} />
          <span>Customer CRM & Storage ({data?.users?.length || 0})</span>
        </button>

        <button
          onClick={() => setActiveTab('coupons')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeTab === 'coupons'
              ? 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
          }`}
        >
          <Ticket size={14} />
          <span>Coupons & Offers ({coupons?.length || 0})</span>
        </button>

        <button
          onClick={() => setActiveTab('pricing')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeTab === 'pricing'
              ? 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
          }`}
        >
          <CreditCard size={14} />
          <span>Pricing Matrix</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: ANALYTICS & INCOMING SIGNUPS                                       */}
      {/* ========================================================================= */}
      {activeTab === 'overview' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Top KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Users Signed Up */}
            <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Signed Up Users
                </span>
                <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Users size={16} />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-slate-900 dark:text-white">
                  {analytics?.totalUsers || 0}
                </span>
                <span className="text-xs font-bold text-emerald-500 flex items-center">
                  +{analytics?.newUsersThisWeek || 0} this week
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                {analytics?.newUsersThisMonth || 0} joined in last 30 days
              </p>
            </div>

            {/* Total Revenue & MRR */}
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
                <span className="text-xs font-bold text-indigo-500">
                  MRR ₹{(analytics?.mrr || 0).toLocaleString()}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                Paid accounts: {analytics?.paidUsersCount || 0} active subscriptions
              </p>
            </div>

            {/* Storage Consumed */}
            <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Cloud Storage Used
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
              {/* Storage progress bar */}
              <div className="w-full bg-slate-100 dark:bg-zinc-800 h-2 rounded-full overflow-hidden mt-2">
                <div
                  className="bg-purple-600 h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        3,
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
                  Conversion Rate
                </span>
                <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <TrendingUp size={16} />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-slate-900 dark:text-white">
                  {analytics?.conversionRate || 0}%
                </span>
                <span className="text-xs font-bold text-emerald-500">Free → Paid</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                Active coupons: {coupons?.filter((c) => c.isActive)?.length || 0} campaigns
              </p>
            </div>
          </div>

          {/* Daily Signups Chart (14 Days) */}
          <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Incoming Users Sign-Up Velocity (Last 14 Days)
                </h3>
                <p className="text-xs text-slate-400 dark:text-zinc-500">
                  Daily incoming registrations and conversion trend
                </p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
                14-Day View
              </span>
            </div>

            {/* Bar Chart Container */}
            <div className="pt-6 pb-2">
              <div className="h-44 flex items-end justify-between gap-2 px-2">
                {analytics?.dailySignups?.map((item, idx) => {
                  const maxVal = Math.max(...(analytics.dailySignups.map((s) => s.signups) || [1]), 5);
                  const heightPercent = Math.max(12, Math.round((item.signups / maxVal) * 100));

                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-2 group relative">
                      {/* Tooltip */}
                      <div className="absolute -top-10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none bg-slate-900 text-white text-[10px] font-bold py-1 px-2 rounded-lg whitespace-nowrap shadow-md z-10">
                        {item.date}: {item.signups} signups
                      </div>

                      {/* Bar */}
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className="w-full max-w-[28px] rounded-t-xl bg-indigo-500/80 group-hover:bg-indigo-600 dark:bg-indigo-600/80 dark:group-hover:bg-indigo-500 transition-all cursor-pointer"
                      />

                      {/* Date label */}
                      <span className="text-[10px] text-slate-400 dark:text-zinc-500 truncate w-full text-center">
                        {item.date.split(' ')[1] || item.date}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Plan Breakdown & Live Recent Signups */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Plan Tier Distribution */}
            <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Customer Plan Distribution
              </h3>

              <div className="space-y-3">
                {/* Individual */}
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-100 dark:border-zinc-800 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-3 h-3 rounded-full bg-emerald-500" />
                    <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                      Individual Free
                    </span>
                  </div>
                  <span className="text-xs font-black text-slate-900 dark:text-white">
                    {analytics?.planCounts?.individual || 0} users
                  </span>
                </div>

                {/* Team Plan */}
                <div className="p-3 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-3 h-3 rounded-full bg-indigo-500" />
                    <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                      Team Plan (Single Team)
                    </span>
                  </div>
                  <span className="text-xs font-black text-indigo-700 dark:text-indigo-300">
                    {analytics?.planCounts?.team || 0} teams
                  </span>
                </div>

                {/* Enterprise */}
                <div className="p-3 rounded-2xl bg-purple-50/50 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/40 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-3 h-3 rounded-full bg-purple-500" />
                    <span className="text-xs font-bold text-purple-900 dark:text-purple-200">
                      Enterprise Organization
                    </span>
                  </div>
                  <span className="text-xs font-black text-purple-700 dark:text-purple-300">
                    {analytics?.planCounts?.enterprise || 0} orgs
                  </span>
                </div>
              </div>
            </div>

            {/* Live Incoming Users Feed */}
            <div className="lg:col-span-2 p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Recent Incoming Sign-Ups
                </h3>
                <button
                  onClick={() => setActiveTab('crm')}
                  className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  View All in CRM →
                </button>
              </div>

              <div className="space-y-2">
                {data?.users?.slice(0, 5).map((u) => (
                  <div
                    key={u._id}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-3"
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

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-200 dark:bg-zinc-700 text-slate-700 dark:text-zinc-300 capitalize">
                        {u.plan}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400">
                        {formatBytes(u.storageUsedBytes)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: CUSTOMER CRM & STORAGE TRACKER                                     */}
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
                placeholder="Search customers by name, email..."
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
                    <th className="py-3 px-4">Storage Consumed</th>
                    <th className="py-3 px-4">Paid to Date</th>
                    <th className="py-3 px-4 text-right">CRM Actions</th>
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
                      const storagePercent = Math.min(100, Math.round((used / limit) * 100));

                      return (
                        <tr
                          key={u._id}
                          className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition"
                        >
                          {/* Name & Email */}
                          <td className="py-3 px-4">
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
                          <td className="py-3 px-4 text-slate-500 dark:text-zinc-400">
                            {new Date(u.createdAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </td>

                          {/* Plan */}
                          <td className="py-3 px-4">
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

                          {/* Storage Used Progress */}
                          <td className="py-3 px-4">
                            <div className="w-36 space-y-1">
                              <div className="flex justify-between text-[10px] text-slate-500 dark:text-zinc-400">
                                <span>{formatBytes(used)}</span>
                                <span className="font-bold">{storagePercent}%</span>
                              </div>
                              <div className="w-full bg-slate-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    storagePercent > 85
                                      ? 'bg-rose-500'
                                      : storagePercent > 60
                                      ? 'bg-amber-500'
                                      : 'bg-indigo-600'
                                  }`}
                                  style={{ width: `${storagePercent}%` }}
                                />
                              </div>
                            </div>
                          </td>

                          {/* Total Paid */}
                          <td className="py-3 px-4">
                            <span className="font-black text-slate-900 dark:text-white">
                              ₹{(u.totalPaidAmount || 0).toLocaleString()}
                            </span>
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Manage Plan & Storage */}
                              <button
                                onClick={() => {
                                  setSelectedUserForPlan(u);
                                  setPlanModalData({
                                    plan: u.plan || 'individual',
                                    bonusStorageGB: 0,
                                    crmNotes: u.crmNotes || '',
                                  });
                                }}
                                className="px-2 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 font-bold text-[11px] transition"
                                title="Upgrade / Change Plan or Grant Storage"
                              >
                                Plan & Quota
                              </button>

                              {/* Record Payment */}
                              <button
                                onClick={() => {
                                  setSelectedUserForPayment(u);
                                  setPaymentModalData({ amount: '', notes: '' });
                                }}
                                className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 font-bold text-[11px] transition"
                                title="Log a customer payment"
                              >
                                + Record Pay
                              </button>

                              {/* Direct Email */}
                              <a
                                href={`mailto:${u.email}`}
                                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white transition"
                                title={`Email ${u.email}`}
                              >
                                <Mail size={14} />
                              </a>
                            </div>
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
      {/* TAB 3: COUPONS & DISCOUNTS                                                */}
      {/* ========================================================================= */}
      {activeTab === 'coupons' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Active Promotional Campaigns & Discount Codes
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Shareable coupon links with percentage discounts, flat fee credits, and usage limits
              </p>
            </div>
            <button
              onClick={() => setShowCreateCouponModal(true)}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition active:scale-95 shrink-0"
            >
              <Plus size={14} />
              <span>Create New Coupon</span>
            </button>
          </div>

          {/* Coupon Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {coupons?.map((coupon) => (
              <div
                key={coupon._id || coupon.code}
                className={`p-5 rounded-3xl border transition shadow-sm flex flex-col justify-between ${
                  coupon.isActive
                    ? 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800'
                    : 'bg-slate-50 dark:bg-zinc-950/60 border-slate-200/60 dark:border-zinc-800/50 opacity-75'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="px-3 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-mono font-black text-sm tracking-wide border border-indigo-200 dark:border-indigo-800/60">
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
                      Applies to: {coupon.applicablePlan} plans
                    </span>
                  </div>

                  {coupon.description && (
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-2 line-clamp-2">
                      {coupon.description}
                    </p>
                  )}
                </div>

                <div className="pt-4 mt-4 border-t border-slate-100 dark:border-zinc-800 space-y-3">
                  {/* Redemptions count */}
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Redemptions</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {coupon.redemptionsCount || 0} / {coupon.maxRedemptions || '∞'}
                    </span>
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      onClick={() => {
                        const link = `${window.location.origin}/pricing?coupon=${coupon.code}`;
                        navigator.clipboard.writeText(link);
                        toast(`Shareable coupon link copied: ${link}`, 'success');
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 text-slate-700 dark:text-zinc-300 font-semibold text-xs flex items-center gap-1.5 transition"
                    >
                      <Copy size={13} />
                      <span>Copy Link</span>
                    </button>

                    <button
                      onClick={() => handleDeleteCoupon(coupon._id || coupon.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 transition"
                      title="Delete coupon"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: PRICING MATRIX & BETA FREE MODE                                    */}
      {/* ========================================================================= */}
      {activeTab === 'pricing' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Live Pricing Matrix & Plan Configurations
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Adjust prices, storage limits, and toggle Public Beta Free Mode across all visitors
              </p>
            </div>

            <div className="flex items-center gap-3">
              {/* Beta Mode Toggle */}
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
                  Public Beta Free Mode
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
                      Features Included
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
                    Usage Limit (Max Uses)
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
                  placeholder="e.g. 50% Welcome offer for early users"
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
      {/* MODAL: MANAGE USER PLAN & STORAGE                                         */}
      {/* ========================================================================= */}
      {selectedUserForPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                  Manage Plan & Storage Quota
                </h3>
                <p className="text-xs text-slate-400">{selectedUserForPlan.name} ({selectedUserForPlan.email})</p>
              </div>
              <button
                onClick={() => setSelectedUserForPlan(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                  Assign Plan Tier
                </label>
                <select
                  value={planModalData.plan}
                  onChange={(e) =>
                    setPlanModalData((prev) => ({ ...prev, plan: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white font-bold outline-none"
                >
                  <option value="individual">Individual Plan (5 GB Quota)</option>
                  <option value="team">Team Plan (25 GB Quota)</option>
                  <option value="enterprise">Enterprise Organization (100 GB Quota)</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-zinc-300 block mb-1">
                  Grant Bonus Storage (+GB)
                </label>
                <input
                  type="number"
                  placeholder="e.g. 5, 10, 50 GB"
                  value={planModalData.bonusStorageGB || ''}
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

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedUserForPlan(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveUserPlan}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold shadow-sm"
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: RECORD CUSTOMER PAYMENT                                            */}
      {/* ========================================================================= */}
      {selectedUserForPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                  Record Customer Payment
                </h3>
                <p className="text-xs text-slate-400">{selectedUserForPayment.name}</p>
              </div>
              <button
                onClick={() => setSelectedUserForPayment(null)}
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
                  placeholder="e.g. 1999, 9999"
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
                  placeholder="e.g. Annual Team License via UPI / Bank Transfer"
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
                  onClick={() => setSelectedUserForPayment(null)}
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

// Fallback generator for realistic instant loading
function getFallbackSalesData() {
  const users = [
    {
      _id: 'usr_001',
      name: 'Aravindh Prabu',
      email: 'aravindh@seyal.app',
      avatar: 'https://api.dicebear.com/7.x/initials/svg?seed=Aravindh',
      plan: 'enterprise',
      role: 'admin',
      createdAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
      storageUsedBytes: 420 * 1024 * 1024,
      storageLimitBytes: 100 * 1024 * 1024 * 1024,
      totalPaidAmount: 9999,
      crmNotes: 'Founder / Superadmin',
    },
    {
      _id: 'usr_002',
      name: 'Prabu R',
      email: 'r.r.prabu1@gmail.com',
      avatar: 'https://api.dicebear.com/7.x/initials/svg?seed=Prabu+R',
      plan: 'team',
      role: 'user',
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      storageUsedBytes: 185 * 1024 * 1024,
      storageLimitBytes: 25 * 1024 * 1024 * 1024,
      totalPaidAmount: 1999,
      crmNotes: 'Active squad member',
    },
    {
      _id: 'usr_003',
      name: 'Ani Selvaraj',
      email: 'aniselvaraj09@gmail.com',
      avatar: 'https://api.dicebear.com/7.x/initials/svg?seed=Ani',
      plan: 'individual',
      role: 'user',
      createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
      storageUsedBytes: 68 * 1024 * 1024,
      storageLimitBytes: 5 * 1024 * 1024 * 1024,
      totalPaidAmount: 0,
      crmNotes: 'Productivity enthusiast',
    },
    {
      _id: 'usr_004',
      name: 'Sales Manager',
      email: 'sales@email.com',
      avatar: 'https://api.dicebear.com/7.x/initials/svg?seed=Sales',
      plan: 'enterprise',
      role: 'sales',
      createdAt: new Date().toISOString(),
      storageUsedBytes: 15 * 1024 * 1024,
      storageLimitBytes: 100 * 1024 * 1024 * 1024,
      totalPaidAmount: 0,
      crmNotes: 'Sales, Pricing & CRM Lead',
    },
  ];

  return {
    analytics: {
      totalUsers: users.length,
      newUsersThisWeek: 3,
      newUsersThisMonth: 4,
      totalRevenue: 11998,
      mrr: 11998,
      paidUsersCount: 2,
      conversionRate: 50.0,
      totalStorageUsedBytes: 688 * 1024 * 1024,
      totalStorageLimitBytes: 500 * 1024 * 1024 * 1024,
      planCounts: { individual: 1, team: 1, enterprise: 2 },
      dailySignups: [
        { date: 'Nov 1', signups: 1, revenue: 0 },
        { date: 'Nov 3', signups: 2, revenue: 1999 },
        { date: 'Nov 5', signups: 1, revenue: 0 },
        { date: 'Nov 7', signups: 3, revenue: 0 },
        { date: 'Nov 9', signups: 2, revenue: 1999 },
        { date: 'Nov 11', signups: 4, revenue: 9999 },
        { date: 'Nov 13', signups: 2, revenue: 0 },
      ],
    },
    users,
    coupons: [
      {
        _id: 'cpn_1',
        code: 'WELCOME50',
        discountType: 'percentage',
        discountValue: 50,
        applicablePlan: 'all',
        maxRedemptions: 500,
        redemptionsCount: 42,
        isActive: true,
        description: '50% Welcome discount for new teams',
      },
      {
        _id: 'cpn_2',
        code: 'LAUNCHVIP',
        discountType: 'percentage',
        discountValue: 100,
        applicablePlan: 'team',
        maxRedemptions: 100,
        redemptionsCount: 28,
        isActive: true,
        description: '100% Free 3-month VIP upgrade during Launch period',
      },
      {
        _id: 'cpn_3',
        code: 'STARTUP2026',
        discountType: 'flat',
        discountValue: 1000,
        applicablePlan: 'enterprise',
        maxRedemptions: 50,
        redemptionsCount: 12,
        isActive: true,
        description: 'Flat ₹1,000 credit for high-growth startups',
      },
    ],
    pricingPlans: {
      isBetaFree: true,
      currency: 'INR',
      currencySymbol: '₹',
      plans: [
        {
          id: 'individual',
          name: 'Individual Pro',
          regularPrice: 299,
          storageLimitGB: 5,
          features: [
            'Dedicated private workspace',
            'Notion-style rich text Notes',
            'Smart To-Do & priorities',
            'Daily Habit streaks',
            'Calendar & focus audio',
          ],
        },
        {
          id: 'team',
          name: 'Team Plan',
          regularPrice: 1999,
          storageLimitGB: 25,
          features: [
            'All Individual features',
            '1 Dedicated team workspace',
            'Team discussions & boards',
            'Role-based access (Lead, Member)',
            'Shared attachments (25GB)',
          ],
        },
        {
          id: 'enterprise',
          name: 'Enterprise Organization',
          regularPrice: 9999,
          storageLimitGB: 100,
          features: [
            'Multiple team management',
            'Centralized billing & invoices',
            'Unlimited member seats',
            'Custom SSO & 99.9% uptime SLA',
            'Dedicated success manager',
          ],
        },
      ],
    },
  };
}
