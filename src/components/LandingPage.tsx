import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  CreditCard,
  Database,
  FileText,
  Globe,
  Lock,
  MessageCircle,
  MessageSquareCode,
  Moon,
  Receipt,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Target,
  TrendingUp,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { getTranslations } from '../i18n';
import { fetchPlatformSettings } from '../services/firestoreService';
import { Language, ThemeMode, UserRole } from '../types';
import { BrandLogo, OFFICIAL_LOGO_PATH } from './BrandLogo';
import { OFFICIAL_SUPPORT_PHONE, OFFICIAL_WHATSAPP_URL } from './FloatingWhatsAppButton';
import { PortfolioShowcaseSection } from './PortfolioShowcaseSection';

interface LandingPageProps {
  lang: Language;
  theme?: ThemeMode;
  isLoggedIn?: boolean;
  onToggleLang: () => void;
  onToggleTheme?: () => void;
  onNavigateAuth: (preselectedRole?: UserRole, tab?: 'signin' | 'signup') => void;
  onNavigateShowcase: () => void;
  onNavigateFaq?: () => void;
  onNavigateAdmin: () => void;
  onReturnToDashboard?: () => void;
}

type ActiveNavKey = 'home' | 'showcase' | 'how' | 'about';

export function LandingPage({
  lang,
  theme = 'light',
  isLoggedIn = false,
  onToggleLang,
  onToggleTheme,
  onNavigateAuth,
  onNavigateShowcase,
  onNavigateFaq,
  onNavigateAdmin,
  onReturnToDashboard,
}: LandingPageProps) {
  const t = getTranslations(lang);
  const DirArrow = lang === 'ar' ? ArrowLeft : ArrowRight;
  const [activeNav, setActiveNav] = useState<ActiveNavKey>('home');
  const [heroLogoBroken, setHeroLogoBroken] = useState(false);
  const [feePercent, setFeePercent] = useState<number>(10);

  useEffect(() => {
    fetchPlatformSettings()
      .then((s) => {
        if (typeof s.platformFeePercent === 'number') {
          setFeePercent(s.platformFeePercent);
        }
      })
      .catch(() => {});
  }, []);

  const features = [
    {
      icon: ShieldCheck,
      title: t.feature1Title,
      desc: t.feature1Desc,
      iconWrap: 'bg-emerald-50 dark:bg-emerald-950/50 text-[#10B981]',
    },
    {
      icon: Target,
      title: t.feature2Title,
      desc: t.feature2Desc,
      iconWrap: 'bg-teal-50 dark:bg-teal-950/50 text-[#14B8A6]',
    },
    {
      icon: MessageSquareCode,
      title: t.feature3Title,
      desc: t.feature3Desc,
      iconWrap: 'bg-sky-50 dark:bg-sky-950/50 text-[#38BDF8]',
    },
    {
      icon: Sparkles,
      title: t.feature4Title,
      desc: t.feature4Desc,
      iconWrap: 'bg-slate-100 dark:bg-slate-700 text-[#0F172A] dark:text-[#38BDF8]',
    },
    {
      icon: FileText,
      title: t.feature5Title,
      desc: t.feature5Desc,
      iconWrap: 'bg-teal-50 dark:bg-teal-950/50 text-[#14B8A6]',
    },
    {
      icon: Share2,
      title: t.feature6Title,
      desc: t.feature6Desc,
      iconWrap: 'bg-sky-50 dark:bg-sky-950/50 text-[#38BDF8]',
    },
    {
      icon: Lock,
      title: t.feature7Title,
      desc: t.feature7Desc,
      iconWrap: 'bg-emerald-50 dark:bg-emerald-950/50 text-[#10B981]',
    },
    {
      icon: Wallet,
      title: t.feature8Title,
      desc: t.feature8Desc,
      iconWrap: 'bg-teal-50 dark:bg-teal-950/50 text-[#14B8A6]',
    },
    {
      icon: Star,
      title: t.feature9Title,
      desc: t.feature9Desc,
      iconWrap: 'bg-amber-50 dark:bg-amber-950/40 text-amber-500',
    },
    {
      icon: TrendingUp,
      title: t.feature10Title,
      desc: t.feature10Desc,
      iconWrap: 'bg-sky-50 dark:bg-sky-950/50 text-[#38BDF8]',
    },
    {
      icon: Moon,
      title: t.feature11Title,
      desc: t.feature11Desc,
      iconWrap: 'bg-slate-100 dark:bg-slate-700 text-[#0F172A] dark:text-slate-200',
    },
  ];

  const seekerSteps = [
    { num: '1', title: t.howSeekerStep1Title, desc: t.howSeekerStep1Desc },
    { num: '2', title: t.howSeekerStep2Title, desc: t.howSeekerStep2Desc },
    { num: '3', title: t.howSeekerStep3Title, desc: t.howSeekerStep3Desc },
    { num: '4', title: t.howSeekerStep4Title, desc: t.howSeekerStep4Desc },
    { num: '5', title: t.howSeekerStep5Title, desc: t.howSeekerStep5Desc },
  ];

  const employerSteps = [
    { num: '1', title: t.howEmployerStep1Title, desc: t.howEmployerStep1Desc },
    { num: '2', title: t.howEmployerStep2Title, desc: t.howEmployerStep2Desc },
    { num: '3', title: t.howEmployerStep3Title, desc: t.howEmployerStep3Desc },
    { num: '4', title: t.howEmployerStep4Title, desc: t.howEmployerStep4Desc },
    { num: '5', title: t.howEmployerStep5Title, desc: t.howEmployerStep5Desc },
  ];

  const securityCards = [
    {
      icon: ShieldCheck,
      title: t.securityCard1Title,
      desc: t.securityCard1Desc,
    },
    {
      icon: Lock,
      title: t.securityCard2Title,
      desc: t.securityCard2Desc,
    },
    {
      icon: Database,
      title: t.securityCard3Title,
      desc: t.securityCard3Desc,
    },
    {
      icon: Award,
      title: t.securityCard4Title,
      desc: t.securityCard4Desc,
    },
  ];

  const scrollToSection = (key: ActiveNavKey, id?: string) => {
    setActiveNav(key);
    if (!id) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 flex flex-col">
      {/* Two-Row Header (No Hamburger Menu / No Dropdown) */}
      <header className="w-full max-w-full sticky top-0 z-40 shadow-xs">
        {/* Row 1: Clean White / Dark Top Bar with Centered Official Logo + Full Brand Name */}
        <div className="w-full bg-white dark:bg-[#1E293B] border-b border-slate-200/80 dark:border-slate-800">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-center">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('home');
              }}
              className="inline-flex items-center justify-center max-w-full"
            >
              <BrandLogo size="md" compactMobile={false} />
            </a>
          </div>
        </div>

        {/* Row 2: Always-Visible Pill Navigation Bar (Grid on Mobile, Single Row on Desktop) */}
        <nav
          aria-label="Primary navigation"
          className="w-full max-w-full bg-[#0F172A] border-b border-slate-800/90"
        >
          <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 grid grid-cols-2 sm:grid-cols-4 md:flex md:flex-row md:items-center md:justify-center gap-2">
            <button
              type="button"
              onClick={() => scrollToSection('home')}
              className={`w-full md:w-auto text-center px-3 py-1.5 md:px-4 md:py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                activeNav === 'home'
                  ? 'bg-[#14B8A6] text-white shadow-sm shadow-teal-500/30'
                  : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700 hover:text-white'
              }`}
            >
              {t.navLinkHome}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveNav('showcase');
                onNavigateShowcase();
              }}
              className={`w-full md:w-auto text-center px-3 py-1.5 md:px-4 md:py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                activeNav === 'showcase'
                  ? 'bg-[#14B8A6] text-white shadow-sm shadow-teal-500/30'
                  : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700 hover:text-white'
              }`}
            >
              {t.navShowcase}
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('how', 'how-it-works')}
              className={`w-full md:w-auto text-center px-3 py-1.5 md:px-4 md:py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                activeNav === 'how'
                  ? 'bg-[#14B8A6] text-white shadow-sm shadow-teal-500/30'
                  : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700 hover:text-white'
              }`}
            >
              {t.navLinkHowItWorks}
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('about', 'about')}
              className={`w-full md:w-auto text-center px-3 py-1.5 md:px-4 md:py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                activeNav === 'about'
                  ? 'bg-[#14B8A6] text-white shadow-sm shadow-teal-500/30'
                  : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700 hover:text-white'
              }`}
            >
              {t.navLinkAbout}
            </button>

            {onNavigateFaq && (
              <button
                type="button"
                onClick={onNavigateFaq}
                className="w-full md:w-auto text-center px-3 py-1.5 md:px-4 md:py-2 rounded-full bg-slate-800/80 text-slate-200 hover:bg-slate-700 hover:text-white text-xs sm:text-sm font-semibold transition-all cursor-pointer"
              >
                {t.navLinkFaq}
              </button>
            )}

            <button
              type="button"
              onClick={onToggleLang}
              className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 md:px-4 md:py-2 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs sm:text-sm font-semibold transition-all cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#38BDF8] shrink-0" />
              <span>{t.langSwitch}</span>
            </button>

            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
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
            )}

            <button
              type="button"
              onClick={() =>
                isLoggedIn && onReturnToDashboard
                  ? onReturnToDashboard()
                  : onNavigateAuth(undefined, 'signin')
              }
              className={`${onNavigateFaq ? 'col-span-1 sm:col-span-1' : 'col-span-2 sm:col-span-2'} md:w-auto text-center px-3 py-1.5 md:px-5 md:py-2 rounded-full bg-gradient-to-r from-[#14B8A6] to-[#0D9488] hover:from-teal-400 hover:to-[#14B8A6] text-white text-xs sm:text-sm font-bold shadow-md shadow-teal-500/25 transition-all cursor-pointer`}
            >
              {isLoggedIn ? t.backToDashboard : t.loginNavBtn}
            </button>
          </div>
        </nav>
      </header>

      <main className="flex-1 w-full max-w-full">
        {/* 1. PREMIUM HERO BANNER */}
        <section className="relative overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#132038] to-[#1E293B] text-white pt-12 pb-16 lg:pt-16 lg:pb-24">
          {/* Subtle Neural Grid & Glowing Orbs */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                'radial-gradient(rgba(56, 189, 248, 0.45) 1px, transparent 1px), radial-gradient(rgba(20, 184, 166, 0.35) 1px, transparent 1px)',
              backgroundSize: '36px 36px',
              backgroundPosition: '0 0, 18px 18px',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 start-1/4 w-96 h-96 rounded-full bg-[#14B8A6]/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 end-1/4 w-96 h-96 rounded-full bg-[#38BDF8]/15 blur-3xl"
          />

          <div className="relative max-w-6xl mx-auto px-4 sm:px-6">
            {/* Centered Luminous Logo + Brand + Headline */}
            <div className="max-w-3xl mx-auto text-center mb-10 sm:mb-14 space-y-5">
              <div className="inline-flex flex-col items-center gap-3">
                <div className="relative inline-flex items-center justify-center rounded-2xl bg-white/95 px-5 py-3 shadow-[0_0_45px_rgba(20,184,166,0.32)] ring-1 ring-teal-300/40">
                  {!heroLogoBroken ? (
                    <img
                      src={OFFICIAL_LOGO_PATH}
                      alt="إثبات | SkillProof AI"
                      onError={() => setHeroLogoBroken(true)}
                      className="h-14 sm:h-16 w-auto object-contain"
                    />
                  ) : (
                    <ShieldCheck className="w-12 h-12 text-[#14B8A6]" />
                  )}
                </div>
                <div className="space-y-1">
                  <p className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
                    إثبات <span className="text-[#14B8A6]">|</span> SkillProof AI
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-[#38BDF8]">
                    {t.brandSubtitle}
                  </p>
                </div>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white leading-tight text-balance">
                {t.landingHeadline}
              </h1>

              <p className="text-base sm:text-lg text-slate-200/90 leading-relaxed max-w-2xl mx-auto">
                {t.landingSubheadline}
              </p>
            </div>

            {/* Two Modern Interactive Role Selection Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
              {/* Job Seeker Card (Electric Teal) */}
              <button
                type="button"
                onClick={() => onNavigateAuth('job_seeker', 'signup')}
                className="group text-start rounded-3xl bg-gradient-to-br from-[#14B8A6] to-[#0D9488] hover:scale-[1.02] hover:shadow-[0_18px_45px_rgba(20,184,166,0.35)] text-white p-7 sm:p-8 border border-teal-300/30 transition-all duration-200 flex flex-col justify-between gap-6 cursor-pointer"
              >
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center">
                    <UserCheck className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <h2 className="text-2xl font-extrabold">{t.heroSeekerTitle}</h2>
                      <span className="text-xs font-medium text-teal-100">({t.heroSeekerEn})</span>
                    </div>
                    <p className="text-sm sm:text-base text-teal-50 leading-relaxed mt-2">
                      {t.heroSeekerDesc}
                    </p>
                  </div>
                </div>

                <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#0F172A] text-sm font-bold self-start shadow-xs">
                  <span>{t.heroSeekerCta}</span>
                  <DirArrow className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>

              {/* Employer Card (Deep Navy / Sky Blue Glow) */}
              <button
                type="button"
                onClick={() => onNavigateAuth('employer', 'signup')}
                className="group text-start rounded-3xl bg-slate-900/90 backdrop-blur-xs hover:scale-[1.02] hover:shadow-[0_18px_45px_rgba(56,189,248,0.25)] text-white p-7 sm:p-8 border border-[#38BDF8]/35 hover:border-[#38BDF8]/70 transition-all duration-200 flex flex-col justify-between gap-6 cursor-pointer"
              >
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#38BDF8]/15 border border-[#38BDF8]/30 flex items-center justify-center">
                    <Briefcase className="w-6 h-6 text-[#38BDF8]" />
                  </div>
                  <div>
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <h2 className="text-2xl font-extrabold">{t.heroEmployerTitle}</h2>
                      <span className="text-xs font-medium text-slate-400">
                        ({t.heroEmployerEn})
                      </span>
                    </div>
                    <p className="text-sm sm:text-base text-slate-300 leading-relaxed mt-2">
                      {t.heroEmployerDesc}
                    </p>
                  </div>
                </div>

                <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#38BDF8] text-[#0F172A] text-sm font-bold self-start shadow-xs">
                  <span>{t.heroEmployerCta}</span>
                  <DirArrow className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            </div>
          </div>
        </section>

        {/* 2. FEATURES SECTION */}
        <section
          id="features"
          className="bg-white dark:bg-[#1E293B] border-y border-slate-200/80 dark:border-slate-800 py-14 sm:py-16"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="max-w-2xl mb-10">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] dark:text-white">
                {t.featuresSectionTitle}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-2">
                {t.featuresSectionSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {features.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 p-6 flex flex-col gap-3"
                  >
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center ${item.iconWrap}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
                      {item.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3. HOW IT WORKS SECTION */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] dark:text-white">
              {t.howSectionTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-2">
              {t.howSectionSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Job Seeker Track */}
            <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-6">
              <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <span className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-[#14B8A6] flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5" />
                </span>
                <h3 className="text-lg font-bold text-[#0F172A] dark:text-white">
                  {t.howSeekerTrackTitle}
                </h3>
              </div>

              <div className="space-y-5">
                {seekerSteps.map((step) => (
                  <div key={step.num} className="flex items-start gap-4">
                    <span className="w-8 h-8 rounded-xl bg-[#14B8A6] text-white text-sm font-bold flex items-center justify-center shrink-0 font-mono-num">
                      {step.num}
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-white">
                        {step.title}
                      </h4>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mt-1">
                        {step.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Employer Track */}
            <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-6">
              <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-[#0F172A] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                  <Briefcase className="w-5 h-5" />
                </span>
                <h3 className="text-lg font-bold text-[#0F172A] dark:text-white">
                  {t.howEmployerTrackTitle}
                </h3>
              </div>

              <div className="space-y-5">
                {employerSteps.map((step) => (
                  <div key={step.num} className="flex items-start gap-4">
                    <span className="w-8 h-8 rounded-xl bg-[#0F172A] text-[#38BDF8] text-sm font-bold flex items-center justify-center shrink-0 font-mono-num">
                      {step.num}
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-white">
                        {step.title}
                      </h4>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mt-1">
                        {step.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 4. PORTFOLIO SHOWCASE SECTION */}
        <section
          id="showcase"
          className="bg-white dark:bg-[#1E293B] border-t border-slate-200/80 dark:border-slate-800 py-14 sm:py-16"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <PortfolioShowcaseSection
              lang={lang}
              currentUser={null}
              previewLimit={6}
              onViewAllClick={onNavigateShowcase}
              onRequireEmployerAuth={(role) => onNavigateAuth(role, 'signup')}
            />
          </div>
        </section>

        {/* 5. COMMISSION & E-WALLET PAYMENT SYSTEM SECTION */}
        <section
          id="commission"
          className="bg-[#F8FAFC] dark:bg-[#0B1120] border-t border-slate-200/80 dark:border-slate-800 py-14 sm:py-16"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-[#0F172A] dark:text-teal-200 text-xs font-bold">
                <Wallet className="w-3.5 h-3.5 text-[#14B8A6]" />
                <span>{t.commissionSectionBadge}</span>
              </div>
              <div className="flex flex-wrap items-baseline gap-3">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] dark:text-white">
                  {t.commissionSectionTitle}
                </h2>
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#0F172A] text-[#14B8A6] text-xs font-extrabold font-mono-num">
                  {feePercent}%
                </span>
              </div>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                {t.commissionSectionSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 space-y-3">
                <div className="w-11 h-11 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-[#38BDF8] flex items-center justify-center">
                  <CreditCard className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
                  {t.commissionStep1Title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t.commissionStep1Desc}
                </p>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-teal-200/80 dark:border-teal-800 shadow-sm p-6 space-y-3">
                <div className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-[#14B8A6] flex items-center justify-center">
                  <Receipt className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
                  {t.commissionStep2Title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {feePercent !== 10
                    ? t.commissionStep2Desc.replace('10%', `${feePercent}%`)
                    : t.commissionStep2Desc}
                </p>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 space-y-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-[#10B981] flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
                  {t.commissionStep3Title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t.commissionStep3Desc}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <p className="text-sm font-bold text-[#0F172A] dark:text-white">
                {t.supportedWalletsTitle}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1 md:max-w-3xl">
                {[t.walletJaib, t.walletFloosak, t.walletOneCash, t.walletKuraimi].map((wallet) => (
                  <div
                    key={wallet}
                    className="rounded-xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-center text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white"
                  >
                    {wallet}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 6. TRUST & SECURITY SECTION */}
        <section
          id="security"
          className="bg-white dark:bg-[#1E293B] border-t border-slate-200/80 dark:border-slate-800 py-14 sm:py-16"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] dark:text-white">
                {t.securitySectionTitle}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-2">
                {t.securitySectionSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {securityCards.map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 p-5 space-y-2.5"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#0F172A] text-[#14B8A6] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-white">
                      {card.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {card.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 7. ABOUT US SECTION */}
        <section id="about" className="bg-[#0F172A] text-white py-14 sm:py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5">
                <p className="text-xs font-semibold text-[#38BDF8] mb-2">{t.aboutTitle}</p>
                <h2 className="text-2xl sm:text-3xl font-extrabold leading-snug text-balance">
                  {t.aboutLead}
                </h2>
              </div>
              <div className="lg:col-span-7 space-y-4 text-sm sm:text-base text-slate-300 leading-relaxed">
                <p>{t.aboutBody1}</p>
                <p>{t.aboutBody2}</p>

                <div className="pt-2">
                  <a
                    href={OFFICIAL_WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-wrap items-center gap-3 px-4 py-3 rounded-2xl bg-slate-800/80 hover:bg-slate-800 border border-[#25D366]/40 transition-colors"
                  >
                    <span className="w-9 h-9 rounded-xl bg-[#25D366] text-white flex items-center justify-center shrink-0">
                      <MessageCircle className="w-5 h-5" />
                    </span>
                    <span className="flex flex-col">
                      <span className="text-xs font-semibold text-slate-300">
                        {t.supportWhatsappLabel}
                      </span>
                      <span
                        dir="ltr"
                        className="text-base font-extrabold text-white font-mono-num"
                      >
                        {OFFICIAL_SUPPORT_PHONE}
                      </span>
                    </span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="w-full max-w-full bg-white dark:bg-[#1E293B] border-t border-slate-200/80 dark:border-slate-800 pb-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-slate-100 dark:border-slate-800">
            <BrandLogo showSubtitle subtitleText={t.brandSubtitle} compactMobile={false} />

            <div className="flex flex-wrap items-center gap-5 text-sm font-medium text-slate-600 dark:text-slate-300">
              <a href="#features" className="hover:text-[#0F172A] dark:hover:text-white transition-colors">
                {t.navLinkFeatures}
              </a>
              <a
                href="#how-it-works"
                className="hover:text-[#0F172A] dark:hover:text-white transition-colors"
              >
                {t.navLinkHowItWorks}
              </a>
              <button
                type="button"
                onClick={onNavigateShowcase}
                className="hover:text-[#0F172A] dark:hover:text-white transition-colors cursor-pointer"
              >
                {t.navShowcase}
              </button>
              <a href="#about" className="hover:text-[#0F172A] dark:hover:text-white transition-colors">
                {t.navLinkAbout}
              </a>
              {onNavigateFaq && (
                <a
                  href="/faq"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateFaq();
                  }}
                  className="hover:text-[#0F172A] dark:hover:text-white transition-colors cursor-pointer"
                >
                  {t.navLinkFaq}
                </a>
              )}
              <button
                type="button"
                onClick={() => onNavigateAuth(undefined, 'signin')}
                className="text-[#14B8A6] font-semibold hover:text-teal-500 transition-colors cursor-pointer"
              >
                {t.loginNavBtn}
              </button>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
              <p>{t.footerRights}</p>
              <a
                href={OFFICIAL_WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[#0F172A] dark:text-white hover:border-[#25D366] transition-colors w-fit"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#25D366] shrink-0" />
                <span className="font-semibold">{t.supportWhatsappLabel}:</span>
                <span dir="ltr" className="font-extrabold font-mono-num text-[#10B981]">
                  {OFFICIAL_SUPPORT_PHONE}
                </span>
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <p>{t.tagline}</p>
              <a
                href="/admin/login"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateAdmin();
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:border-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 text-[#14B8A6]" />
                <span>{lang === 'ar' ? 'دخول الإدارة' : 'Admin Login'}</span>
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
