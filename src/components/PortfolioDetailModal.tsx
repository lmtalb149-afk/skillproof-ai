import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Layers,
  Loader2,
  Send,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { getTranslations } from '../i18n';
import { createWorkRequest, normalizeYemeniPhone } from '../services/firestoreService';
import { Language, PortfolioItem, UserProfile, UserRole, WorkRequestType } from '../types';
import { DemoBadge } from './DemoBadge';

interface PortfolioDetailModalProps {
  lang: Language;
  item: PortfolioItem;
  currentUser: UserProfile | null;
  initialShowRequestForm?: boolean;
  onClose: () => void;
  onRequireEmployerAuth: (role: UserRole) => void;
  onRequestCreated?: () => void;
}

export function PortfolioDetailModal({
  lang,
  item,
  currentUser,
  initialShowRequestForm = false,
  onClose,
  onRequireEmployerAuth,
  onRequestCreated,
}: PortfolioDetailModalProps) {
  const t = getTranslations(lang);
  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;
  const [imgBroken, setImgBroken] = useState(false);
  const [showRequestForm, setShowRequestForm] = useState(
    Boolean(initialShowRequestForm && currentUser?.role === 'employer'),
  );
  const [requestType, setRequestType] = useState<WorkRequestType>('commission_work');
  const [companyName, setCompanyName] = useState(
    currentUser?.companyName || currentUser?.name || '',
  );
  const [offeredPrice, setOfferedPrice] = useState('');
  const [employerPhone, setEmployerPhone] = useState(currentUser?.phone || '');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentSuccess, setSentSuccess] = useState(false);

  const verifiedSet = new Set((item.verifiedSkills || []).map((s) => s.toLowerCase()));
  const isOwner = currentUser?.uid === item.ownerId;
  const isEmployer = currentUser?.role === 'employer';

  const handleActionClick = () => {
    if (!currentUser) {
      onClose();
      onRequireEmployerAuth('employer');
      return;
    }
    if (isEmployer) {
      setShowRequestForm(true);
    }
  };

  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !isEmployer) return;
    const priceNum = Number(offeredPrice);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setError(
        lang === 'ar'
          ? 'يرجى إدخال المبلغ المعروض بالريال اليمني (أكبر من صفر).'
          : 'Please enter a valid offered price in YER (greater than 0).',
      );
      return;
    }
    const validPhone = normalizeYemeniPhone(employerPhone);
    if (!validPhone) {
      setError(t.errInvalidYemeniPhone);
      return;
    }

    setSending(true);
    setError(null);
    try {
      await createWorkRequest({
        portfolio: item,
        employer: currentUser,
        companyName: companyName.trim() || currentUser.companyName || currentUser.name,
        employerPhone: validPhone,
        offeredPrice: Math.round(priceNum),
        requestType,
        message: message.trim(),
      });
      setSentSuccess(true);
      setShowRequestForm(false);
      onRequestCreated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send request.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden flex flex-col my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Navy Header with Back + Title + Close */}
        <div className="sticky top-0 z-20 px-4 sm:px-6 py-3.5 bg-[#0F172A] text-white border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#14B8A6] hover:bg-teal-500 text-white text-xs sm:text-sm font-bold transition-colors shrink-0 cursor-pointer"
            >
              <BackArrow className="w-4 h-4 shrink-0" />
              <span>{t.backBtn}</span>
            </button>
            <h2 className="text-sm sm:text-base font-bold text-white truncate">
              {item.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeModal}
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Preview Banner */}
          <div className="relative h-48 sm:h-60 bg-[#0F172A] overflow-hidden">
            {item.previewUrl && !imgBroken ? (
              <img
                src={item.previewUrl}
                alt={item.title}
                referrerPolicy="no-referrer"
                onError={() => setImgBroken(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#0F172A] via-slate-800 to-teal-900 flex flex-col items-center justify-center p-6 text-center">
                <Layers className="w-10 h-10 text-[#38BDF8] mb-2" />
                <p className="text-xs font-semibold text-teal-300">{item.category}</p>
                <p className="text-lg font-bold text-white mt-1 line-clamp-2">{item.title}</p>
              </div>
            )}
          </div>

          {/* Details Body */}
          <div className="p-5 sm:p-6 space-y-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              <span className="font-semibold text-[#14B8A6]">{item.category}</span>
              <span aria-hidden="true">·</span>
              <span>
                {t.byCreator}: <strong className="text-[#0F172A] dark:text-white">{item.ownerName}</strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] dark:text-white">{item.title}</h2>
              <DemoBadge isDemo={item.isDemo} />
            </div>
          </div>

          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
            {item.description}
          </p>

          {/* Skills */}
          {item.skills.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t.workSkillsLabel}</p>
              <div className="flex flex-wrap gap-2">
                {item.skills.map((skill) => {
                  const isVerified = verifiedSet.has(skill.toLowerCase());
                  return (
                    <span
                      key={skill}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium border ${
                        isVerified
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-[#10B981] border-emerald-200 dark:border-emerald-800'
                          : 'bg-[#F8FAFC] dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {isVerified && <ShieldCheck className="w-3.5 h-3.5" />}
                      <span>{skill}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {item.projectUrl && (
            <div>
              <a
                href={item.projectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14B8A6] hover:text-teal-700"
              >
                <ExternalLink className="w-4 h-4" />
                <span>{t.visitProject}</span>
              </a>
            </div>
          )}

          {sentSuccess && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-[#10B981] text-sm font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t.requestSentSuccess}</span>
            </div>
          )}

          {/* Employer Request Form (Company, Offered Price in YER, Contact Phone, Notes) */}
          {showRequestForm && isEmployer && (
            <form
              onSubmit={handleSendRequest}
              className="p-5 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-4"
            >
              <h3 className="text-base font-bold text-[#0F172A] dark:text-white">{t.requestModalTitle}</h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRequestType('commission_work')}
                  className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                    requestType === 'commission_work'
                      ? 'border-[#14B8A6] bg-teal-50 dark:bg-teal-950/40 text-[#0F172A] dark:text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Briefcase className="w-4 h-4 text-[#14B8A6] shrink-0" />
                  <span>{t.requestTypeCommission}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRequestType('hire_seeker')}
                  className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                    requestType === 'hire_seeker'
                      ? 'border-[#0F172A] dark:border-[#38BDF8] bg-slate-100 dark:bg-sky-950/40 text-[#0F172A] dark:text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <UserCheck className="w-4 h-4 text-[#0F172A] dark:text-[#38BDF8] shrink-0" />
                  <span>{t.requestTypeHire}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                    {t.requestCompanyLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    maxLength={120}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                    {t.requestPhoneLabel}
                  </label>
                  <input
                    type="tel"
                    required
                    value={employerPhone}
                    onChange={(e) => setEmployerPhone(e.target.value)}
                    maxLength={40}
                    dir="ltr"
                    placeholder={t.requestPhonePlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                  {t.requestOfferedPriceLabel}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min={1}
                    max={100000000}
                    required
                    value={offeredPrice}
                    onChange={(e) => setOfferedPrice(e.target.value)}
                    dir="ltr"
                    placeholder={t.requestOfferedPricePlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] font-mono-num"
                  />
                  <span className="absolute top-1/2 -translate-y-1/2 end-3.5 text-xs font-bold text-slate-400">
                    {t.yerCurrency}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                  {t.requestMessageLabel}
                </label>
                <textarea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={1500}
                  placeholder={t.requestMessagePlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                />
              </div>

              {error && (
                <p className="text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl p-3">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRequestForm(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  {t.closeModal}
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {sending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>{sending ? t.sendingRequest : t.sendRequestBtn}</span>
                </button>
              </div>
            </form>
          )}

          {/* Footer Action */}
          {!showRequestForm && !sentSuccess && !isOwner && (
            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {!currentUser && (
                <p className="text-xs text-slate-500">{t.employerMustLoginHint}</p>
              )}
              {(!currentUser || isEmployer) && (
                <button
                  type="button"
                  onClick={handleActionClick}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-sm font-semibold transition-colors cursor-pointer sm:ms-auto"
                >
                  <Briefcase className="w-4 h-4" />
                  <span>{t.requestWorkOrHireBtn}</span>
                </button>
              )}
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}
