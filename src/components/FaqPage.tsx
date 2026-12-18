import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Globe,
  HelpCircle,
  MessageCircle,
  Moon,
  Sun,
} from 'lucide-react';
import { getTranslations } from '../i18n';
import { Language, ThemeMode } from '../types';
import { BrandLogo } from './BrandLogo';
import { ContactForm } from './ContactForm';
import { OFFICIAL_WHATSAPP_URL } from './FloatingWhatsAppButton';

interface FaqPageProps {
  lang: Language;
  theme?: ThemeMode;
  onToggleLang: () => void;
  onToggleTheme?: () => void;
  onNavigateBack: () => void;
  onNavigateShowcase: () => void;
  onNavigateAuth: () => void;
}

export function FaqPage({
  lang,
  theme = 'light',
  onToggleLang,
  onToggleTheme,
  onNavigateBack,
  onNavigateShowcase,
  onNavigateAuth,
}: FaqPageProps) {
  const t = getTranslations(lang);
  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqItems = [
    { q: t.faqQ1, a: t.faqA1 },
    { q: t.faqQ2, a: t.faqA2 },
    { q: t.faqQ3, a: t.faqA3 },
    { q: t.faqQ4, a: t.faqA4 },
    { q: t.faqQ5, a: t.faqA5 },
    { q: t.faqQ6, a: t.faqA6, hasWhatsapp: true },
  ];

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 flex flex-col">
      <header className="w-full max-w-full sticky top-0 z-40 shadow-xs">
        <div className="w-full bg-white dark:bg-[#1E293B] border-b border-slate-200/80 dark:border-slate-800">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-center">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigateBack();
              }}
              className="inline-flex items-center justify-center max-w-full"
            >
              <BrandLogo size="md" compactMobile={false} />
            </a>
          </div>
        </div>

        <nav
          aria-label="FAQ navigation"
          className="w-full max-w-full bg-[#0F172A] border-b border-slate-800/90"
        >
          <div className="max-w-5xl mx-auto px-3 sm:px-6 py-2.5 grid grid-cols-2 sm:grid-cols-4 md:flex md:flex-row md:items-center md:justify-center gap-2">
            <button
              type="button"
              onClick={onNavigateBack}
              className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 md:px-4 md:py-2 rounded-full bg-slate-800 hover:bg-slate-700 border border-[#14B8A6]/60 text-white text-xs sm:text-sm font-bold transition-all cursor-pointer"
            >
              <BackArrow className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
              <span>{t.backBtn}</span>
            </button>

            <button
              type="button"
              onClick={onNavigateShowcase}
              className="w-full md:w-auto text-center px-3 py-1.5 md:px-4 md:py-2 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-200 hover:text-white text-xs sm:text-sm font-semibold transition-all cursor-pointer"
            >
              {t.navShowcase}
            </button>

            <span className="w-full md:w-auto text-center px-3 py-1.5 md:px-4 md:py-2 rounded-full bg-[#14B8A6] text-white shadow-sm shadow-teal-500/30 text-xs sm:text-sm font-semibold">
              {t.navLinkFaq}
            </span>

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
              onClick={onNavigateAuth}
              className="col-span-2 sm:col-span-4 md:w-auto text-center px-3 py-1.5 md:px-5 md:py-2 rounded-full bg-gradient-to-r from-[#14B8A6] to-[#0D9488] hover:from-teal-400 hover:to-[#14B8A6] text-white text-xs sm:text-sm font-bold shadow-md shadow-teal-500/25 transition-all cursor-pointer"
            >
              {t.loginNavBtn}
            </button>
          </div>
        </nav>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 pb-24 space-y-10">
        {/* Page Heading */}
        <section className="text-center space-y-3 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-[#0F172A] dark:text-teal-200 text-xs font-bold">
            <HelpCircle className="w-3.5 h-3.5 text-[#14B8A6]" />
            <span>{t.faqPageBadge}</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-[#0F172A] dark:text-white">
            {t.faqPageTitle}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {t.faqPageSubtitle}
          </p>
        </section>

        {/* Accordion List */}
        <section className="space-y-3">
          {faqItems.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={item.q}
                className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden transition-colors"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full px-5 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-4 text-start hover:bg-slate-50/70 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                >
                  <span className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-white">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-[#14B8A6] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 sm:px-6 pb-5 pt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800/80 space-y-4">
                    <p>{item.a}</p>
                    {item.hasWhatsapp && (
                      <a
                        href={OFFICIAL_WHATSAPP_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold shadow-xs transition-colors"
                      >
                        <MessageCircle className="w-4 h-4 shrink-0" />
                        <span>{t.faqContactWhatsappCta}</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </section>

        {/* Quick Contact Form */}
        <section id="contact">
          <ContactForm lang={lang} />
        </section>
      </main>
    </div>
  );
}
