import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Briefcase,
  FileCheck2,
  Globe,
  Layers,
  Loader2,
  LogOut,
  Moon,
  PlusCircle,
  Search,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { AdminPage } from './components/AdminPage';
import { AuthPage } from './components/AuthPage';
import { BackToTopButton } from './components/BackToTopButton';
import { BrandLogo } from './components/BrandLogo';
import { EmployerTab, EmployerWorkspace } from './components/EmployerWorkspace';
import { FaqPage } from './components/FaqPage';
import { FloatingWhatsAppButton } from './components/FloatingWhatsAppButton';
import { JobSeekerWorkspace, SeekerTab } from './components/JobSeekerWorkspace';
import { LandingPage } from './components/LandingPage';
import { PortfolioShowcaseSection } from './components/PortfolioShowcaseSection';
import { PublicCertificatePage } from './components/PublicCertificatePage';
import { RoleSelectionModal } from './components/RoleSelectionModal';
import { auth, signInWithGoogle, signOutUser } from './firebase';
import { getTranslations } from './i18n';
import {
  createUserProfileAndRole,
  fetchEmployerApplications,
  fetchEmployerWorkRequests,
  fetchSeekerWorkRequests,
  getAdminAccount,
  getUserProfile,
} from './services/firestoreService';
import { Language, ThemeMode, UserProfile, UserRole } from './types';

type RouteView = 'home' | 'landing' | 'auth' | 'showcase' | 'faq' | 'admin' | 'admin_login' | 'public_cert';

