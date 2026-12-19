import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { auth, updateCurrentAccountPassword } from '../firebase';
import { getTranslations } from '../i18n';
import {
  formatFirestoreUserError,
  normalizeYemeniPhone,
  updateUserProfileDetails,
} from '../services/firestoreService';
import { Language, UserProfile } from '../types';

interface AccountSettingsModalProps {
  lang: Language;
  userProfile: UserProfile;
  onClose: () => void;
  onProfileUpdated: (updated: UserProfile) => void;
}

export function AccountSettingsModal({
  lang,
  userProfile,
  onClose,
  onProfileUpdated,
}: AccountSettingsModalProps) {
  const t = getTranslations(lang);
  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;
  const isSeeker = userProfile.role === 'job_seeker';

  const [name, setName] = useState(userProfile.name);
  const [phone, setPhone] = useState(userProfile.phone || '');
  const [headline, setHeadline] = useState(userProfile.headline || '');
  const [companyName, setCompanyName] = useState(userProfile.companyName || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const isPasswordAccount = Boolean(
    auth.currentUser?.providerData?.some((p) => p.providerId === 'password'),
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setProfileError(null);
    setProfileNotice(null);

    let normalizedPhone = phone.trim();
    if (normalizedPhone) {
      const valid = normalizeYemeniPhone(normalizedPhone);
      if (!valid) {
        setProfileError(t.errInvalidYemeniPhone);
        return;
      }
      normalizedPhone = valid;
    }

    setSavingProfile(true);
    try {
      const updated = await updateUserProfileDetails({
        uid: userProfile.uid,
        username: userProfile.username,
        role: userProfile.role,
        name,
        phone: normalizedPhone,
        headline,
        companyName: isSeeker ? undefined : companyName,
        skills: userProfile.skills,
        verifiedSkills: userProfile.verifiedSkills,
      });
      onProfileUpdated({
        ...userProfile,
        name: updated.name,
        phone: updated.phone,
        headline: updated.headline,
        ...(updated.companyName !== undefined ? { companyName: updated.companyName } : {}),
      });
      setProfileNotice(
        lang === 'ar' ? 'تم حفظ بيانات الحساب بنجاح.' : 'Account details saved successfully.',
      );
    } catch (err) {
      setProfileError(formatFirestoreUserError(err, lang));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordNotice(null);

    if (newPassword.length < 6) {
      setPasswordError(t.errPasswordShort);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t.errPasswordMismatch);
      return;
    }

    setSavingPassword(true);
    try {
      await updateCurrentAccountPassword(userProfile.email, oldPassword, newPassword);
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordNotice(
        lang === 'ar' ? 'تم تغيير كلمة المرور بنجاح.' : 'Password updated successfully.',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('wrong-password') || msg.includes('invalid-credential')) {
        setPasswordError(
          lang === 'ar'
            ? 'كلمة المرور الحالية غير صحيحة.'
            : 'The current password is incorrect.',
        );
      } else {
        setPasswordError(formatFirestoreUserError(err, lang));
      }
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden my-6">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-[#0F172A] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#14B8A6] hover:bg-teal-500 text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              <BackArrow className="w-4 h-4 shrink-0" />
              <span>{t.backBtn}</span>
            </button>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold truncate">
                {lang === 'ar' ? 'إعدادات الحساب والأمان' : 'Account & Security Settings'}
              </h2>
              <p className="text-xs text-[#38BDF8] truncate" dir="ltr">
                {userProfile.username ? `@${userProfile.username}` : userProfile.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeModal}
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Profile Info Section */}
          <form
            onSubmit={handleSaveProfile}
            className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <UserIcon className="w-5 h-5 text-[#14B8A6] shrink-0" />
              <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-white">
                {lang === 'ar' ? 'البيانات الشخصية' : 'Profile Information'}
              </h3>
            </div>

            {profileNotice && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[#10B981] text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{profileNotice}</span>
              </div>
            )}

            {profileError && (
              <p className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 text-xs font-medium">
                {profileError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                  {t.fullNameLabel}
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                  {t.phoneLabel}
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t.phonePlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                />
              </div>
            </div>

            {isSeeker ? (
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                  {t.headlineLabel}
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder={t.headlinePlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                  {t.companyLabel}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder={t.companyPlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-xs sm:text-sm font-bold disabled:opacity-60 cursor-pointer"
            >
              {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{savingProfile ? t.savingProfile : t.saveProfileBtn}</span>
            </button>
          </form>

          {/* Password Section */}
          <form
            onSubmit={handleChangePassword}
            className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <KeyRound className="w-5 h-5 text-[#38BDF8] shrink-0" />
              <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-white">
                {lang === 'ar' ? 'تغيير كلمة المرور' : 'Change Password'}
              </h3>
            </div>

            {!isPasswordAccount ? (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
                <span>
                  {lang === 'ar'
                    ? 'تم تسجيل دخولك عبر حساب Google، لذلك تتم إدارة كلمة المرور مباشرة من إعدادات حساب Google الخاص بك.'
                    : 'You signed in using Google. Your password is managed directly in your Google Account settings.'}
                </span>
              </div>
            ) : (
              <>
                {passwordNotice && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[#10B981] text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{passwordNotice}</span>
                  </div>
                )}

                {passwordError && (
                  <p className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 text-xs font-medium">
                    {passwordError}
                  </p>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                    {lang === 'ar' ? 'كلمة المرور الحالية' : 'Current Password'}
                  </label>
                  <input
                    type="password"
                    required
                    dir="ltr"
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                      {lang === 'ar' ? 'كلمة المرور الجديدة' : 'New Password'}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      dir="ltr"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                      {t.confirmPasswordLabel}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      dir="ltr"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingPassword}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs sm:text-sm font-bold disabled:opacity-60 cursor-pointer"
                >
                  {savingPassword && <Loader2 className="w-4 h-4 animate-spin text-[#38BDF8]" />}
                  <span>{lang === 'ar' ? 'تحديث كلمة المرور' : 'Update Password'}</span>
                </button>
              </>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
