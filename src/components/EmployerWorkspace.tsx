import { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Layers,
  Loader2,
  Lock,
  MessageCircle,
  Phone,
  Plus,
  RotateCcw,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import { getTranslations } from '../i18n';
import { analyzeJobMatch, computeQuickMatch, extractSkillsFromJob } from '../services/aiService';
import {
  buildEmployerRatingMap,
  createJobPosting,
  EmployerRatingSummary,
  fetchAllEmployerRatings,
  fetchEmployerApplications,
  fetchEmployerJobs,
  fetchEmployerWorkRequests,
  fetchJobSeekersTalentPool,
  formatYemeniWhatsAppHref,
  toggleJobStatus,
  updateApplicationStatus,
} from '../services/firestoreService';
import {
  ApplicationStatus,
  JobApplication,
  JobPosting,
  Language,
  MatchAnalysis,
  TalentProfile,
  UserProfile,
  WorkMode,
  WorkRequest,
} from '../types';
import { AccountSettingsModal } from './AccountSettingsModal';
import { DemoBadge } from './DemoBadge';
import { PortfolioShowcaseSection } from './PortfolioShowcaseSection';
import { RequestLifecycleStepper } from './RequestLifecycleStepper';

export type EmployerTab = 'jobs' | 'post' | 'talent' | 'showcase';

interface EmployerWorkspaceProps {
  lang: Language;
  activeTab: EmployerTab;
  onTabChange: (tab: EmployerTab) => void;
  userProfile: UserProfile;
  onProfileUpdated?: (updated: UserProfile) => void;
  onNotificationsChange?: (count: number) => void;
}

export function EmployerWorkspace({
  lang,
  activeTab,
  onTabChange,
  userProfile,
  onProfileUpdated,
  onNotificationsChange,
}: EmployerWorkspaceProps) {
  const t = getTranslations(lang);

  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [talentPool, setTalentPool] = useState<TalentProfile[]>([]);
  const [sentRequests, setSentRequests] = useState<WorkRequest[]>([]);
  const [ownRating, setOwnRating] = useState<EmployerRatingSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [showSettings, setShowSettings] = useState(false);

  // Post job form state
  const [title, setTitle] = useState('');
  const [companyName, setCompanyName] = useState(userProfile.companyName || '');
  const [location, setLocation] = useState('');
  const [workMode, setWorkMode] = useState<WorkMode>('remote');
  const [description, setDescription] = useState('');
  const [requiredSkills, setRequiredSkills] = useState<string[]>([]);
  const [manualSkill, setManualSkill] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);

  // Applicants & Talent ranking state
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [aiTalentMatches, setAiTalentMatches] = useState<Record<string, MatchAnalysis>>({});
  const [rankingUid, setRankingUid] = useState<string | null>(null);
  const [talentError, setTalentError] = useState<string | null>(null);
  const [lastFailedTalent, setLastFailedTalent] = useState<TalentProfile | null>(null);
  const [updatingAppId, setUpdatingAppId] = useState<string | null>(null);

  const loadEmployerData = async () => {
    setLoading(true);
    try {
      const [myJobs, myApps, talents, reqs, allRatings] = await Promise.all([
        fetchEmployerJobs(userProfile.uid),
        fetchEmployerApplications(userProfile.uid),
        fetchJobSeekersTalentPool(),
        fetchEmployerWorkRequests(userProfile.uid),
        fetchAllEmployerRatings().catch(() => []),
      ]);
      setJobs(myJobs);
      setApplications(myApps);
      setTalentPool(talents);
      setSentRequests(reqs);
      const ratingMap = buildEmployerRatingMap(allRatings);
      setOwnRating(ratingMap[userProfile.uid] || null);
      if (myJobs.length > 0 && !selectedJobId) {
        setSelectedJobId(myJobs[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployerData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile.uid]);

  const actionableAlertsCount = useMemo(() => {
    const pendingApps = applications.filter((a) => a.status === 'pending').length;
    const completedReqs = sentRequests.filter((r) => r.status === 'completed').length;
    return pendingApps + completedReqs;
  }, [applications, sentRequests]);

  useEffect(() => {
    onNotificationsChange?.(actionableAlertsCount);
  }, [actionableAlertsCount, onNotificationsChange]);

  const handleExtractSkills = async () => {
    if (description.trim().length < 10) {
      setFormError(
        lang === 'ar'
          ? 'يرجى كتابة وصف وظيفي لا يقل عن 10 أحرف لاستخراج المهارات.'
          : 'Please enter a description of at least 10 characters to extract skills.',
      );
      return;
    }
    setExtracting(true);
    setFormError(null);
    try {
      const extracted = await extractSkillsFromJob(title, description, lang);
      const merged = Array.from(new Set([...requiredSkills, ...extracted])).slice(0, 25);
      setRequiredSkills(merged);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to extract skills.');
    } finally {
      setExtracting(false);
    }
  };

  const handleAddManualSkill = () => {
    const cleaned = manualSkill.trim().slice(0, 60);
    if (!cleaned) return;
    if (!requiredSkills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setRequiredSkills((prev) => [...prev, cleaned].slice(0, 25));
    }
    setManualSkill('');
  };

  const handlePublishJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setPublishNotice(null);

    if (title.trim().length < 2 || description.trim().length < 10) {
      setFormError(
        lang === 'ar'
          ? 'يرجى إدخال المسمى الوظيفي والوصف الكامل.'
          : 'Please provide a valid title and job description.',
      );
      return;
    }

    setPublishing(true);
    try {
      let finalSkills = requiredSkills;
      if (finalSkills.length === 0) {
        try {
          finalSkills = await extractSkillsFromJob(title, description, lang);
        } catch {
          finalSkills = [];
        }
      }

      const created = await createJobPosting({
        employerId: userProfile.uid,
        employerName: userProfile.name,
        companyName: companyName.trim() || userProfile.companyName || userProfile.name,
        title: title.trim(),
        description: description.trim(),
        location: location.trim() || (lang === 'ar' ? 'عن بُعد' : 'Remote'),
        workMode,
        requiredSkills: finalSkills,
      });

      setJobs((prev) => [created, ...prev]);
      setSelectedJobId(created.id);
      setTitle('');
      setDescription('');
      setLocation('');
      setRequiredSkills([]);
      setPublishNotice(t.jobPublishedSuccess);
      onTabChange('jobs');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to publish job.');
    } finally {
      setPublishing(false);
    }
  };

  const handleToggleStatus = async (job: JobPosting) => {
    const nextStatus = job.status === 'open' ? 'closed' : 'open';
    await toggleJobStatus(job.id, nextStatus);
    setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: nextStatus } : j)));
  };

  const handleAppStatusChange = async (app: JobApplication, status: ApplicationStatus) => {
    setUpdatingAppId(app.id);
    try {
      await updateApplicationStatus(app.id, status);
      setApplications((prev) => prev.map((a) => (a.id === app.id ? { ...a, status } : a)));
    } finally {
      setUpdatingAppId(null);
    }
  };

  const selectedJob = useMemo(
    () => jobs.find((j) => j.id === selectedJobId) || jobs[0] || null,
    [jobs, selectedJobId],
  );

  const rankedTalent = useMemo(() => {
    if (!selectedJob) return [];
    return talentPool
      .map((talent) => {
        const key = `${selectedJob.id}_${talent.uid}`;
        const ai = aiTalentMatches[key];
        const quick = computeQuickMatch(
          selectedJob.requiredSkills,
          talent.verifiedSkills || [],
          talent.skills || [],
        );
        return {
          talent,
          score: ai ? ai.matchScore : quick.score,
          explanation: ai?.explanation,
          key,
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [talentPool, selectedJob, aiTalentMatches]);

  const handleRankCandidateWithAi = async (talent: TalentProfile) => {
    if (!selectedJob) return;
    const key = `${selectedJob.id}_${talent.uid}`;
    setRankingUid(talent.uid);
    setTalentError(null);
    setLastFailedTalent(null);
    try {
      const res = await analyzeJobMatch({
        jobTitle: selectedJob.title,
        jobDescription: selectedJob.description,
        requiredSkills: selectedJob.requiredSkills,
        candidateVerifiedSkills: talent.verifiedSkills || [],
        candidateAllSkills: talent.skills || [],
        lang,
      });
      setAiTalentMatches((prev) => ({ ...prev, [key]: res }));
    } catch (err) {
      setLastFailedTalent(talent);
      setTalentError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحليل التطابق بالذكاء الاصطناعي. يرجى إعادة المحاولة.'
            : 'Failed to run AI candidate match. Please retry.',
      );
    } finally {
      setRankingUid(null);
    }
  };

  const workModeLabel = (mode: WorkMode) =>
    mode === 'remote' ? t.remote : mode === 'hybrid' ? t.hybrid : t.onsite;

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.navEmployerJobs}
          </p>
          <p className="text-2xl font-bold text-[#0F172A] dark:text-white mt-1 font-mono-num">
            {loading ? '—' : jobs.length}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.openStatus}</p>
          <p className="text-2xl font-bold text-[#14B8A6] mt-1 font-mono-num">
            {loading ? '—' : jobs.filter((j) => j.status === 'open').length}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.applicantsCount}
          </p>
          <p className="text-2xl font-bold text-[#38BDF8] mt-1 font-mono-num">
            {loading ? '—' : applications.length}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.navTalentPool}
          </p>
          <p className="text-2xl font-bold text-[#10B981] mt-1 font-mono-num">
            {loading ? '—' : talentPool.length}
          </p>
        </div>
        <div className="col-span-2 lg:col-span-1 rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.employerRatingAvgLabel}
          </p>
          <div className="flex items-center gap-1.5 mt-1">
            <Star className="w-5 h-5 fill-amber-400 text-amber-500 shrink-0" />
            <p className="text-2xl font-bold text-[#0F172A] dark:text-white font-mono-num">
              {ownRating ? ownRating.average : '—'}
            </p>
            {ownRating && (
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                ({ownRating.count} {t.reviewsCountLabel})
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Responsive 6-Card Action Hub */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {[
          {
            key: 'post_job',
            title: lang === 'ar' ? 'نشر وظيفة جديدة' : 'Post a New Job',
            desc:
              lang === 'ar'
                ? 'استخراج المهارات بالذكاء الاصطناعي'
                : 'AI-powered skill extraction',
            icon: Plus,
            iconCls: 'bg-teal-50 dark:bg-teal-950/50 text-[#14B8A6]',
            active: activeTab === 'post',
            onClick: () => onTabChange('post'),
          },
          {
            key: 'published_jobs',
            title: lang === 'ar' ? 'الوظائف المنشورة' : 'Published Jobs',
            desc: lang === 'ar' ? 'إدارة الوظائف والمتقدمين' : 'Manage jobs & applicants',
            icon: Briefcase,
            iconCls: 'bg-sky-50 dark:bg-sky-950/50 text-[#38BDF8]',
            active: activeTab === 'jobs',
            badge: applications.filter((a) => a.status === 'pending').length || undefined,
            onClick: () => onTabChange('jobs'),
          },
          {
            key: 'sent_requests',
            title: lang === 'ar' ? 'طلباتي المرسلة' : 'Sent Requests',
            desc:
              lang === 'ar'
                ? 'تتبع عروض التوظيف والأعمال'
                : 'Track hire & commission offers',
            icon: Send,
            iconCls: 'bg-amber-50 dark:bg-amber-950/50 text-amber-500',
            active: false,
            badge: sentRequests.length > 0 ? sentRequests.length : undefined,
            onClick: () => {
              onTabChange('showcase');
              window.setTimeout(() => {
                document
                  .getElementById('sent-requests-section')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 100);
            },
          },
          {
            key: 'verified_showcase',
            title: lang === 'ar' ? 'معرض الأعمال الموثقة' : 'Verified Showcase',
            desc:
              lang === 'ar'
                ? 'تصفح أعمال المواهب الموثقة'
                : 'Browse verified portfolios',
            icon: Layers,
            iconCls: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-500',
            active: activeTab === 'showcase',
            onClick: () => onTabChange('showcase'),
          },
          {
            key: 'talent_ranking',
            title: lang === 'ar' ? 'تقييم الباحثين' : 'Rank Candidates',
            desc:
              lang === 'ar'
                ? 'ترتيب الكفاءات بالذكاء الاصطناعي'
                : 'AI-ranked verified talent',
            icon: Users,
            iconCls: 'bg-emerald-50 dark:bg-emerald-950/50 text-[#10B981]',
            active: activeTab === 'talent',
            onClick: () => onTabChange('talent'),
          },
          {
            key: 'employer_settings',
            title: lang === 'ar' ? 'الإعدادات' : 'Settings',
            desc: lang === 'ar' ? 'بيانات الشركة والأمان' : 'Company info & security',
            icon: Settings,
            iconCls: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300',
            active: showSettings,
            onClick: () => setShowSettings(true),
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.key}
              type="button"
              onClick={card.onClick}
              className={`relative flex flex-col items-start text-start p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer ${
                card.active
                  ? 'bg-teal-50/70 dark:bg-teal-950/30 border-[#14B8A6] shadow-sm ring-1 ring-[#14B8A6]/30'
                  : 'bg-white dark:bg-[#1E293B] border-slate-200/80 dark:border-slate-800 hover:border-[#14B8A6]/50 hover:shadow-sm'
              }`}
            >
              <div className="w-full flex items-center justify-between gap-2 mb-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    card.active ? 'bg-[#14B8A6] text-white' : card.iconCls
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                {card.badge !== undefined && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-mono-num shrink-0 ${
                      card.key === 'published_jobs'
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-[#0F172A] dark:text-slate-200'
                    }`}
                  >
                    {card.badge}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white leading-snug">
                {card.title}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug line-clamp-2">
                {card.desc}
              </p>
            </button>
          );
        })}
      </div>

      {publishNotice && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[#10B981] text-sm font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{publishNotice}</span>
        </div>
      )}

      {/* TAB 1: POST A JOB */}
      {activeTab === 'post' && (
        <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 sm:p-8">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">{t.postJobTitle}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{t.postJobSubtitle}</p>
          </div>

          <form onSubmit={handlePublishJob} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-1.5">
                  {t.jobTitleLabel}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={140}
                  placeholder={t.jobTitlePlaceholder}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-1.5">
                  {t.companyLabel}
                </label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  maxLength={120}
                  placeholder={t.companyPlaceholder}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-1.5">
                  {t.jobLocationLabel}
                </label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  maxLength={120}
                  placeholder={t.jobLocationPlaceholder}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-1.5">
                  {t.workModeLabel}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['remote', 'hybrid', 'onsite'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setWorkMode(mode)}
                      className={`py-3 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        workMode === mode
                          ? 'border-[#14B8A6] bg-teal-50/60 dark:bg-teal-950/40 text-[#0F172A] dark:text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                      }`}
                    >
                      {workModeLabel(mode)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="text-sm font-medium text-[#0F172A] dark:text-slate-200">
                  {t.jobDescLabel}
                </label>
                <button
                  type="button"
                  onClick={handleExtractSkills}
                  disabled={extracting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {extracting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#38BDF8]" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
                  )}
                  <span>{extracting ? t.extractingSkills : t.extractSkillsBtn}</span>
                </button>
              </div>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={4000}
                placeholder={t.jobDescPlaceholder}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
              />
            </div>

            <div className="space-y-3">
              <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-200">
                {t.requiredSkillsLabel}
              </label>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualSkill}
                  onChange={(e) => setManualSkill(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddManualSkill();
                    }
                  }}
                  maxLength={60}
                  placeholder={t.addRequiredSkillPlaceholder}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
                />
                <button
                  type="button"
                  onClick={handleAddManualSkill}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-[#0F172A] dark:text-slate-200 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.addSkillBtn}</span>
                </button>
              </div>

              {requiredSkills.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {requiredSkills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-[#0F172A] dark:text-teal-200 border border-teal-200 dark:border-teal-800 text-xs font-semibold"
                    >
                      <span>{skill}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setRequiredSkills((prev) => prev.filter((s) => s !== skill))
                        }
                        className="text-slate-500 hover:text-rose-600 cursor-pointer"
                        aria-label={`Remove ${skill}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {formError && (
              <p className="text-sm text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl p-3">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={publishing}
              className="px-6 py-3 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {publishing ? t.publishingJob : t.publishJobBtn}
            </button>
          </form>
        </section>
      )}

      {/* TAB 2: POSTED JOBS & RANKED APPLICANTS */}
      {activeTab === 'jobs' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">
                {t.employerJobsTitle}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                {t.employerJobsSubtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onTabChange('post')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.navPostJob}</span>
            </button>
          </div>

          {loading ? (
            <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 p-8 animate-pulse space-y-3">
              <div className="h-5 w-1/3 bg-slate-100 dark:bg-slate-800 rounded" />
              <div className="h-24 w-full bg-slate-100 dark:bg-slate-800 rounded" />
            </div>
          ) : jobs.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 p-12 text-center">
              <Briefcase className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <h3 className="text-base font-bold text-[#0F172A] dark:text-white mb-1">
                {t.noEmployerJobsTitle}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                {t.noEmployerJobsDesc}
              </p>
              <button
                type="button"
                onClick={() => onTabChange('post')}
                className="px-5 py-2.5 rounded-xl bg-[#14B8A6] text-white text-sm font-semibold cursor-pointer"
              >
                {t.navPostJob}
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {jobs.map((job) => {
                const jobApps = applications
                  .filter((a) => a.jobId === job.id)
                  .sort((a, b) => b.matchScore - a.matchScore);

                return (
                  <div
                    key={job.id}
                    className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 space-y-5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-bold text-[#0F172A] dark:text-white">
                            {job.title}
                          </h3>
                          <DemoBadge isDemo={job.isDemo} />
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
                          <span>{job.companyName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{job.location}</span>
                          <span aria-hidden="true">·</span>
                          <span>{workModeLabel(job.workMode)}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              job.status === 'open'
                                ? 'text-[#10B981]'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {job.status === 'open' ? t.openStatus : t.closedStatus}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">
                            {jobApps.length} {t.applicantsCount}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleStatus(job)}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#0F172A] dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {job.status === 'open' ? t.toggleClose : t.toggleOpen}
                      </button>
                    </div>

                    {job.requiredSkills.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {job.requiredSkills.map((sk) => (
                          <span
                            key={sk}
                            className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300"
                          >
                            {sk}
                          </span>
                        ))}
                      </div>
                    )}

                    <div>
                      <h4 className="text-sm font-bold text-[#0F172A] dark:text-white mb-3">
                        {t.rankedApplicantsTitle}
                      </h4>

                      {jobApps.length === 0 ? (
                        <p className="text-sm text-slate-500 dark:text-slate-400 py-4 px-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60">
                          {t.noApplicantsYet}
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                          {jobApps.map((app) => (
                            <div
                              key={app.id}
                              className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                            >
                              <div className="space-y-2 min-w-0">
                                <div className="flex items-center gap-3">
                                  <span className="text-base font-bold text-[#0F172A] dark:text-white">
                                    {app.applicantName}
                                  </span>
                                  <span className="text-sm font-extrabold text-[#10B981] font-mono-num">
                                    {app.matchScore}%
                                  </span>
                                </div>

                                {app.verifiedSkills.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5">
                                    {app.verifiedSkills.map((vSkill) => (
                                      <span
                                        key={vSkill}
                                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-[#10B981] border border-emerald-200 dark:border-emerald-800 text-xs font-semibold"
                                      >
                                        <ShieldCheck className="w-3.5 h-3.5" />
                                        <span>{vSkill}</span>
                                      </span>
                                    ))}
                                  </div>
                                )}

                                {app.matchExplanation && (
                                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                    {app.matchExplanation}
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <select
                                  value={app.status}
                                  disabled={
                                    updatingAppId === app.id ||
                                    app.status === 'accepted' ||
                                    app.status === 'rejected'
                                  }
                                  onChange={(e) =>
                                    handleAppStatusChange(app, e.target.value as ApplicationStatus)
                                  }
                                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-xs font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] disabled:opacity-60"
                                >
                                  <option value="pending">{t.statusPending}</option>
                                  <option value="shortlisted">{t.statusShortlisted}</option>
                                  <option value="interviewing">{t.statusInterviewing}</option>
                                  <option value="accepted">{t.statusAccepted}</option>
                                  <option value="rejected">{t.statusRejected}</option>
                                </select>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: VERIFIED TALENT POOL */}
      {activeTab === 'talent' && (
        <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">
                {t.talentPoolTitle}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                {t.talentPoolSubtitle}
              </p>
            </div>

            {jobs.length > 0 && (
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {t.selectJobToRank}
                </label>
                <select
                  value={selectedJob?.id || ''}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-xs font-semibold text-[#0F172A] dark:text-white"
                >
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {talentError && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="leading-relaxed">{talentError}</span>
              {lastFailedTalent && (
                <button
                  type="button"
                  onClick={() => handleRankCandidateWithAi(lastFailedTalent)}
                  disabled={rankingUid !== null}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-xs font-semibold shrink-0 disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}</span>
                </button>
              )}
            </div>
          )}

          {talentPool.length === 0 ? (
            <div className="py-12 px-6 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/50 text-center">
              <Users className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <p className="text-sm text-slate-500 dark:text-slate-400">{t.noTalentYet}</p>
            </div>
          ) : !selectedJob ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {talentPool.map((talent) => (
                <div key={talent.uid} className="py-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
                        {talent.name}
                      </h3>
                      <DemoBadge isDemo={talent.isDemo} />
                    </div>
                    <span className="text-xs text-[#10B981] font-semibold font-mono-num">
                      {talent.verifiedSkills?.length || 0} {t.verifiedSkillsCount}
                    </span>
                  </div>
                  {talent.headline && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">{talent.headline}</p>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {(talent.verifiedSkills || []).map((v) => (
                      <span
                        key={v}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-[#10B981] border border-emerald-200 dark:border-emerald-800 text-xs font-semibold"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{v}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {rankedTalent.map(({ talent, score, explanation }) => (
                <div
                  key={talent.uid}
                  className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex items-center gap-3">
                      <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
                        {talent.name}
                      </h3>
                      <DemoBadge isDemo={talent.isDemo} />
                      <span className="text-sm font-extrabold text-[#14B8A6] font-mono-num">
                        {score}%
                      </span>
                    </div>
                    {talent.headline && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {talent.headline}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      {(talent.verifiedSkills || []).map((v) => (
                        <span
                          key={v}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-[#10B981] border border-emerald-200 dark:border-emerald-800 text-xs font-semibold"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>{v}</span>
                        </span>
                      ))}
                    </div>
                    {explanation && (
                      <p className="text-xs text-slate-600 dark:text-slate-200 bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 rounded-xl p-3">
                        {explanation}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRankCandidateWithAi(talent)}
                    disabled={rankingUid === talent.uid}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {rankingUid === talent.uid ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#38BDF8]" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
                    )}
                    <span>{t.rankWithAiBtn}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: PORTFOLIO SHOWCASE & SENT WORK REQUESTS */}
      {activeTab === 'showcase' && (
        <div className="space-y-8">
          <PortfolioShowcaseSection
            lang={lang}
            currentUser={userProfile}
            showSearch
            onRequireEmployerAuth={() => {}}
            onWorkRequestCreated={loadEmployerData}
          />

          <section
            id="sent-requests-section"
            className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 sm:p-8 scroll-mt-24"
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white">
                {t.sentRequestsTitle}
              </h3>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-bold text-[#0F172A] dark:text-white font-mono-num">
                {sentRequests.length}
              </span>
            </div>

            {sentRequests.length === 0 ? (
              <div className="py-8 px-5 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/50 text-center text-sm text-slate-500 dark:text-slate-400">
                {t.noSentRequestsYet}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {sentRequests.map((req) => (
                  <div key={req.id} className="py-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-bold text-[#0F172A] dark:text-white text-sm">
                            {req.seekerName}
                          </span>
                          <DemoBadge isDemo={req.isDemo} />
                          <span aria-hidden="true">·</span>
                          <span>{req.portfolioTitle}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {req.requestType === 'hire_seeker'
                              ? t.requestTypeHire
                              : t.requestTypeCommission}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-bold text-[#0F172A] dark:text-white font-mono-num">
                            {Number(req.offeredPrice || 0).toLocaleString()} {t.yerCurrency}
                          </span>
                        </div>
                        {req.message && (
                          <p className="text-sm text-slate-600 dark:text-slate-300">{req.message}</p>
                        )}
                      </div>
                      <span
                        className={`text-xs font-bold shrink-0 px-3 py-1 rounded-xl border ${
                          req.status === 'completed'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-[#10B981] border-emerald-200 dark:border-emerald-800'
                            : req.status === 'awaiting_payment_confirmation'
                              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                              : req.status === 'declined' || req.status === 'payment_rejected'
                                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                                : 'bg-sky-50 dark:bg-sky-950/40 text-[#38BDF8] border-sky-200 dark:border-sky-800'
                        }`}
                      >
                        {req.status === 'completed'
                          ? t.reqStatusCompleted
                          : req.status === 'awaiting_payment_confirmation'
                            ? t.reqStatusAwaitingPayment
                            : req.status === 'payment_rejected'
                              ? t.reqStatusPaymentRejected
                              : req.status === 'declined'
                                ? t.reqStatusDeclined
                                : t.reqStatusPending}
                      </span>
                    </div>

                    <RequestLifecycleStepper lang={lang} status={req.status} />

                    {req.status === 'completed' && req.seekerPhone ? (
                      <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs text-[#0F172A] dark:text-emerald-100">
                          <Phone className="w-4 h-4 text-[#10B981]" />
                          <span className="font-semibold">{t.directContactUnlocked}</span>
                          <span>{t.seekerContactLabel}:</span>
                          <strong className="font-mono-num" dir="ltr">
                            {req.seekerPhone}
                          </strong>
                        </div>
                        <div className="flex items-center gap-2">
                          <a
                            href={`tel:${req.seekerPhone}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#10B981] text-white text-xs font-bold"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>{t.callNow}</span>
                          </a>
                          <a
                            href={formatYemeniWhatsAppHref(req.seekerPhone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-bold"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-[#14B8A6]" />
                            <span>{t.whatsappNow}</span>
                          </a>
                        </div>
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                        <Lock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        <div className="space-y-0.5">
                          <p className="font-bold text-[#0F172A] dark:text-slate-200">
                            {t.contactHiddenUntilPaid}
                          </p>
                          <p>
                            {req.status === 'awaiting_payment_confirmation'
                              ? t.contactHiddenAwaitingAdminDesc
                              : req.status === 'payment_rejected'
                                ? t.contactHiddenRejectedDesc
                                : req.status === 'declined'
                                  ? t.contactHiddenDeclinedDesc
                                  : t.contactHiddenPendingDesc}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {showSettings && (
        <AccountSettingsModal
          lang={lang}
          userProfile={userProfile}
          onClose={() => setShowSettings(false)}
          onProfileUpdated={(updated) => onProfileUpdated?.(updated)}
        />
      )}
    </div>
  );
}
