import { ArrowLeft, ArrowRight, Award, Layers, Mail, Phone, Printer, ShieldCheck, X } from 'lucide-react';
import { getTranslations } from '../i18n';
import { AssessmentResult, Language, PortfolioItem, UserProfile } from '../types';

interface CvExportModalProps {
  lang: Language;
  userProfile: UserProfile;
  assessments: AssessmentResult[];
  portfolios: PortfolioItem[];
  onClose: () => void;
}

export function CvExportModal({
  lang,
  userProfile,
  assessments,
  portfolios,
  onClose,
}: CvExportModalProps) {
  const t = getTranslations(lang);
  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;

  // Best mastery score per verified skill
  const bestScores: Record<string, number> = {};
  for (const a of assessments) {
    if (a.passed) {
      bestScores[a.skill.toLowerCase()] = Math.max(
        bestScores[a.skill.toLowerCase()] || 0,
        a.score,
      );
    }
  }

  const certUrl = userProfile.username
    ? `${window.location.origin}/u/${userProfile.username}`
    : '';

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden my-6">
        {/* Non-printable Action Bar */}
        <div className="no-print px-4 sm:px-6 py-4 bg-[#0F172A] text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#14B8A6] hover:bg-teal-500 text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              <BackArrow className="w-4 h-4 shrink-0" />
              <span>{t.backBtn}</span>
            </button>
            <Award className="w-5 h-5 text-[#14B8A6] shrink-0 hidden sm:block" />
            <h2 className="text-sm sm:text-lg font-bold truncate">{t.cvPreviewTitle}</h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-xs sm:text-sm font-bold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>{t.printCvBtn}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.closeModal}
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable A4 Sheet */}
        <div
          id="printable-cv-sheet"
          className="p-6 sm:p-10 bg-white text-[#0F172A] space-y-6 max-h-[80vh] overflow-y-auto"
        >
          {/* CV Header */}
          <div className="pb-5 border-b-2 border-[#0F172A] flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
                {userProfile.name}
              </h1>
              {userProfile.headline && (
                <p className="text-sm sm:text-base font-medium text-slate-700">
                  {userProfile.headline}
                </p>
              )}
              {certUrl && (
                <p className="text-xs font-semibold text-[#14B8A6] font-mono-num" dir="ltr">
                  {t.cvCertificateLink}: {certUrl}
                </p>
              )}
            </div>

            <div className="space-y-1 text-xs text-slate-700 shrink-0">
              {userProfile.phone && (
                <p className="flex items-center gap-1.5 font-mono-num" dir="ltr">
                  <Phone className="w-3.5 h-3.5 text-[#14B8A6]" />
                  <span>{userProfile.phone}</span>
                </p>
              )}
              {userProfile.email && (
                <p className="flex items-center gap-1.5" dir="ltr">
                  <Mail className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>{userProfile.email}</span>
                </p>
              )}
              {userProfile.username && (
                <p className="font-mono-num text-slate-500" dir="ltr">
                  @{userProfile.username}
                </p>
              )}
            </div>
          </div>

          {/* Verified Skills Section */}
          <section className="space-y-3">
            <h2 className="text-base font-extrabold text-[#0F172A] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#10B981]" />
              <span>{t.statVerifiedSkills}</span>
            </h2>

            {userProfile.verifiedSkills.length === 0 ? (
              <p className="text-xs text-slate-500">{t.noSkillsDesc}</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {userProfile.verifiedSkills.map((sk) => {
                  const score = bestScores[sk.toLowerCase()];
                  return (
                    <div
                      key={sk}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs"
                    >
                      <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
                        <span>{sk}</span>
                      </span>
                      <span className="font-extrabold text-[#10B981] font-mono-num">
                        {typeof score === 'number' ? `${score}%` : t.verifiedBadge}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* All Skills */}
          {userProfile.skills.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-base font-extrabold text-[#0F172A]">{t.statAddedSkills}</h2>
              <div className="flex flex-wrap gap-1.5">
                {userProfile.skills.map((sk) => (
                  <span
                    key={sk}
                    className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-slate-200 text-xs font-medium text-slate-700"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Published Portfolio Projects */}
          <section className="space-y-3">
            <h2 className="text-base font-extrabold text-[#0F172A] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#14B8A6]" />
              <span>{t.navMyPortfolio}</span>
            </h2>
            {portfolios.length === 0 ? (
              <p className="text-xs text-slate-500">{t.noPortfolioTitle}</p>
            ) : (
              <div className="space-y-3">
                {portfolios.map((pf) => (
                  <div
                    key={pf.id}
                    className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#0F172A]">{pf.title}</h3>
                      <span className="text-xs font-semibold text-[#14B8A6]">{pf.category}</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{pf.description}</p>
                    {pf.skills.length > 0 && (
                      <p className="text-[11px] text-slate-500">
                        {pf.skills.join(' · ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <footer className="pt-4 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-400">
            <span>إثبات | SkillProof AI</span>
            <span>{t.brandSubtitle}</span>
          </footer>
        </div>
      </div>
    </div>
  );
}
