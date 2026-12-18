import { useState } from 'react';
import { ArrowLeft, ArrowRight, Briefcase, CheckCircle2, Phone, UserCheck } from 'lucide-react';
import { getTranslations } from '../i18n';
import { normalizeYemeniPhone } from '../services/firestoreService';
import { Language, UserRole } from '../types';
import { BrandLogo } from './BrandLogo';

interface RoleSelectionModalProps {
  lang: Language;
  userName: string;
  userEmail: string;
  onNavigateBack?: () => void;
  onSelectRole: (params: {
    role: UserRole;
    phone: string;
    headline: string;
    companyName: string;
  }) => Promise<void>;
}

export function RoleSelectionModal({
  lang,
  userName,
  userEmail,
  onNavigateBack,
  onSelectRole,
}: RoleSelectionModalProps) {
  const t = getTranslations(lang);
  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;
  const [selectedRole, setSelectedRole] = useState<UserRole>('job_seeker');
  const [phone, setPhone] = useState('');
  const [headline, setHeadline] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const validPhone = normalizeYemeniPhone(phone);
    if (!validPhone) {
      setError(t.errInvalidYemeniPhone);
      return;
    }
    setSubmitting(true);
    try {
      await onSelectRole({
        role: selectedRole,
        phone: validPhone,
        headline: headline.trim(),
        companyName: companyName.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save role');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] flex items-center justify-center p-6">
      <div className="max-w-2xl w-full rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 shadow-sm p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-6 border-b border-slate-200/80 dark:border-slate-700">
          <div className="flex items-center gap-3">
            {onNavigateBack && (
              <button
                type="button"
                onClick={onNavigateBack}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <BackArrow className="w-4 h-4 shrink-0" />
                <span>{t.backBtn}</span>
              </button>
            )}
            <BrandLogo compactMobile />
          </div>
          <div className="text-end">
            <p className="text-sm font-semibold text-[#0F172A] dark:text-white">{userName}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{userEmail}</p>
          </div>
        </div>

        <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white mb-2">{t.chooseRoleTitle}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">{t.chooseRoleSubtitle}</p>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setSelectedRole('job_seeker')}
              className={`text-start p-5 rounded-2xl border-2 transition-all cursor-pointer ${
                selectedRole === 'job_seeker'
                  ? 'border-[#14B8A6] bg-teal-50/40 dark:bg-teal-950/30'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="w-10 h-10 rounded-xl bg-[#0F172A] text-[#38BDF8] flex items-center justify-center">
                  <UserCheck className="w-5 h-5" />
                </span>
                {selectedRole === 'job_seeker' && (
                  <CheckCircle2 className="w-5 h-5 text-[#14B8A6]" />
                )}
              </div>
              <h2 className="text-base font-bold text-[#0F172A] dark:text-white">{t.roleSeekerTitle}</h2>
              <p className="text-xs font-medium text-[#14B8A6] mb-2">{t.roleSeekerSubtitle}</p>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{t.roleSeekerDesc}</p>
            </button>

            <button
              type="button"
              onClick={() => setSelectedRole('employer')}
              className={`text-start p-5 rounded-2xl border-2 transition-all cursor-pointer ${
                selectedRole === 'employer'
                  ? 'border-[#14B8A6] bg-teal-50/40 dark:bg-teal-950/30'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="w-10 h-10 rounded-xl bg-[#0F172A] text-[#14B8A6] flex items-center justify-center">
                  <Briefcase className="w-5 h-5" />
                </span>
                {selectedRole === 'employer' && (
                  <CheckCircle2 className="w-5 h-5 text-[#14B8A6]" />
                )}
              </div>
              <h2 className="text-base font-bold text-[#0F172A] dark:text-white">{t.roleEmployerTitle}</h2>
              <p className="text-xs font-medium text-[#14B8A6] mb-2">{t.roleEmployerSubtitle}</p>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{t.roleEmployerDesc}</p>
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-2">
              {t.phoneLabel}
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={40}
                dir="ltr"
                placeholder={t.phonePlaceholder}
                className="w-full ps-10 pe-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900 font-mono-num"
              />
            </div>
          </div>

          {selectedRole === 'job_seeker' ? (
            <div>
              <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-2">
                {t.headlineLabel}
              </label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                maxLength={160}
                placeholder={t.headlinePlaceholder}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
              />
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-2">
                {t.companyLabel}
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                maxLength={120}
                required
                placeholder={t.companyPlaceholder}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
              />
            </div>
          )}

          {error && (
            <p className="text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-3">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-6 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white font-semibold text-sm transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting ? t.savingProfile : t.continueToDashboard}
          </button>
        </form>
      </div>
    </div>
  );
}
