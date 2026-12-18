import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Layers,
  Loader2,
  Moon,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { getTranslations } from '../i18n';
import { fetchPublicCertificate } from '../services/firestoreService';
import { Language, PortfolioItem, PublicCertificate, ThemeMode } from '../types';
import { BrandLogo } from './BrandLogo';
import { DemoBadge } from './DemoBadge';

interface PublicCertificatePageProps {
  lang: Language;
  theme: ThemeMode;
  username: string;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onNavigateHome: () => void;
}

export function PublicCertificatePage({
  lang,
  theme,
  username,
  onToggleLang,
  onToggleTheme,
  onNavigateHome,
}: PublicCertificatePageProps) {
  const t = getTranslations(lang);
  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;
  const [loading, setLoading] = useState(true);
  const [certificate, setCertificate] = useState<PublicCertificate | null>(null);
  const [portfolios, setPortfolios] = useState<PortfolioItem[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPublicCertificate(username)
      .then((res) => {
        if (!active) return;
        if (res) {
          setCertificate(res.certificate);
          setPortfolios(res.portfolios);
        } else {
          setCertificate(null);
          setPortfolios([]);
        }
      })
      .catch(() => {
        if (active) setCertificate(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [username]);

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 flex flex-col">
      {/* Header */}
      <header className="no-print w-full bg-white dark:bg-[#1E293B] border-b border-slate-200/80 dark:border-slate-800 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer shrink-0"
            >
              <BackArrow className="w-4 h-4 text-[#14B8A6] shrink-0" />
              <span>{t.backBtn}</span>
            </button>
            <BrandLogo size="sm" compactMobile />
          </div>

          <div className="flex items-center gap-2 shrink-0">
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
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Globe className="w-4 h-4 text-[#14B8A6]" />
              <span>{t.langSwitch}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 pb-24 sm:pb-24">
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-[#14B8A6]" />
            <p className="text-sm text-slate-500 dark:text-slate-400">{t.loadingApp}</p>
          </div>
        ) : !certificate ? (
          <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 p-10 text-center space-y-4">
            <ShieldAlert className="w-12 h-12 text-amber-500 mx-auto" />
            <h1 className="text-xl font-extrabold text-[#0F172A] dark:text-white">
              {t.certNotFoundTitle}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {t.certNotFoundDesc}
            </p>
            <button
              type="button"
              onClick={onNavigateHome}
              className="px-6 py-2.5 rounded-xl bg-[#14B8A6] text-white text-sm font-bold cursor-pointer"
            >
              {t.backToHome}
            </button>
          </div>
        ) : (
          <div id="printable-cv-sheet" className="space-y-6">
            {/* Certificate Hero Card */}
            <section className="rounded-3xl bg-gradient-to-br from-[#0F172A] via-[#132038] to-[#1E293B] text-white p-6 sm:p-8 shadow-lg border border-slate-700/60 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/15 border border-teal-400/30 text-[#14B8A6] text-xs font-bold self-start">
                  <Award className="w-4 h-4" />
                  <span>{t.publicCertTitle}</span>
                </div>

                <div className="no-print flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-white cursor-pointer"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-[#10B981]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-[#38BDF8]" />
                    )}
                    <span>{copied ? t.linkCopied : t.copyLinkBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-xs font-bold text-white cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{t.printCvBtn}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                    {certificate.name}
                  </h1>
                  <DemoBadge isDemo={certificate.isDemo} />
                  <span className="text-sm font-bold text-[#38BDF8] font-mono-num" dir="ltr">
                    @{certificate.username}
                  </span>
                </div>
                {certificate.headline && (
                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                    {certificate.headline}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-700/60">
                <div className="rounded-xl bg-slate-900/60 border border-slate-700/60 p-3">
                  <p className="text-xs text-slate-400">{t.statVerifiedSkills}</p>
                  <p className="text-xl font-extrabold text-[#10B981] font-mono-num mt-0.5">
                    {certificate.verifiedSkills?.length || 0}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-900/60 border border-slate-700/60 p-3">
                  <p className="text-xs text-slate-400">{t.statAddedSkills}</p>
                  <p className="text-xl font-extrabold text-[#38BDF8] font-mono-num mt-0.5">
                    {certificate.skills?.length || 0}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-900/60 border border-slate-700/60 p-3 col-span-2 sm:col-span-1">
                  <p className="text-xs text-slate-400">{t.statWorksCount}</p>
                  <p className="text-xl font-extrabold text-[#14B8A6] font-mono-num mt-0.5">
                    {portfolios.length}
                  </p>
                </div>
              </div>
            </section>

            {/* Verified Skills with Mastery % */}
            <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#10B981]" />
                  <span>{t.verifiedMasteryLabel}</span>
                </h2>
              </div>

              {(!certificate.verifiedSkills || certificate.verifiedSkills.length === 0) ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {t.noSkillsDesc}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {certificate.verifiedSkills.map((sk) => {
                    const score = certificate.skillScores?.[sk] ?? 100;
                    return (
                      <div
                        key={sk}
                        className="rounded-xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-emerald-200/80 dark:border-emerald-900/60 p-4 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F172A] dark:text-white">
                            <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0" />
                            <span>{sk}</span>
                          </span>
                          <span className="text-sm font-extrabold text-[#10B981] font-mono-num">
                            {score}%
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#10B981]"
                            style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Published Portfolio Works */}
            <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-5">
              <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#14B8A6]" />
                <span>{t.navShowcase}</span>
              </h2>

              {portfolios.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {t.noPortfolioTitle}
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {portfolios.map((pf) => (
                    <article
                      key={pf.id}
                      className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 p-5 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <span className="text-xs font-semibold text-[#14B8A6]">{pf.category}</span>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
                            {pf.title}
                          </h3>
                          <DemoBadge isDemo={pf.isDemo} />
                        </div>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {pf.description}
                        </p>
                        {pf.skills.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {pf.skills.map((s) => (
                              <span
                                key={s}
                                className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300"
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {pf.projectUrl && (
                        <a
                          href={pf.projectUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14B8A6] hover:text-teal-500 pt-2"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>{t.visitProject}</span>
                        </a>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
