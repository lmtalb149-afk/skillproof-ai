import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  BarChart3,
  Briefcase,
  CheckCircle2,
  Database,
  Eye,
  Globe,
  KeyRound,
  Layers,
  Loader2,
  LogOut,
  Mail,
  Moon,
  Receipt,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { auth, signOutUser } from '../firebase';
import { getTranslations } from '../i18n';
import {
  adminSignIn,
  bootstrapAdminAccount,
  checkAdminInitialized,
  clearDemoDataAdmin,
  countDemoRecordsAdmin,
  DEFAULT_PLATFORM_SETTINGS,
  deleteMessageAdmin,
  deletePortfolioItem,
  DemoDataSummary,
  fetchAllJobsAdmin,
  fetchAllMessagesAdmin,
  fetchAllPortfoliosAdmin,
  fetchAllUsersAdmin,
  fetchAllWorkRequestsAdmin,
  fetchPlatformSettings,
  fetchReceiptDataUrl,
  generateDemoDataAdmin,
  getAdminAccount,
  markMessageReadAdmin,
  reviewWorkRequestPaymentAdmin,
  savePlatformSettings,
  updateAdminCredentials,
  updateUserStatusAdmin,
} from '../services/firestoreService';
import {
  AdminAccount,
  ContactMessage,
  JobPosting,
  Language,
  PlatformSettings,
  PortfolioItem,
  ThemeMode,
  UserProfile,
  WorkRequest,
  YemeniWalletKey,
} from '../types';
import { AdminCharts } from './AdminCharts';
import { BrandLogo } from './BrandLogo';
import { DemoBadge } from './DemoBadge';
import { RequestLifecycleStepper } from './RequestLifecycleStepper';

type AdminTab = 'overview' | 'payments' | 'messages' | 'users' | 'works' | 'wallets' | 'security';

interface AdminPageProps {
  lang: Language;
  theme?: ThemeMode;
  onToggleLang: () => void;
  onToggleTheme?: () => void;
  onNavigateHome: () => void;
  onNavigatePath?: (path: string) => void;
}

