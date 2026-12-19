import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Briefcase, Layers, RotateCcw, Search, ShieldCheck } from 'lucide-react';
import { getTranslations } from '../i18n';
import { fetchPublicPortfolios } from '../services/firestoreService';
import { Language, PortfolioItem, UserProfile, UserRole } from '../types';
import { DemoBadge } from './DemoBadge';
import { PortfolioDetailModal } from './PortfolioDetailModal';

interface PortfolioShowcaseSectionProps {
  lang: Language;
  currentUser: UserProfile | null;
  previewLimit?: number;
  showSearch?: boolean;
  onViewAllClick?: () => void;
  onRequireEmployerAuth: (role: UserRole) => void;
  onWorkRequestCreated?: () => void;
}

export function PortfolioShowcaseSection({
  lang,
  currentUser,
  previewLimit,
  showSearch = false,
  onViewAllClick,
  onRequireEmployerAuth,
  onWorkRequestCreated,
}: PortfolioShowcaseSectionProps) {
  const t = getTranslations(lang);
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<PortfolioItem | null>(null);
  const [openRequestDirect, setOpenRequestDirect] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const DirArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  const loadPortfolios = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await fetchPublicPortfolios();
      setItems(list);
    } catch (err) {
      setItems([]);
      setLoadError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل الأعمال من قاعدة البيانات. يرجى إعادة المحاولة.'
            : 'Could not load portfolios from the database. Please retry.',
      );
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    loadPortfolios();
  }, [loadPortfolios]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = !q
      ? items
      : items.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.ownerName.toLowerCase().includes(q) ||
            item.category.toLowerCase().includes(q) ||
            item.skills.some((s) => s.toLowerCase().includes(q)),
        );
    return typeof previewLimit === 'number' ? matched.slice(0, previewLimit) : matched;
  }, [items, searchQuery, previewLimit]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] dark:text-white">
            {t.showcaseTitle}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1.5">
            {t.showcaseSubtitle}
          </p>
        </div>

        {onViewAllClick && (
          <button
            type="button"
            onClick={onViewAllClick}
            className="inline-flex items-center gap-2 text-sm font-bold text-[#14B8A6] hover:text-teal-500 self-start sm:self-auto whitespace-nowrap cursor-pointer"
          >
            <span>{t.viewFullShowcase}</span>
            <DirArrow className="w-4 h-4" />
          </button>
        )}
      </div>

      {showSearch && (
        <div className="relative max-w-xl">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-4" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchJobsPlaceholder}
            className="w-full ps-11 pe-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
          />
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 overflow-hidden animate-pulse"
            >
              <div className="h-44 bg-slate-100 dark:bg-slate-800" />
              <div className="p-5 space-y-3">
                <div className="h-5 w-2/3 bg-slate-100 dark:bg-slate-800 rounded" />
                <div className="h-4 w-full bg-slate-100 dark:bg-slate-800 rounded" />
                <div className="h-4 w-1/2 bg-slate-100 dark:bg-slate-800 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : loadError ? (
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800 p-8 text-center space-y-4">
          <p className="text-sm font-medium text-rose-700 dark:text-rose-300 leading-relaxed max-w-xl mx-auto">
            {loadError}
          </p>
          <button
            type="button"
            onClick={loadPortfolios}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}</span>
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-3">
          <Layers className="w-10 h-10 text-slate-400 mx-auto" />
          <h3 className="text-base font-bold text-[#0F172A] dark:text-white">{t.noPortfolioTitle}</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {t.noPortfolioDesc}
          </p>
          {!currentUser && (
            <button
              type="button"
              onClick={() => onRequireEmployerAuth('job_seeker')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-xs font-bold cursor-pointer"
            >
              <span>{t.heroSeekerCta}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredItems.map((item) => {
            const verifiedSet = new Set(
              (item.verifiedSkills || []).map((s) => s.toLowerCase()),
            );
            const hasImage = Boolean(item.previewUrl && !brokenImages[item.id]);

            return (
              <article
                key={item.id}
                className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col"
              >
                {/* Preview */}
                <button
                  type="button"
                  onClick={() => {
                    setOpenRequestDirect(false);
                    setSelectedItem(item);
                  }}
                  className="h-44 w-full bg-[#0F172A] overflow-hidden text-start cursor-pointer block"
                >
                  {hasImage ? (
                    <img
                      src={item.previewUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-200"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#0F172A] via-slate-800 to-teal-900 flex flex-col justify-between p-5">
                      <span className="text-xs font-semibold text-[#38BDF8]">
                        {item.category}
                      </span>
                      <div>
                        <Layers className="w-6 h-6 text-[#14B8A6] mb-2" />
                        <p className="text-sm font-bold text-white line-clamp-2">{item.title}</p>
                      </div>
                    </div>
                  )}
                </button>

                {/* Content */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-[#0F172A] dark:text-white">{item.ownerName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.category}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-[#0F172A] dark:text-white line-clamp-1">
                        {item.title}
                      </h3>
                      <DemoBadge isDemo={item.isDemo} />
                    </div>

                    <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>

                    {item.skills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {item.skills.slice(0, 4).map((sk) => {
                          const isVerified = verifiedSet.has(sk.toLowerCase());
                          return (
                            <span
                              key={sk}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium border ${
                                isVerified
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-[#10B981] border-emerald-200 dark:border-emerald-800'
                                  : 'bg-[#F8FAFC] dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {isVerified && <ShieldCheck className="w-3 h-3" />}
                              <span>{sk}</span>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenRequestDirect(false);
                        setSelectedItem(item);
                      }}
                      className="text-xs font-bold text-[#0F172A] dark:text-slate-200 hover:text-[#14B8A6] transition-colors cursor-pointer"
                    >
                      {t.viewDetails}
                    </button>

                    {(!currentUser || currentUser.role === 'employer') && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpenRequestDirect(true);
                          setSelectedItem(item);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Briefcase className="w-3.5 h-3.5" />
                        <span>
                          {lang === 'ar' ? 'طلب / توظيف' : 'Request / Hire'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedItem && (
        <PortfolioDetailModal
          lang={lang}
          item={selectedItem}
          currentUser={currentUser}
          initialShowRequestForm={openRequestDirect}
          onClose={() => {
            setSelectedItem(null);
            setOpenRequestDirect(false);
          }}
          onRequireEmployerAuth={onRequireEmployerAuth}
          onRequestCreated={onWorkRequestCreated}
        />
      )}
    </div>
  );
}