function extractCertUsername(pathname: string): string | null {
  const match = pathname.match(/^\/u\/([^/]+)\/?$/i);
  if (!match?.[1]) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

function getRouteFromPath(pathname: string): RouteView {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (extractCertUsername(pathname)) {
    return 'public_cert';
  }
  if (clean === '/landing') {
    return 'landing';
  }
  if (clean === '/admin/login') {
    return 'admin_login';
  }
  if (clean === '/admin' || clean.startsWith('/admin/')) {
    return 'admin';
  }
  if (clean === '/auth' || clean === '/login') {
    return 'auth';
  }
  if (clean === '/showcase' || clean === '/portfolio') {
    return 'showcase';
  }
  if (clean === '/faq' || clean === '/help') {
    return 'faq';
  }
  return 'home';
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('skillproof_lang');
    return saved === 'en' ? 'en' : 'ar';
  });

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('skillproof_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [route, setRoute] = useState<RouteView>(() =>
    getRouteFromPath(window.location.pathname),
  );
  const [certUsername, setCertUsername] = useState<string | null>(() =>
    extractCertUsername(window.location.pathname),
  );
  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [preselectedRole, setPreselectedRole] = useState<UserRole>('job_seeker');

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [seekerTab, setSeekerTab] = useState<SeekerTab>('skills');
  const [employerTab, setEmployerTab] = useState<EmployerTab>('jobs');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [seekerAlertCount, setSeekerAlertCount] = useState(0);
  const [employerAlertCount, setEmployerAlertCount] = useState(0);

  const pendingSignupRef = useRef<{
    role: UserRole;
    headline: string;
    companyName: string;
  } | null>(null);
  const navStackRef = useRef<string[]>([window.location.pathname || '/']);
  const seekerTabHistoryRef = useRef<SeekerTab[]>(['skills']);
  const employerTabHistoryRef = useRef<EmployerTab[]>(['jobs']);

  const t = getTranslations(lang);
  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;

  const navigateTo = (path: string) => {
    const stack = navStackRef.current;
    if (stack[stack.length - 1] !== path) {
      stack.push(path);
    }
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setCertUsername(extractCertUsername(path));
    setRoute(getRouteFromPath(path));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateBack = (fallbackPath = '/') => {
    const stack = navStackRef.current;
    if (stack.length > 1) {
      stack.pop();
      const prevPath = stack[stack.length - 1] || fallbackPath;
      if (window.history.length > 1) {
        window.history.back();
      } else if (window.location.pathname !== prevPath) {
        window.history.pushState({}, '', prevPath);
      }
      setCertUsername(extractCertUsername(prevPath));
      setRoute(getRouteFromPath(prevPath));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    navigateTo(fallbackPath);
  };

  const handleSeekerTabChange = (nextTab: SeekerTab) => {
    setSeekerTab(nextTab);
    const hist = seekerTabHistoryRef.current;
    if (hist[hist.length - 1] !== nextTab) {
      hist.push(nextTab);
    }
  };

  const handleEmployerTabChange = (nextTab: EmployerTab) => {
    setEmployerTab(nextTab);
    const hist = employerTabHistoryRef.current;
    if (hist[hist.length - 1] !== nextTab) {
      hist.push(nextTab);
    }
  };

  useEffect(() => {
    const onPopState = () => {
      const currentPath = window.location.pathname || '/';
      const stack = navStackRef.current;
      if (stack.length > 1 && stack[stack.length - 2] === currentPath) {
        stack.pop();
      } else if (stack[stack.length - 1] !== currentPath) {
        stack.push(currentPath);
      }
      setCertUsername(extractCertUsername(currentPath));
      setRoute(getRouteFromPath(currentPath));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('skillproof_lang', lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('skillproof_theme', theme);
  }, [theme]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setIsAdminUser(false);
        setUserProfile(null);
        setProfileLoading(false);
        return;
      }

      const currentRoute = getRouteFromPath(window.location.pathname);
      if (currentRoute === 'admin' || currentRoute === 'admin_login') {
        setProfileLoading(false);
        return;
      }

      setProfileLoading(true);
      try {
        // Check Admin & User profile in parallel to halve login/reload latency; Admins NEVER go to Role Selection
        const [adminAcc, fetchedProfile] = await Promise.all([
          getAdminAccount(user.uid).catch(() => null),
          getUserProfile(user.uid).catch((err) => ({ __error: err })),
        ]);
        const looksLikeAdminEmail =
          Boolean(user.email?.endsWith('@skillproof.local')) ||
          Boolean(user.email?.endsWith('@admin.ithbat.app'));

        if (adminAcc || looksLikeAdminEmail) {
          setIsAdminUser(true);
          setUserProfile(null);
          window.history.replaceState({}, '', '/admin');
          setRoute('admin');
          return;
        }

        if (fetchedProfile && typeof fetchedProfile === 'object' && '__error' in fetchedProfile) {
          throw fetchedProfile.__error;
        }

        setIsAdminUser(false);
        let profile = fetchedProfile as UserProfile | null;
        if (!profile && pendingSignupRef.current) {
          const pending = pendingSignupRef.current;
          pendingSignupRef.current = null;
          profile = await createUserProfileAndRole({
            uid: user.uid,
            name: user.displayName || user.email?.split('@')[0] || 'User',
            email: user.email || '',
            role: pending.role,
            headline: pending.headline,
            companyName: pending.companyName,
          });
        }
        setUserProfile(profile);
        if (profile && getRouteFromPath(window.location.pathname) === 'auth') {
          window.history.replaceState({}, '', '/');
          setRoute('home');
        }
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Failed to load user profile.');
      } finally {
        setProfileLoading(false);
      }
    });
    return unsub;
  }, []);

  // Pre-load red notification badge counts for Seeker or Employer upon login
  useEffect(() => {
    if (!userProfile) {
      setSeekerAlertCount(0);
      setEmployerAlertCount(0);
      return;
    }
    let active = true;
    if (userProfile.role === 'job_seeker') {
      fetchSeekerWorkRequests(userProfile.uid)
        .then((reqs) => {
          if (!active) return;
          setSeekerAlertCount(
            reqs.filter((r) => r.status === 'pending' || r.status === 'payment_rejected').length,
          );
        })
        .catch(() => {});
    } else {
      Promise.all([
        fetchEmployerApplications(userProfile.uid),
        fetchEmployerWorkRequests(userProfile.uid),
      ])
        .then(([apps, reqs]) => {
          if (!active) return;
          const pendingApps = apps.filter((a) => a.status === 'pending').length;
          const completedReqs = reqs.filter((r) => r.status === 'completed').length;
          setEmployerAlertCount(pendingApps + completedReqs);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [userProfile]);

  const toggleLanguage = () => {
    setLang((prev) => (prev === 'ar' ? 'en' : 'ar'));
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleNavigateAuth = (role?: UserRole, tab: 'signin' | 'signup' = 'signin') => {
    setAuthError(null);
    if (role) {
      setPreselectedRole(role);
    }
    setAuthTab(tab);
    navigateTo('/auth');
  };

  const handleGoogleAuth = async (params: {
    role: UserRole;
    headline: string;
    companyName: string;
  }) => {
    setIsSigningIn(true);
    setAuthError(null);
    pendingSignupRef.current = params;
    try {
      await signInWithGoogle();
    } catch (err) {
      pendingSignupRef.current = null;
      const rawMsg = err instanceof Error ? err.message : String(err);
      setAuthError(
        rawMsg.includes('auth/unauthorized-domain')
          ? t.errUnauthorizedDomain
          : err instanceof Error
            ? err.message
            : 'Sign-in cancelled or failed.',
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleCredentialsSuccess = async (createdProfile?: UserProfile) => {
    if (createdProfile) {
      setUserProfile(createdProfile);
      navigateTo('/');
      return;
    }
    const uid = auth.currentUser?.uid;
    if (uid) {
      const adminAcc = await getAdminAccount(uid).catch(() => null);
      if (adminAcc) {
        setIsAdminUser(true);
        navigateTo('/admin');
        return;
      }
    }
    navigateTo('/');
  };

  const handleSignOut = async () => {
    await signOutUser();
    setIsAdminUser(false);
    setUserProfile(null);
    setMobileMenuOpen(false);
    navigateTo('/');
  };

  const handleCreateProfile = async (params: {
    role: UserRole;
    phone: string;
    headline: string;
    companyName: string;
  }) => {
    if (!firebaseUser || isAdminUser) return;
    const created = await createUserProfileAndRole({
      uid: firebaseUser.uid,
      name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
      email: firebaseUser.email || '',
      phone: params.phone,
      role: params.role,
      headline: params.headline,
      companyName: params.companyName,
    });
    setUserProfile(created);
    navigateTo('/');
  };

  // Dedicated FAQ & Quick Contact Page (/faq) — works without authentication
  if (route === 'faq') {
    return (
      <>
        <FaqPage
          lang={lang}
          theme={theme}
          onToggleLang={toggleLanguage}
          onToggleTheme={toggleTheme}
          onNavigateBack={() => navigateBack('/')}
          onNavigateShowcase={() => navigateTo('/showcase')}
          onNavigateAuth={() => handleNavigateAuth(undefined, 'signin')}
        />
        <FloatingWhatsAppButton lang={lang} />
        <BackToTopButton lang={lang} />
      </>
    );
  }

  // Dedicated Public Certificate Page (/u/:username) — works without authentication
  if (route === 'public_cert' && certUsername) {
    return (
      <>
        <PublicCertificatePage
          lang={lang}
          theme={theme}
          username={certUsername}
          onToggleLang={toggleLanguage}
          onToggleTheme={toggleTheme}
          onNavigateHome={() => navigateBack('/')}
        />
        <FloatingWhatsAppButton lang={lang} />
        <BackToTopButton lang={lang} />
      </>
    );
  }

  // Dedicated Admin Portal (/admin & /admin/login) — completely isolated from Role Selection
  if (route === 'admin' || route === 'admin_login') {
    return (
      <>
        <AdminPage
          lang={lang}
          theme={theme}
          onToggleLang={toggleLanguage}
          onToggleTheme={toggleTheme}
          onNavigateHome={() => navigateBack(firebaseUser ? '/landing' : '/')}
          onNavigatePath={navigateTo}
        />
        <FloatingWhatsAppButton lang={lang} />
        <BackToTopButton lang={lang} />
      </>
    );
  }

  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#F8FAFC] dark:bg-[#0B1120] flex flex-col items-center justify-center gap-4 p-6">
        <BrandLogo size="lg" showSubtitle subtitleText={t.brandSubtitle} />
        <div className="flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300">
          <Loader2 className="w-4 h-4 animate-spin text-[#14B8A6]" />
          <span>{t.loadingApp}</span>
        </div>
      </div>
    );
  }

  // Dedicated Public Showcase View (/showcase)
  if (route === 'showcase') {
    return (
      <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#F8FAFC] dark:bg-[#0B1120] flex flex-col">
        <header className="w-full max-w-full sticky top-0 z-40 shadow-xs">
          <div className="w-full bg-white dark:bg-[#1E293B] border-b border-slate-200/80 dark:border-slate-800">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-center">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('/');
                }}
                className="inline-flex items-center justify-center max-w-full"
              >
                <BrandLogo size="md" compactMobile={false} />
              </a>
            </div>
          </div>

          <nav
            aria-label="Showcase navigation"
            className="w-full max-w-full bg-[#0F172A] border-b border-slate-800/90"
          >
            <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 grid grid-cols-2 sm:grid-cols-4 md:flex md:flex-row md:items-center md:justify-center gap-2">
              <button
                type="button"
                onClick={() => navigateBack('/')}
                className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 md:px-4 md:py-2 rounded-full bg-slate-800 hover:bg-slate-700 border border-[#14B8A6]/60 text-white text-xs sm:text-sm font-bold transition-all cursor-pointer"
              >
                <BackArrow className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
                <span>{t.backBtn}</span>
              </button>

              <span className="w-full md:w-auto text-center px-3 py-1.5 md:px-4 md:py-2 rounded-full bg-[#14B8A6] text-white shadow-sm shadow-teal-500/30 text-xs sm:text-sm font-semibold">
                {t.navShowcase}
              </span>

              <button
                type="button"
                onClick={toggleLanguage}
                className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 md:px-4 md:py-2 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs sm:text-sm font-semibold transition-all cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#38BDF8] shrink-0" />
                <span>{t.langSwitch}</span>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? t.lightModeLabel : t.darkModeLabel}
                className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 md:px-4 md:py-2 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs sm:text-sm font-semibold transition-all cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
                ) : (
                  <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#38BDF8] shrink-0" />
                )}
                <span>{theme === 'dark' ? t.lightModeLabel : t.darkModeLabel}</span>
              </button>

              {!firebaseUser && (
                <button
                  type="button"
                  onClick={() => handleNavigateAuth(undefined, 'signin')}
                  className="col-span-2 sm:col-span-4 md:w-auto text-center px-3 py-1.5 md:px-5 md:py-2 rounded-full bg-gradient-to-r from-[#14B8A6] to-[#0D9488] hover:from-teal-400 hover:to-[#14B8A6] text-white text-xs sm:text-sm font-bold shadow-md shadow-teal-500/25 transition-all cursor-pointer"
                >
                  {t.loginNavBtn}
                </button>
              )}
            </div>
          </nav>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 pb-24">
          <PortfolioShowcaseSection
            lang={lang}
            currentUser={userProfile}
            showSearch
            onRequireEmployerAuth={(role) => handleNavigateAuth(role, 'signup')}
          />
        </main>
        <FloatingWhatsAppButton lang={lang} />
        <BackToTopButton lang={lang} />
      </div>
    );
  }

  if (!firebaseUser) {
    if (route === 'auth') {
      return (
        <>
          <AuthPage
            key={`${authTab}_${preselectedRole}`}
            lang={lang}
            theme={theme}
            initialTab={authTab}
            initialRole={preselectedRole}
            onToggleLang={toggleLanguage}
            onToggleTheme={toggleTheme}
            onNavigateHome={() => navigateBack('/')}
            onGoogleAuth={handleGoogleAuth}
            onCredentialsSuccess={handleCredentialsSuccess}
            isSigningIn={isSigningIn}
            authError={authError}
          />
          <FloatingWhatsAppButton lang={lang} />
          <BackToTopButton lang={lang} />
        </>
      );
    }

    return (
      <>
        <LandingPage
          lang={lang}
          theme={theme}
          onToggleLang={toggleLanguage}
          onToggleTheme={toggleTheme}
          onNavigateAuth={handleNavigateAuth}
          onNavigateShowcase={() => navigateTo('/showcase')}
          onNavigateFaq={() => navigateTo('/faq')}
          onNavigateAdmin={() => navigateTo('/admin/login')}
        />
        <FloatingWhatsAppButton lang={lang} />
        <BackToTopButton lang={lang} />
      </>
    );
  }

  // Landing preview for logged-in users/admins when navigating back to home
  if (route === 'landing') {
    return (
      <>
        <LandingPage
          lang={lang}
          theme={theme}
          isLoggedIn={Boolean(isAdminUser || userProfile)}
          onToggleLang={toggleLanguage}
          onToggleTheme={toggleTheme}
          onNavigateAuth={handleNavigateAuth}
          onNavigateShowcase={() => navigateTo('/showcase')}
          onNavigateFaq={() => navigateTo('/faq')}
          onNavigateAdmin={() => navigateTo(isAdminUser ? '/admin' : '/admin/login')}
          onReturnToDashboard={() => navigateTo(isAdminUser ? '/admin' : '/')}
        />
        <FloatingWhatsAppButton lang={lang} />
        <BackToTopButton lang={lang} />
      </>
    );
  }

  // Extra safety guard: Admins NEVER see RoleSelectionModal
  if (isAdminUser) {
    return (
      <>
        <AdminPage
          lang={lang}
          theme={theme}
          onToggleLang={toggleLanguage}
          onToggleTheme={toggleTheme}
          onNavigateHome={() => navigateBack('/landing')}
          onNavigatePath={navigateTo}
        />
        <FloatingWhatsAppButton lang={lang} />
        <BackToTopButton lang={lang} />
      </>
    );
  }

  if (!userProfile) {
    return (
      <>
        <RoleSelectionModal
          lang={lang}
          userName={firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User'}
          userEmail={firebaseUser.email || ''}
          onNavigateBack={handleSignOut}
          onSelectRole={handleCreateProfile}
        />
        <FloatingWhatsAppButton lang={lang} />
        <BackToTopButton lang={lang} />
      </>
    );
  }

  if (userProfile.status === 'banned') {
    return (
      <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#F8FAFC] dark:bg-[#0B1120] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#1E293B] border border-rose-200 dark:border-rose-900 shadow-sm p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center mx-auto">
            <Ban className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-[#0F172A] dark:text-white">{t.bannedTitle}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {t.bannedDesc}
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full py-3 rounded-xl bg-[#0F172A] text-white text-sm font-bold cursor-pointer"
          >
            {t.signOut}
          </button>
        </div>
        <FloatingWhatsAppButton lang={lang} />
        <BackToTopButton lang={lang} />
      </div>
    );
  }

  const isSeeker = userProfile.role === 'job_seeker';

  const seekerNavItems: Array<{
    id: SeekerTab;
    label: string;
    icon: typeof ShieldCheck;
    badge?: number;
  }> = [
    { id: 'skills', label: t.navSkills, icon: ShieldCheck },
    { id: 'jobs', label: t.navJobs, icon: Search },
    {
      id: 'portfolio',
      label: t.navMyPortfolio,
      icon: Layers,
      badge: seekerAlertCount > 0 ? seekerAlertCount : undefined,
    },
    { id: 'applications', label: t.navApplications, icon: FileCheck2 },
  ];

  const employerNavItems: Array<{
    id: EmployerTab;
    label: string;
    icon: typeof Briefcase;
    badge?: number;
  }> = [
    {
      id: 'jobs',
      label: t.navEmployerJobs,
      icon: Briefcase,
      badge: employerAlertCount > 0 ? employerAlertCount : undefined,
    },
    { id: 'post', label: t.navPostJob, icon: PlusCircle },
    { id: 'talent', label: t.navTalentPool, icon: Users },
    { id: 'showcase', label: t.navShowcase, icon: Layers },
  ];

  const currentTitle = isSeeker
    ? seekerNavItems.find((n) => n.id === seekerTab)?.label
    : employerNavItems.find((n) => n.id === employerTab)?.label;

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col bg-[#0F172A] text-white shrink-0">
        <div className="p-5 border-b border-slate-800">
          <BrandLogo
            darkBackground
            showSubtitle
            subtitleText={t.brandSubtitle}
            compactMobile={false}
          />
        </div>

        <nav className="flex-1 p-4 space-y-1.5">
          {isSeeker
            ? seekerNavItems.map((item) => {
                const Icon = item.icon;
                const active = seekerTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSeekerTabChange(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#14B8A6] text-white'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-bold font-mono-num shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })
            : employerNavItems.map((item) => {
                const Icon = item.icon;
                const active = employerTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleEmployerTabChange(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#14B8A6] text-white'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-bold font-mono-num shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="px-3 py-2 space-y-0.5">
            <p className="text-sm font-semibold text-white truncate">{userProfile.name}</p>
            {userProfile.username && (
              <p className="text-xs text-slate-400 truncate font-mono-num" dir="ltr">
                @{userProfile.username}
              </p>
            )}
            <p className="text-xs text-[#38BDF8]">
              {isSeeker ? t.roleBadgeSeeker : t.roleBadgeEmployer}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#0F172A] text-white flex flex-col z-10">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between gap-2">
              <BrandLogo darkBackground size="sm" compactMobile />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1.5">
              {isSeeker
                ? seekerNavItems.map((item) => {
                    const Icon = item.icon;
                    const active = seekerTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          handleSeekerTabChange(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl text-sm font-medium ${
                          active ? 'bg-[#14B8A6] text-white' : 'text-slate-300'
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </span>
                        {item.badge && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-bold font-mono-num shrink-0">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })
                : employerNavItems.map((item) => {
                    const Icon = item.icon;
                    const active = employerTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          handleEmployerTabChange(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl text-sm font-medium ${
                          active ? 'bg-[#14B8A6] text-white' : 'text-slate-300'
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </span>
                        {item.badge && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-bold font-mono-num shrink-0">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
            </nav>
            <div className="p-4 border-t border-slate-800">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm text-slate-300 hover:bg-slate-800"
              >
                <LogOut className="w-4 h-4" />
                <span>{t.signOut}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 max-w-full">
        {/* Top Bar: Two-Row Header on Mobile (<lg), Single Clean Row on Desktop (lg+) */}
        <header className="w-full max-w-full bg-white dark:bg-[#1E293B] border-b border-slate-200/80 dark:border-slate-800 sticky top-0 z-30 shadow-xs">
          {/* Mobile / Tablet Row 1: Brand centered + Language & Theme */}
          <div className="lg:hidden px-3 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? t.lightModeLabel : t.darkModeLabel}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-[#0F172A]" />
                )}
              </button>
            </div>

            <div className="flex-1 flex justify-center min-w-0 px-1">
              <BrandLogo size="sm" compactMobile={false} />
            </div>

            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0F172A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
              <span>{t.langSwitch}</span>
            </button>
          </div>

          {/* Mobile / Tablet Row 2: Dedicated Toolbar with Back & Clear Red Sign Out */}
          <div className="lg:hidden px-3 py-2.5 border-t border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0F172A]/90 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                if (isSeeker && seekerTabHistoryRef.current.length > 1) {
                  seekerTabHistoryRef.current.pop();
                  const prevTab =
                    seekerTabHistoryRef.current[seekerTabHistoryRef.current.length - 1] || 'skills';
                  setSeekerTab(prevTab);
                  return;
                }
                if (!isSeeker && employerTabHistoryRef.current.length > 1) {
                  employerTabHistoryRef.current.pop();
                  const prevTab =
                    employerTabHistoryRef.current[employerTabHistoryRef.current.length - 1] || 'jobs';
                  setEmployerTab(prevTab);
                  return;
                }
                navigateBack('/landing');
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BackArrow className="w-4 h-4 text-[#14B8A6] shrink-0" />
              <span>{t.backBtn}</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>{t.signOut}</span>
            </button>
          </div>

          {/* Desktop Single Clean Bar */}
          <div className="hidden lg:flex items-center justify-between gap-4 px-8 py-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => {
                  if (isSeeker && seekerTabHistoryRef.current.length > 1) {
                    seekerTabHistoryRef.current.pop();
                    const prevTab =
                      seekerTabHistoryRef.current[seekerTabHistoryRef.current.length - 1] || 'skills';
                    setSeekerTab(prevTab);
                    return;
                  }
                  if (!isSeeker && employerTabHistoryRef.current.length > 1) {
                    employerTabHistoryRef.current.pop();
                    const prevTab =
                      employerTabHistoryRef.current[employerTabHistoryRef.current.length - 1] || 'jobs';
                    setEmployerTab(prevTab);
                    return;
                  }
                  navigateBack('/landing');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-sm font-bold shadow-xs transition-colors shrink-0 cursor-pointer"
              >
                <BackArrow className="w-4 h-4 text-[#14B8A6] shrink-0" />
                <span>{t.backBtn}</span>
              </button>
              <h1 className="text-lg font-bold text-[#0F172A] dark:text-white truncate">
                {currentTitle}
              </h1>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? t.lightModeLabel : t.darkModeLabel}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-[#0F172A]" />
                )}
              </button>
              <button
                type="button"
                onClick={toggleLanguage}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-[#0F172A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Globe className="w-4 h-4 text-[#14B8A6] shrink-0" />
                <span>{t.langSwitch}</span>
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>{t.signOut}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Workspace Viewport */}
        <main className="flex-1 p-4 sm:p-8 pb-24 sm:pb-24 max-w-6xl w-full mx-auto min-w-0">
          {isSeeker ? (
            <JobSeekerWorkspace
              lang={lang}
              activeTab={seekerTab}
              onTabChange={handleSeekerTabChange}
              userProfile={userProfile}
              onProfileUpdated={setUserProfile}
              onNavigatePath={navigateTo}
              onNotificationsChange={setSeekerAlertCount}
            />
          ) : (
            <EmployerWorkspace
              lang={lang}
              activeTab={employerTab}
              onTabChange={handleEmployerTabChange}
              userProfile={userProfile}
              onProfileUpdated={setUserProfile}
              onNotificationsChange={setEmployerAlertCount}
            />
          )}
        </main>
      </div>
      <FloatingWhatsAppButton lang={lang} />
      <BackToTopButton lang={lang} />
    </div>
  );
}