export function AdminPage({
  lang,
  theme = 'light',
  onToggleLang,
  onToggleTheme,
  onNavigateHome,
  onNavigatePath,
}: AdminPageProps) {
  const t = getTranslations(lang);
  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;

  const [checkingInit, setCheckingInit] = useState(true);
  const [adminInitialized, setAdminInitialized] = useState(false);
  const [adminAccount, setAdminAccount] = useState<AdminAccount | null>(null);

  // Setup / Login Form state
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Admin Workspace State
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [portfolios, setPortfolios] = useState<PortfolioItem[]>([]);
  const [workRequests, setWorkRequests] = useState<WorkRequest[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [togglingMessageId, setTogglingMessageId] = useState<string | null>(null);
  const [deletingMessageId, setDeletingMessageId] = useState<string | null>(null);
  const [walletSettings, setWalletSettings] =
    useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);

  // Review modal/state
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [resolvedReceiptSrc, setResolvedReceiptSrc] = useState<string | null>(null);
  const [loadingReceipt, setLoadingReceipt] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);

  // Wallet settings form notice
  const [savingWallets, setSavingWallets] = useState(false);
  const [walletSavedNotice, setWalletSavedNotice] = useState<string | null>(null);

  // Security / Admin credentials update
  const [oldPassword, setOldPassword] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingCreds, setSavingCreds] = useState(false);
  const [credsNotice, setCredsNotice] = useState<string | null>(null);
  const [credsError, setCredsError] = useState<string | null>(null);

  // Manageable Demo Data state
  const [generatingDemo, setGeneratingDemo] = useState(false);
  const [clearingDemo, setClearingDemo] = useState(false);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);
  const [demoSummary, setDemoSummary] = useState<DemoDataSummary | null>(null);
  const [showClearDemoModal, setShowClearDemoModal] = useState(false);

  useEffect(() => {
    let active = true;
    async function initCheck() {
      setCheckingInit(true);
      try {
        const initialized = await checkAdminInitialized();
        if (active) setAdminInitialized(initialized);
      } catch {
        if (active) setAdminInitialized(false);
      } finally {
        if (active) setCheckingInit(false);
      }
    }
    initCheck();

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setAdminAccount(null);
        if (window.location.pathname.toLowerCase() === '/admin') {
          window.history.replaceState({}, '', '/admin/login');
        }
        return;
      }
      try {
        const acc = await getAdminAccount(user.uid);
        if (active && acc) {
          setAdminAccount(acc);
          setNewUsername(acc.username);
          if (window.location.pathname.toLowerCase() === '/admin/login') {
            window.history.replaceState({}, '', '/admin');
          }
        }
      } catch {
        if (active) setAdminAccount(null);
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  const loadAllAdminData = async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const [uList, jList, pList, wList, mList, settings] = await Promise.all([
        fetchAllUsersAdmin(),
        fetchAllJobsAdmin(),
        fetchAllPortfoliosAdmin(),
        fetchAllWorkRequestsAdmin(),
        fetchAllMessagesAdmin().catch(() => [] as ContactMessage[]),
        fetchPlatformSettings(),
      ]);
      setUsers(uList);
      setJobs(jList);
      setPortfolios(pList);
      setWorkRequests(wList);
      setMessages(mList);
      setWalletSettings(settings);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to load admin data.');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (adminAccount) {
      loadAllAdminData();
    }
  }, [adminAccount]);

  useEffect(() => {
    if (!receiptPreviewUrl) {
      setResolvedReceiptSrc(null);
      setReceiptError(null);
      setLoadingReceipt(false);
      return;
    }
    let active = true;
    setLoadingReceipt(true);
    setReceiptError(null);
    setResolvedReceiptSrc(null);
    fetchReceiptDataUrl(receiptPreviewUrl)
      .then((src) => {
        if (active) setResolvedReceiptSrc(src);
      })
      .catch((err) => {
        if (active) {
          setReceiptError(
            err instanceof Error
              ? err.message
              : lang === 'ar'
                ? 'تعذر تحميل صورة السند.'
                : 'Failed to load receipt image.',
          );
        }
      })
      .finally(() => {
        if (active) setLoadingReceipt(false);
      });
    return () => {
      active = false;
    };
  }, [receiptPreviewUrl, lang]);

  const stats = useMemo(() => {
    const seekers = users.filter((u) => u.role === 'job_seeker').length;
    const employers = users.filter((u) => u.role === 'employer').length;
    const pendingPayments = workRequests.filter(
      (r) => r.status === 'awaiting_payment_confirmation',
    ).length;
    const revenue = workRequests
      .filter((r) => r.status === 'completed')
      .reduce((sum, r) => sum + (Number(r.platformFeeAmount) || 0), 0);
    const unreadMessages = messages.filter((m) => !m.isRead).length;
    return {
      seekers,
      employers,
      jobsCount: jobs.length,
      portfoliosCount: portfolios.length,
      requestsCount: workRequests.length,
      pendingPayments,
      unreadMessages,
      revenue,
    };
  }, [users, jobs, portfolios, workRequests, messages]);

  const walletLabel = (key?: YemeniWalletKey) => {
    switch (key) {
      case 'jaib':
        return t.walletJaib;
      case 'floosak':
        return t.walletFloosak;
      case 'onecash':
        return t.walletOneCash;
      case 'kuraimi':
        return t.walletKuraimi;
      default:
        return '—';
    }
  };

  const handleBootstrapAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passwordInput.length < 6) {
      setAuthError(t.errPasswordShort);
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setAuthError(t.errPasswordMismatch);
      return;
    }
    setAuthSubmitting(true);
    try {
      const created = await bootstrapAdminAccount(usernameInput, passwordInput);
      setAdminInitialized(true);
      setAdminAccount(created);
      setNewUsername(created.username);
      if (onNavigatePath) {
        onNavigatePath('/admin');
      } else {
        window.history.replaceState({}, '', '/admin');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('INVALID_USERNAME_FORMAT')) setAuthError(t.errInvalidUsername);
      else if (msg.includes('USERNAME_TAKEN')) setAuthError(t.errUsernameTaken);
      else if (msg.includes('auth/unauthorized-domain')) setAuthError(t.errUnauthorizedDomain);
      else setAuthError(msg);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLoginAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const acc = await adminSignIn(usernameInput, passwordInput);
      setAdminAccount(acc);
      setNewUsername(acc.username);
      if (onNavigatePath) {
        onNavigatePath('/admin');
      } else {
        window.history.replaceState({}, '', '/admin');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/unauthorized-domain')) {
        setAuthError(t.errUnauthorizedDomain);
      } else {
        setAuthError(t.errUserNotFound);
      }
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleReviewPayment = async (req: WorkRequest, approved: boolean) => {
    setReviewingId(req.id);
    try {
      const reason = approved ? '' : rejectionReasons[req.id] || '';
      await reviewWorkRequestPaymentAdmin({
        requestId: req.id,
        approved,
        rejectionReason: reason,
      });
      setWorkRequests((prev) =>
        prev.map((r) =>
          r.id === req.id
            ? {
                ...r,
                status: approved ? 'completed' : 'payment_rejected',
                rejectionReason: reason,
              }
            : r,
        ),
      );
    } finally {
      setReviewingId(null);
    }
  };

  const handleToggleUserStatus = async (user: UserProfile) => {
    setTogglingUserId(user.uid);
    const nextStatus = user.status === 'banned' ? 'active' : 'banned';
    try {
      await updateUserStatusAdmin(user.uid, nextStatus);
      setUsers((prev) =>
        prev.map((u) => (u.uid === user.uid ? { ...u, status: nextStatus } : u)),
      );
    } finally {
      setTogglingUserId(null);
    }
  };

  const handleDeletePortfolio = async (id: string) => {
    await deletePortfolioItem(id);
    setPortfolios((prev) => prev.filter((p) => p.id !== id));
  };

  const handleToggleMessageRead = async (msg: ContactMessage) => {
    setTogglingMessageId(msg.id);
    const nextRead = !msg.isRead;
    try {
      await markMessageReadAdmin(msg.id, nextRead);
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, isRead: nextRead } : m)));
    } finally {
      setTogglingMessageId(null);
    }
  };

  const handleDeleteMessage = async (id: string) => {
    setDeletingMessageId(id);
    try {
      await deleteMessageAdmin(id);
      setMessages((prev) => prev.filter((m) => m.id !== id));
    } finally {
      setDeletingMessageId(null);
    }
  };

  const formatMessageDate = (ts: unknown): string => {
    let ms = 0;
    if (
      ts &&
      typeof ts === 'object' &&
      'toMillis' in ts &&
      typeof (ts as { toMillis: () => number }).toMillis === 'function'
    ) {
      ms = (ts as { toMillis: () => number }).toMillis();
    } else if (
      ts &&
      typeof ts === 'object' &&
      'seconds' in ts &&
      typeof (ts as { seconds: number }).seconds === 'number'
    ) {
      ms = (ts as { seconds: number }).seconds * 1000;
    }
    if (!ms) return '—';
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-YE' : 'en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ms));
  };

  const handleSaveWallets = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWallets(true);
    setWalletSavedNotice(null);
    try {
      const saved = await savePlatformSettings(walletSettings);
      setWalletSettings(saved);
      setWalletSavedNotice(t.walletSettingsSaved);
    } finally {
      setSavingWallets(false);
    }
  };

  const handleUpdateCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAccount) return;
    setCredsError(null);
    setCredsNotice(null);

    if (newPassword && newPassword.length < 6) {
      setCredsError(t.errPasswordShort);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setCredsError(t.errPasswordMismatch);
      return;
    }

    setSavingCreds(true);
    try {
      const updated = await updateAdminCredentials({
        currentAdmin: adminAccount,
        oldPassword,
        newUsername,
        newPassword: newPassword || undefined,
      });
      setAdminAccount(updated);
      setOldPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setCredsNotice(t.adminCredsUpdated);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('INVALID_USERNAME_FORMAT')) setCredsError(t.errInvalidUsername);
      else if (msg.includes('USERNAME_TAKEN')) setCredsError(t.errUsernameTaken);
      else setCredsError(msg);
    } finally {
      setSavingCreds(false);
    }
  };

  const handleGenerateDemo = async () => {
    setGeneratingDemo(true);
    setDemoNotice(null);
    setDataError(null);
    try {
      await generateDemoDataAdmin();
      await loadAllAdminData();
      setDemoNotice(t.demoGeneratedSuccess);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to generate demo data.');
    } finally {
      setGeneratingDemo(false);
    }
  };

  const handleOpenClearDemoModal = async () => {
    setDataError(null);
    setDemoNotice(null);
    try {
      const summary = await countDemoRecordsAdmin();
      setDemoSummary(summary);
      setShowClearDemoModal(true);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to inspect demo data.');
    }
  };

  const handleConfirmClearDemo = async () => {
    setClearingDemo(true);
    setDataError(null);
    try {
      await clearDemoDataAdmin();
      setShowClearDemoModal(false);
      await loadAllAdminData();
      setDemoNotice(t.demoClearedSuccess);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to clear demo data.');
    } finally {
      setClearingDemo(false);
    }
  };

  const handleAdminSignOut = async () => {
    await signOutUser();
    setAdminAccount(null);
    onNavigateHome();
  };

  if (checkingInit) {
    return (
      <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#F8FAFC] dark:bg-[#0B1120] flex flex-col items-center justify-center gap-4 p-6">
        <BrandLogo size="lg" showSubtitle subtitleText={t.brandSubtitle} />
        <Loader2 className="w-5 h-5 animate-spin text-[#14B8A6]" />
      </div>
    );
  }

  // First-time Setup OR Admin Login Gate
  if (!adminAccount) {
    return (
      <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#F8FAFC] dark:bg-[#0B1120] flex flex-col">
        <header className="w-full max-w-full bg-white dark:bg-[#1E293B] border-b border-slate-200/80 dark:border-slate-800 sticky top-0 z-40">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer"
            >
              <BackArrow className="w-4 h-4 text-[#14B8A6] shrink-0" />
              <span>{t.backBtn}</span>
            </button>
            <div className="flex items-center gap-2">
              {onToggleTheme && (
                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label={theme === 'dark' ? t.lightModeLabel : t.darkModeLabel}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {theme === 'dark' ? (
                    <Sun className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Moon className="w-4 h-4 text-[#0F172A]" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={onToggleLang}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-[#0F172A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Globe className="w-4 h-4 text-[#14B8A6]" />
                <span>{t.langSwitch}</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-8 pb-24 sm:pb-24">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-6">
            <div className="flex flex-col items-center text-center pb-5 border-b border-slate-100 dark:border-slate-800">
              <BrandLogo size="lg" showSubtitle subtitleText={t.adminPortalTitle} />
            </div>

            <div>
              <h1 className="text-xl font-extrabold text-[#0F172A] dark:text-white">
                {adminInitialized ? t.adminLoginTitle : t.adminSetupTitle}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                {adminInitialized ? t.adminLoginSubtitle : t.adminSetupSubtitle}
              </p>
            </div>

            <form
              onSubmit={adminInitialized ? handleLoginAdmin : handleBootstrapAdmin}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                  {t.usernameLabel}
                </label>
                <input
                  type="text"
                  required
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  dir="ltr"
                  placeholder={t.usernamePlaceholder}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                  {t.passwordLabel}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  dir="ltr"
                  placeholder={t.passwordPlaceholder}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
                />
              </div>

              {!adminInitialized && (
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                    {t.confirmPasswordLabel}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPasswordInput}
                    onChange={(e) => setConfirmPasswordInput(e.target.value)}
                    dir="ltr"
                    placeholder={t.confirmPasswordPlaceholder}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
                  />
                </div>
              )}

              {authError && (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-60 cursor-pointer"
              >
                {authSubmitting && <Loader2 className="w-4 h-4 animate-spin text-[#38BDF8]" />}
                <span>{adminInitialized ? t.adminLoginBtn : t.adminCreateBtn}</span>
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  const navTabs: Array<{
    id: AdminTab;
    label: string;
    desc: string;
    icon: typeof BarChart3;
    badge?: number;
  }> = [
    {
      id: 'overview',
      label: lang === 'ar' ? 'نظرة عامة والإحصائيات' : 'Overview & Stats',
      desc: lang === 'ar' ? 'الأرقام والرسوم البيانية' : 'KPIs and platform charts',
      icon: BarChart3,
    },
    {
      id: 'payments',
      label: lang === 'ar' ? 'مراجعة سندات الدفع' : 'Payment Receipts',
      desc: lang === 'ar' ? 'تأكيد أو رفض الحوالات' : 'Verify or reject transfers',
      icon: Receipt,
      badge: stats.pendingPayments || undefined,
    },
    {
      id: 'users',
      label: lang === 'ar' ? 'إدارة المستخدمين' : 'Users Management',
      desc: lang === 'ar' ? 'الباحثين وأصحاب العمل' : 'Seekers and employers',
      icon: Users,
    },
    {
      id: 'works',
      label: lang === 'ar' ? 'الأعمال والطلبات' : 'Works & Requests',
      desc: lang === 'ar' ? 'متابعة المشاريع والوظائف' : 'Track projects and jobs',
      icon: Layers,
    },
    {
      id: 'messages',
      label: lang === 'ar' ? 'رسائل الزوار' : 'Visitor Messages',
      desc: lang === 'ar' ? 'الاستفسارات والدعم الفني' : 'Inquiries and support',
      icon: Mail,
      badge: stats.unreadMessages || undefined,
    },
    {
      id: 'wallets',
      label: lang === 'ar' ? 'إعدادات الدفع والمحافظ' : 'Payment & Wallets',
      desc: lang === 'ar' ? 'أرقام المحافظ والعمولة' : 'Wallet numbers and fee %',
      icon: Wallet,
    },
    {
      id: 'security',
      label: lang === 'ar' ? 'إعدادات حساب الأدمن' : 'Admin Account',
      desc: lang === 'ar' ? 'اسم المستخدم وكلمة المرور' : 'Username and password',
      icon: KeyRound,
    },
  ];

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 flex flex-col">
      {/* Top Navbar: Two-Row Header on Mobile (<lg), Single Clean Row on Desktop (lg+) */}
      <header className="w-full max-w-full bg-[#0F172A] text-white sticky top-0 z-40 shadow-sm">
        {/* Mobile Row 1: Brand centered + Language & Theme */}
        <div className="lg:hidden px-3 py-2.5 flex items-center justify-between gap-2">
          {onToggleTheme ? (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? t.lightModeLabel : t.darkModeLabel}
              className="p-2 rounded-xl border border-slate-700 text-slate-200 hover:bg-slate-800 shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-200" />
              )}
            </button>
          ) : (
            <div className="w-9 shrink-0" />
          )}

          <div className="flex-1 flex justify-center min-w-0 px-1">
            <BrandLogo darkBackground size="sm" compactMobile={false} />
          </div>

          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-700 text-xs font-semibold text-slate-100 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
            <span>{t.langSwitch}</span>
          </button>
        </div>

        {/* Mobile Row 2: Dedicated Toolbar with Back & Clear Red Sign Out */}
        <div className="lg:hidden px-3 py-2.5 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#14B8A6] hover:bg-teal-500 text-xs font-bold text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BackArrow className="w-4 h-4 shrink-0" />
            <span>{t.backBtn}</span>
          </button>

          <button
            type="button"
            onClick={handleAdminSignOut}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{t.signOut}</span>
          </button>
        </div>

        {/* Desktop Single Clean Bar */}
        <div className="hidden lg:flex max-w-7xl mx-auto px-6 py-3 items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#14B8A6] hover:bg-teal-500 text-sm font-bold text-white shrink-0 cursor-pointer"
            >
              <BackArrow className="w-4 h-4 shrink-0" />
              <span>{t.backBtn}</span>
            </button>
            <BrandLogo darkBackground size="sm" compactMobile={false} />
            <span className="text-xs font-semibold text-[#38BDF8] shrink-0">
              {t.adminPortalTitle}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? t.lightModeLabel : t.darkModeLabel}
                className="p-2 rounded-xl border border-slate-700 text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-200" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-700 text-sm font-semibold text-slate-100 hover:bg-slate-800 cursor-pointer"
            >
              <Globe className="w-4 h-4 text-[#14B8A6]" />
              <span>{t.langSwitch}</span>
            </button>
            <button
              type="button"
              onClick={handleAdminSignOut}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-sm font-bold text-white cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{t.signOut}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 sm:py-6 pb-24 space-y-6">
        {/* Card-Grid Navigation: 2 columns on mobile, 3 on tablet, 4 on desktop */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative text-start p-3.5 sm:p-4 rounded-2xl border transition-all flex flex-col gap-2.5 cursor-pointer ${
                  active
                    ? 'bg-[#14B8A6] border-[#14B8A6] text-white shadow-md shadow-teal-500/20'
                    : 'bg-white dark:bg-[#1E293B] border-slate-200/90 dark:border-slate-700/80 text-[#0F172A] dark:text-white hover:border-[#14B8A6]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-teal-50 dark:bg-teal-950/50 text-[#14B8A6]'
                    }`}
                  >
                    <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  {tab.badge && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold font-mono-num shrink-0 ${
                        active ? 'bg-white text-[#0F172A]' : 'bg-rose-600 text-white'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </div>
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs sm:text-sm font-bold leading-snug">{tab.label}</p>
                  <p
                    className={`text-[11px] sm:text-xs leading-snug ${
                      active ? 'text-teal-50' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {tab.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {dataError && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
            {dataError}
          </div>
        )}

        {loadingData ? (
          <div className="py-16 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#14B8A6]" />
          </div>
        ) : (
          <>
            {/* OVERVIEW STATS & MANAGEABLE DEMO DATA */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {t.statSeekers}
                      </p>
                      <p className="text-3xl font-extrabold text-[#0F172A] dark:text-white mt-1 font-mono-num">
                        {stats.seekers}
                      </p>
                    </div>
                    <UserCheck className="w-8 h-8 text-[#14B8A6]" />
                  </div>

                  <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {t.statEmployers}
                      </p>
                      <p className="text-3xl font-extrabold text-[#0F172A] dark:text-white mt-1 font-mono-num">
                        {stats.employers}
                      </p>
                    </div>
                    <Briefcase className="w-8 h-8 text-[#38BDF8]" />
                  </div>

                  <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {t.statJobsCount}
                      </p>
                      <p className="text-3xl font-extrabold text-[#0F172A] dark:text-white mt-1 font-mono-num">
                        {stats.jobsCount}
                      </p>
                    </div>
                    <ShieldCheck className="w-8 h-8 text-[#0F172A] dark:text-slate-200" />
                  </div>

                  <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {t.statWorksCount}
                      </p>
                      <p className="text-3xl font-extrabold text-[#0F172A] dark:text-white mt-1 font-mono-num">
                        {stats.portfoliosCount}
                      </p>
                    </div>
                    <Layers className="w-8 h-8 text-[#14B8A6]" />
                  </div>

                  <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {t.statRequestsCount}
                      </p>
                      <p className="text-3xl font-extrabold text-[#0F172A] dark:text-white mt-1 font-mono-num">
                        {stats.requestsCount}
                      </p>
                    </div>
                    <Receipt className="w-8 h-8 text-[#38BDF8]" />
                  </div>

                  <div className="rounded-2xl bg-[#0F172A] dark:bg-slate-900 border border-slate-800 text-white shadow-sm p-6 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-slate-300">{t.statPlatformRevenue}</p>
                      <p className="text-2xl sm:text-3xl font-extrabold text-[#10B981] mt-1 font-mono-num">
                        {stats.revenue.toLocaleString()} {t.yerCurrency}
                      </p>
                    </div>
                    <Wallet className="w-8 h-8 text-[#14B8A6]" />
                  </div>
                </div>

                {/* Analytics Charts (Recharts) */}
                <AdminCharts
                  lang={lang}
                  theme={theme}
                  users={users}
                  jobs={jobs}
                  portfolios={portfolios}
                  workRequests={workRequests}
                />

                {/* Manageable Demo Data Control Panel */}
                <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Database className="w-5 h-5 text-[#14B8A6]" />
                        <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">
                          {t.demoSectionTitle}
                        </h2>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                        {t.demoSectionDesc}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <button
                        type="button"
                        disabled={generatingDemo || clearingDemo}
                        onClick={handleGenerateDemo}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-xs sm:text-sm font-bold disabled:opacity-60 cursor-pointer"
                      >
                        {generatingDemo ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Sparkles className="w-4 h-4" />
                        )}
                        <span>{generatingDemo ? t.generatingDemo : t.generateDemoBtn}</span>
                      </button>

                      <button
                        type="button"
                        disabled={generatingDemo || clearingDemo}
                        onClick={handleOpenClearDemoModal}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold disabled:opacity-60 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>{t.clearDemoBtn}</span>
                      </button>
                    </div>
                  </div>

                  {demoNotice && (
                    <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[#10B981] text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{demoNotice}</span>
                      </span>
                      {onNavigatePath && (
                        <button
                          type="button"
                          onClick={() => onNavigatePath('/showcase')}
                          className="px-3 py-1 rounded-lg bg-[#0F172A] text-white text-xs font-bold cursor-pointer"
                        >
                          {t.navShowcase}
                        </button>
                      )}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* PAYMENT RECEIPT REVIEWS */}
            {activeTab === 'payments' && (
              <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 space-y-5">
                <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">
                  {t.adminTabPayments}
                </h2>

                {workRequests.filter((r) => Boolean(r.receiptUrl)).length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                    {t.noPendingPayments}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {workRequests
                      .filter((r) => Boolean(r.receiptUrl))
                      .map((req) => (
                        <div key={req.id} className="py-5 space-y-4">
                          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                <span className="font-bold text-[#0F172A] dark:text-white text-sm">
                                  {req.seekerName}
                                </span>
                                <span>←</span>
                                <span className="font-bold text-[#14B8A6] text-sm">
                                  {req.companyName}
                                </span>
                                <DemoBadge isDemo={req.isDemo} />
                                <span aria-hidden="true">·</span>
                                <span>{req.portfolioTitle}</span>
                              </div>

                              <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
                                <span className="font-bold text-[#0F172A] dark:text-white font-mono-num">
                                  {t.offeredAmountLabel}:{' '}
                                  {Number(req.offeredPrice || 0).toLocaleString()} {t.yerCurrency}
                                </span>
                                <span className="font-bold text-[#10B981] font-mono-num">
                                  {t.requiredFeeLabel} ({req.platformFeePercent}%):{' '}
                                  {Number(req.platformFeeAmount || 0).toLocaleString()}{' '}
                                  {t.yerCurrency}
                                </span>
                                <span className="font-semibold text-slate-700 dark:text-slate-300">
                                  {walletLabel(req.selectedWallet)}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {req.receiptUrl && (
                                <button
                                  type="button"
                                  onClick={() => setReceiptPreviewUrl(req.receiptUrl || null)}
                                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#0F172A] dark:text-slate-200 cursor-pointer"
                                >
                                  <Eye className="w-4 h-4 text-[#38BDF8]" />
                                  <span>{t.viewReceiptBtn}</span>
                                </button>
                              )}
                              <span
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                                  req.status === 'completed'
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-[#10B981] border-emerald-200 dark:border-emerald-800'
                                    : req.status === 'awaiting_payment_confirmation'
                                      ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                      : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                                }`}
                              >
                                {req.status === 'completed'
                                  ? t.reqStatusCompleted
                                  : req.status === 'awaiting_payment_confirmation'
                                    ? t.reqStatusAwaitingPayment
                                    : t.reqStatusPaymentRejected}
                              </span>
                            </div>
                          </div>

                          <RequestLifecycleStepper lang={lang} status={req.status} />

                          {req.status === 'awaiting_payment_confirmation' && (
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                              <input
                                type="text"
                                value={rejectionReasons[req.id] || ''}
                                onChange={(e) =>
                                  setRejectionReasons((prev) => ({
                                    ...prev,
                                    [req.id]: e.target.value,
                                  }))
                                }
                                placeholder={t.rejectionReasonPlaceholder}
                                maxLength={300}
                                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-xs text-[#0F172A] dark:text-white"
                              />
                              <button
                                type="button"
                                disabled={reviewingId === req.id}
                                onClick={() => handleReviewPayment(req, true)}
                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>{t.approvePaymentBtn}</span>
                              </button>
                              <button
                                type="button"
                                disabled={reviewingId === req.id}
                                onClick={() => handleReviewPayment(req, false)}
                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                              >
                                <XCircle className="w-4 h-4" />
                                <span>{t.rejectPaymentBtn}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                )}
              </section>
            )}

            {/* VISITOR MESSAGES */}
            {activeTab === 'messages' && (
              <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 space-y-5">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2.5">
                    <Mail className="w-5 h-5 text-[#14B8A6]" />
                    <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">
                      {t.adminTabMessages} ({messages.length})
                    </h2>
                  </div>
                  {stats.unreadMessages > 0 && (
                    <span className="px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-bold font-mono-num">
                      {stats.unreadMessages} {t.messageUnreadBadge}
                    </span>
                  )}
                </div>

                {messages.length === 0 ? (
                  <div className="py-12 px-5 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/50 text-center space-y-2.5">
                    <Mail className="w-9 h-9 text-slate-400 mx-auto" />
                    <p className="text-sm text-slate-500 dark:text-slate-400">{t.noMessagesYet}</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {messages.map((msg) => (
                      <article key={msg.id} className="py-5 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-white">
                                {msg.name}
                              </h3>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                  msg.isRead
                                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                    : 'bg-teal-50 dark:bg-teal-950/50 text-[#14B8A6] border border-teal-200 dark:border-teal-800'
                                }`}
                              >
                                {msg.isRead ? t.messageReadBadge : t.messageUnreadBadge}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                              <span dir="ltr" className="font-mono-num font-semibold text-[#38BDF8]">
                                {msg.contact}
                              </span>
                              <span>·</span>
                              <span>
                                {t.messageDateLabel}: {formatMessageDate(msg.createdAt)}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={togglingMessageId === msg.id}
                              onClick={() => handleToggleMessageRead(msg)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#0F172A] dark:text-slate-200 cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#14B8A6]" />
                              <span>{msg.isRead ? t.markAsUnreadBtn : t.markAsReadBtn}</span>
                            </button>
                            <button
                              type="button"
                              disabled={deletingMessageId === msg.id}
                              onClick={() => handleDeleteMessage(msg.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{t.deleteMessageBtn}</span>
                            </button>
                          </div>
                        </div>

                        <p className="text-sm text-slate-700 dark:text-slate-200 bg-[#F8FAFC] dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 rounded-xl p-4 leading-relaxed whitespace-pre-wrap">
                          {msg.message}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* USERS MANAGEMENT */}
            {activeTab === 'users' && (
              <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 space-y-4">
                <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">
                  {t.adminTabUsers}
                </h2>
                {users.length === 0 ? (
                  <div className="py-10 px-5 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/50 text-center space-y-3">
                    <Users className="w-9 h-9 text-slate-400 mx-auto" />
                    <p className="text-sm text-slate-500 dark:text-slate-400">{t.noUsersYet}</p>
                    <button
                      type="button"
                      disabled={generatingDemo}
                      onClick={handleGenerateDemo}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#14B8A6] text-white text-xs font-bold cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t.generateDemoBtn}</span>
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {users.map((u) => {
                      const isBanned = u.status === 'banned';
                      return (
                        <div
                          key={u.uid}
                          className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-[#0F172A] dark:text-white text-sm">
                                {u.name}
                              </span>
                              <DemoBadge isDemo={u.isDemo} />
                              <span
                                className="text-xs text-slate-500 dark:text-slate-400 font-mono-num"
                                dir="ltr"
                              >
                                @{u.username}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold">
                                {u.role === 'job_seeker' ? t.roleBadgeSeeker : t.roleBadgeEmployer}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-xs font-bold ${
                                  isBanned
                                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400'
                                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-[#10B981]'
                                }`}
                              >
                                {isBanned ? t.userStatusBanned : t.userStatusActive}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                              <span dir="ltr">{u.email}</span>
                              {u.phone && (
                                <span dir="ltr" className="font-mono-num">
                                  {u.phone}
                                </span>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={togglingUserId === u.uid}
                            onClick={() => handleToggleUserStatus(u)}
                            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer ${
                              isBanned
                                ? 'bg-[#10B981] hover:bg-emerald-600 text-white'
                                : 'border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                            }`}
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>{isBanned ? t.activateUserBtn : t.banUserBtn}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* PORTFOLIOS & REQUESTS */}
            {activeTab === 'works' && (
              <div className="space-y-6">
                <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 space-y-4">
                  <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">
                    {t.statWorksCount} ({portfolios.length})
                  </h2>
                  {portfolios.length === 0 ? (
                    <div className="py-10 px-5 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/50 text-center space-y-3">
                      <Layers className="w-9 h-9 text-slate-400 mx-auto" />
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        {t.noWorksAdminYet}
                      </p>
                      <button
                        type="button"
                        disabled={generatingDemo}
                        onClick={handleGenerateDemo}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#14B8A6] text-white text-xs font-bold cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{t.generateDemoBtn}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {portfolios.map((pf) => (
                        <div
                          key={pf.id}
                          className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-bold text-[#0F172A] dark:text-white text-sm">
                                {pf.title}
                              </p>
                              <DemoBadge isDemo={pf.isDemo} />
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {pf.ownerName}{' '}
                              {(() => {
                                const ownerPhone =
                                  users.find((u) => u.uid === pf.ownerId)?.phone || pf.ownerPhone;
                                return ownerPhone ? `· ${ownerPhone}` : '';
                              })()}{' '}
                              · {pf.category}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeletePortfolio(pf.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{t.deleteWorkBtn}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 space-y-4">
                  <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">
                    {t.statRequestsCount} ({workRequests.length})
                  </h2>
                  {workRequests.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
                      {t.noRequestsAdminYet}
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {workRequests.map((req) => (
                        <div key={req.id} className="py-4 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="space-y-0.5 text-xs">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-bold text-[#0F172A] dark:text-white text-sm">
                                  {req.companyName} → {req.seekerName}
                                </p>
                                <DemoBadge isDemo={req.isDemo} />
                              </div>
                              <p className="text-slate-500 dark:text-slate-400">
                                {req.portfolioTitle} ·{' '}
                                <strong className="font-mono-num">
                                  {Number(req.offeredPrice || 0).toLocaleString()} {t.yerCurrency}
                                </strong>
                              </p>
                            </div>
                          </div>
                          <RequestLifecycleStepper lang={lang} status={req.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </section>
                <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 space-y-4">
                  <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">
                    {t.statJobsCount} ({jobs.length})
                  </h2>
                  {jobs.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
                      {t.noJobsTitle}
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {jobs.map((job) => (
                        <div key={job.id} className="py-4 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-[#0F172A] dark:text-white text-sm">
                              {job.title}
                            </p>
                            <DemoBadge isDemo={job.isDemo} />
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {job.companyName} · {job.location}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* WALLET & FEE SETTINGS */}
            {activeTab === 'wallets' && (
              <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 sm:p-8 max-w-2xl">
                <h2 className="text-xl font-bold text-[#0F172A] dark:text-white mb-5">
                  {t.adminTabWalletSettings}
                </h2>
                <form onSubmit={handleSaveWallets} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                      {t.platformFeeLabel} (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.5}
                      required
                      value={walletSettings.platformFeePercent}
                      onChange={(e) =>
                        setWalletSettings((prev) => ({
                          ...prev,
                          platformFeePercent: Number(e.target.value),
                        }))
                      }
                      dir="ltr"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white font-mono-num"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                        {t.walletJaib}
                      </label>
                      <input
                        type="text"
                        value={walletSettings.jaibNumber}
                        onChange={(e) =>
                          setWalletSettings((prev) => ({ ...prev, jaibNumber: e.target.value }))
                        }
                        dir="ltr"
                        maxLength={80}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white font-mono-num"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                        {t.walletFloosak}
                      </label>
                      <input
                        type="text"
                        value={walletSettings.floosakNumber}
                        onChange={(e) =>
                          setWalletSettings((prev) => ({ ...prev, floosakNumber: e.target.value }))
                        }
                        dir="ltr"
                        maxLength={80}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white font-mono-num"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                        {t.walletOneCash}
                      </label>
                      <input
                        type="text"
                        value={walletSettings.oneCashNumber}
                        onChange={(e) =>
                          setWalletSettings((prev) => ({ ...prev, oneCashNumber: e.target.value }))
                        }
                        dir="ltr"
                        maxLength={80}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white font-mono-num"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                        {t.walletKuraimi}
                      </label>
                      <input
                        type="text"
                        value={walletSettings.kuraimiNumber}
                        onChange={(e) =>
                          setWalletSettings((prev) => ({ ...prev, kuraimiNumber: e.target.value }))
                        }
                        dir="ltr"
                        maxLength={80}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white font-mono-num"
                      />
                    </div>
                  </div>

                  {walletSavedNotice && (
                    <p className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[#10B981] text-xs font-semibold">
                      {walletSavedNotice}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={savingWallets}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-sm font-bold disabled:opacity-60 cursor-pointer"
                  >
                    {savingWallets && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{t.saveWalletSettingsBtn}</span>
                  </button>
                </form>
              </section>
            )}

            {/* ADMIN ACCOUNT SETTINGS */}
            {activeTab === 'security' && (
              <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 sm:p-8 max-w-xl">
                <h2 className="text-xl font-bold text-[#0F172A] dark:text-white mb-5">
                  {t.adminTabSecurity}
                </h2>
                <form onSubmit={handleUpdateCredentials} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                      {t.oldPasswordLabel}
                    </label>
                    <input
                      type="password"
                      required
                      value={oldPassword}
                      onChange={(e) => setOldPassword(e.target.value)}
                      dir="ltr"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                      {t.newUsernameLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      dir="ltr"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                      {t.newPasswordLabel}
                    </label>
                    <input
                      type="password"
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      dir="ltr"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                      {t.confirmNewPasswordLabel}
                    </label>
                    <input
                      type="password"
                      minLength={6}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      dir="ltr"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white"
                    />
                  </div>

                  {credsError && (
                    <p className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
                      {credsError}
                    </p>
                  )}

                  {credsNotice && (
                    <p className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[#10B981] text-xs font-semibold">
                      {credsNotice}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={savingCreds}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-60 cursor-pointer"
                  >
                    {savingCreds && <Loader2 className="w-4 h-4 animate-spin text-[#38BDF8]" />}
                    <span>{t.updateAdminCredsBtn}</span>
                  </button>
                </form>
              </section>
            )}
          </>
        )}
      </div>

      {/* Clear Demo Data Confirmation Modal */}
      {showClearDemoModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => !clearingDemo && setShowClearDemoModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1E293B] border border-rose-200 dark:border-rose-900 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-5 py-3.5 bg-[#0F172A] text-white flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={clearingDemo}
                onClick={() => setShowClearDemoModal(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#14B8A6] hover:bg-teal-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <BackArrow className="w-4 h-4 shrink-0" />
                <span>{t.backBtn}</span>
              </button>
              <button
                type="button"
                disabled={clearingDemo}
                onClick={() => setShowClearDemoModal(false)}
                aria-label={t.closeModal}
                className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-[#0F172A] dark:text-white">
                  {t.clearDemoModalTitle}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {t.clearDemoModalDesc}
                </p>
              </div>
            </div>

            {demoSummary && demoSummary.total === 0 ? (
              <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 text-center text-sm text-slate-500 dark:text-slate-400">
                {t.noDemoDataFound}
              </div>
            ) : (
              demoSummary && (
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                    <span className="text-slate-500 dark:text-slate-400">{t.adminTabUsers}: </span>
                    <strong className="font-mono-num text-[#0F172A] dark:text-white">
                      {demoSummary.users}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                    <span className="text-slate-500 dark:text-slate-400">{t.statJobsCount}: </span>
                    <strong className="font-mono-num text-[#0F172A] dark:text-white">
                      {demoSummary.jobs}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                    <span className="text-slate-500 dark:text-slate-400">
                      {t.statWorksCount}:{' '}
                    </span>
                    <strong className="font-mono-num text-[#0F172A] dark:text-white">
                      {demoSummary.portfolios}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                    <span className="text-slate-500 dark:text-slate-400">
                      {t.statRequestsCount}:{' '}
                    </span>
                    <strong className="font-mono-num text-[#0F172A] dark:text-white">
                      {demoSummary.requests}
                    </strong>
                  </div>
                  <div className="col-span-2 p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                    <span className="text-slate-500 dark:text-slate-400">
                      {t.statVerifiedSkills}:{' '}
                    </span>
                    <strong className="font-mono-num text-[#0F172A] dark:text-white">
                      {demoSummary.assessments}
                    </strong>
                  </div>
                  <div className="col-span-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 flex items-center justify-between">
                    <span className="font-bold text-rose-700 dark:text-rose-300">
                      {t.demoTotalRecordsLabel}
                    </span>
                    <strong className="text-base font-extrabold font-mono-num text-rose-700 dark:text-rose-300">
                      {demoSummary.total}
                    </strong>
                  </div>
                </div>
              )
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={clearingDemo}
                onClick={() => setShowClearDemoModal(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                {t.cancelEditBtn}
              </button>
              {demoSummary && demoSummary.total > 0 && (
                <button
                  type="button"
                  disabled={clearingDemo}
                  onClick={handleConfirmClearDemo}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {clearingDemo ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                  <span>{clearingDemo ? t.clearingDemo : t.confirmClearDemoBtn}</span>
                </button>
              )}
            </div>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Image Lightbox */}
      {receiptPreviewUrl && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setReceiptPreviewUrl(null)}
        >
          <div
            className="relative max-w-2xl w-full bg-white dark:bg-[#1E293B] rounded-2xl overflow-hidden shadow-xl border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-[#0F172A] text-white flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setReceiptPreviewUrl(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#14B8A6] hover:bg-teal-500 text-white text-xs font-bold cursor-pointer"
              >
                <BackArrow className="w-4 h-4 shrink-0" />
                <span>{t.backBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setReceiptPreviewUrl(null)}
                aria-label={t.closeModal}
                className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 flex items-center justify-center min-h-[200px]">
              {loadingReceipt ? (
                <div className="py-12 flex flex-col items-center gap-3 text-slate-500 dark:text-slate-300">
                  <Loader2 className="w-7 h-7 animate-spin text-[#14B8A6]" />
                  <span className="text-xs font-medium">
                    {lang === 'ar' ? 'جاري تحميل صورة السند...' : 'Loading receipt image...'}
                  </span>
                </div>
              ) : receiptError ? (
                <p className="text-sm text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl p-4 text-center">
                  {receiptError}
                </p>
              ) : resolvedReceiptSrc ? (
                <img
                  src={resolvedReceiptSrc}
                  alt="Payment receipt"
                  className="w-full max-h-[75vh] object-contain rounded-xl"
                />
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
