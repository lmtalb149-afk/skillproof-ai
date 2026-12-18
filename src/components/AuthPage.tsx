import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Globe,
  Loader2,
  Lock,
  Mail,
  Moon,
  Phone,
  Sun,
  User,
  UserCheck,
} from 'lucide-react';
import { getTranslations } from '../i18n';
import {
  isValidUsernameFormat,
  loginWithUsernameOrEmail,
  normalizeYemeniPhone,
  registerUserWithEmailPassword,
} from '../services/firestoreService';
import { Language, ThemeMode, UserProfile, UserRole } from '../types';
import { BrandLogo } from './BrandLogo';

interface AuthPageProps {
  lang: Language;
  theme?: ThemeMode;
  initialTab?: 'signin' | 'signup';
  initialRole?: UserRole;
  onToggleLang: () => void;
  onToggleTheme?: () => void;
  onNavigateHome: () => void;
  onGoogleAuth: (params: {
    role: UserRole;
    headline: string;
    companyName: string;
  }) => Promise<void>;
  onCredentialsSuccess: (profile?: UserProfile) => void;
  isSigningIn: boolean;
  authError: string | null;
}

export function AuthPage({
  lang,
  theme = 'light',
  initialTab = 'signin',
  initialRole = 'job_seeker',
  onToggleLang,
  onToggleTheme,
  onNavigateHome,
  onGoogleAuth,
  onCredentialsSuccess,
  isSigningIn,
  authError,
}: AuthPageProps) {
  const t = getTranslations(lang);
  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>(initialTab);
  const [selectedRole, setSelectedRole] = useState<UserRole>(initialRole);

  // Sign-In fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Sign-Up fields
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [headline, setHeadline] = useState('');
  const [companyName, setCompanyName] = useState('');

  const [submittingCreds, setSubmittingCreds] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;
  const combinedError = localError || authError;

  const mapAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('INVALID_USERNAME_FORMAT')) return t.errInvalidUsername;
    if (msg.includes('USERNAME_TAKEN')) return t.errUsernameTaken;
    if (
      msg.includes('USER_NOT_FOUND') ||
      msg.includes('auth/invalid-credential') ||
      msg.includes('auth/wrong-password') ||
      msg.includes('auth/user-not-found')
    ) {
      return t.errUserNotFound;
    }
    if (msg.includes('auth/email-already-in-use')) {
      return lang === 'ar'
        ? 'البريد الإلكتروني مسجّل مسبقاً، يرجى تسجيل الدخول.'
        : 'This email is already registered. Please sign in.';
    }
    if (msg.includes('auth/weak-password')) return t.errPasswordShort;
    if (msg.includes('auth/unauthorized-domain')) return t.errUnauthorizedDomain;
    return msg;
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!loginIdentifier.trim() || !loginPassword) return;
    setSubmittingCreds(true);
    try {
      await loginWithUsernameOrEmail(loginIdentifier, loginPassword);
      onCredentialsSuccess();
    } catch (err) {
      setLocalError(mapAuthError(err));
    } finally {
      setSubmittingCreds(false);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!isValidUsernameFormat(username)) {
      setLocalError(t.errInvalidUsername);
      return;
    }
    const cleanPhone = normalizeYemeniPhone(phone);
    if (!cleanPhone) {
      setLocalError(t.errInvalidYemeniPhone);
      return;
    }
    if (password.length < 6) {
      setLocalError(t.errPasswordShort);
      return;
    }
    if (password !== confirmPassword) {
      setLocalError(t.errPasswordMismatch);
      return;
    }

    setSubmittingCreds(true);
    try {
      const profile = await registerUserWithEmailPassword({
        name: fullName.trim(),
        username: username.trim(),
        email: email.trim(),
        phone: cleanPhone,
        password,
        role: selectedRole,
        headline: headline.trim(),
        companyName: companyName.trim(),
      });
      onCredentialsSuccess(profile);
    } catch (err) {
      setLocalError(mapAuthError(err));
    } finally {
      setSubmittingCreds(false);
    }
  };

  const handleGoogleClick = () => {
    setLocalError(null);
    onGoogleAuth({
      role: selectedRole,
      headline: headline.trim(),
      companyName: companyName.trim(),
    });
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#F8FAFC] dark:bg-[#0B1120] flex flex-col">
      {/* Sticky Top Bar */}
      <header className="w-full max-w-full bg-white dark:bg-[#1E293B] border-b border-slate-200/80 dark:border-slate-800 sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs sm:text-sm font-bold shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BackArrow className="w-4 h-4 text-[#14B8A6] shrink-0" />
            <span>{t.backBtn}</span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? t.lightModeLabel : t.darkModeLabel}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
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
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-[#0F172A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-4 h-4 text-[#14B8A6] shrink-0" />
              <span>{t.langSwitch}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered Auth Container */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8 pb-24 sm:pb-24">
        <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-6">
          {/* Logo & Brand at Top */}
          <div className="flex flex-col items-center text-center pb-5 border-b border-slate-100 dark:border-slate-800">
            <BrandLogo size="lg" showSubtitle subtitleText={t.brandSubtitle} />
          </div>

          {/* Sign In / Create Account Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setActiveTab('signin');
                setLocalError(null);
              }}
              className={`py-2.5 px-3 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                activeTab === 'signin'
                  ? 'bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              {t.authTabSignIn}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('signup');
                setLocalError(null);
              }}
              className={`py-2.5 px-3 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                activeTab === 'signup'
                  ? 'bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              {t.authTabSignUp}
            </button>
          </div>

          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] dark:text-white">
              {activeTab === 'signin' ? t.authSignInTitle : t.authSignUpTitle}
            </h1>
          </div>

          {activeTab === 'signin' ? (
            <form onSubmit={handleSignInSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                  {t.usernameOrEmailLabel}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
                  <input
                    type="text"
                    required
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder={t.usernameOrEmailPlaceholder}
                    dir="ltr"
                    className="w-full ps-10 pe-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                  {t.passwordLabel}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder={t.passwordPlaceholder}
                    dir="ltr"
                    className="w-full ps-10 pe-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
                  />
                </div>
              </div>

              {combinedError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                  {combinedError}
                </div>
              )}

              <button
                type="submit"
                disabled={submittingCreds || isSigningIn}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-sm sm:text-base font-bold transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submittingCreds && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{submittingCreds ? t.signingIn : t.signInWithCredentialsBtn}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignUpSubmit} className="space-y-4">
              {/* Role Selection */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                  {t.authSelectRoleLabel}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedRole('job_seeker')}
                    className={`text-start p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${
                      selectedRole === 'job_seeker'
                        ? 'border-[#14B8A6] bg-teal-50/50 dark:bg-teal-950/30'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="w-8 h-8 rounded-xl bg-[#14B8A6] text-white flex items-center justify-center">
                        <UserCheck className="w-4 h-4" />
                      </span>
                      {selectedRole === 'job_seeker' && (
                        <CheckCircle2 className="w-4 h-4 text-[#14B8A6]" />
                      )}
                    </div>
                    <p className="text-sm font-bold text-[#0F172A] dark:text-white">
                      {t.roleSeekerTitle}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t.roleSeekerSubtitle}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedRole('employer')}
                    className={`text-start p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${
                      selectedRole === 'employer'
                        ? 'border-[#0F172A] dark:border-[#38BDF8] bg-slate-50 dark:bg-sky-950/30'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="w-8 h-8 rounded-xl bg-[#0F172A] text-[#38BDF8] flex items-center justify-center">
                        <Briefcase className="w-4 h-4" />
                      </span>
                      {selectedRole === 'employer' && (
                        <CheckCircle2 className="w-4 h-4 text-[#0F172A] dark:text-[#38BDF8]" />
                      )}
                    </div>
                    <p className="text-sm font-bold text-[#0F172A] dark:text-white">
                      {t.roleEmployerTitle}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t.roleEmployerSubtitle}
                    </p>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                    {t.fullNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    maxLength={100}
                    placeholder={t.fullNamePlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                    {t.usernameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    maxLength={60}
                    dir="ltr"
                    placeholder={t.usernamePlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                    {t.emailLabel}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      maxLength={200}
                      dir="ltr"
                      placeholder={t.emailPlaceholder}
                      className="w-full ps-9 pe-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                    {t.phoneLabel}
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      maxLength={40}
                      dir="ltr"
                      placeholder={t.phonePlaceholder}
                      className="w-full ps-9 pe-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900 font-mono-num"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                    {t.passwordLabel}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    dir="ltr"
                    placeholder={t.passwordPlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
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
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    dir="ltr"
                    placeholder={t.confirmPasswordPlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
                  />
                </div>
              </div>

              {selectedRole === 'job_seeker' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.headlineLabel}
                  </label>
                  <input
                    type="text"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    maxLength={160}
                    placeholder={t.headlinePlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.companyLabel}
                  </label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    maxLength={120}
                    placeholder={t.companyPlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
                  />
                </div>
              )}

              {combinedError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                  {combinedError}
                </div>
              )}

              <button
                type="submit"
                disabled={submittingCreds || isSigningIn}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-sm sm:text-base font-bold transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submittingCreds && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{t.createAccountBtn}</span>
              </button>
            </form>
          )}

          {/* Divider + Secondary Google Sign-In */}
          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-slate-200" />
            <span className="px-3 text-xs text-slate-400">{t.orContinueWithGoogle}</span>
            <div className="flex-1 border-t border-slate-200" />
          </div>

          <button
            type="button"
            onClick={handleGoogleClick}
            disabled={isSigningIn || submittingCreds}
            className="w-full inline-flex items-center justify-center gap-3 px-6 py-3 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-sm font-bold transition-colors disabled:opacity-60 cursor-pointer"
          >
            {isSigningIn ? (
              <Loader2 className="w-5 h-5 animate-spin text-[#38BDF8]" />
            ) : (
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
                />
              </svg>
            )}
            <span>{isSigningIn ? t.signingIn : t.signInGoogle}</span>
          </button>
        </div>
      </main>
    </div>
  );
}
