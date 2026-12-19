import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  Bot,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  FileText,
  Layers,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { getTranslations } from '../i18n';
import { analyzeJobMatch, computeQuickMatch } from '../services/aiService';
import {
  addUserSkill,
  buildEmployerRatingMap,
  declineWorkRequest,
  deletePortfolioItem,
  fetchAllEmployerRatings,
  fetchApplicantApplications,
  fetchMyPortfolios,
  fetchOpenJobs,
  fetchSeekerWorkRequests,
  fetchUserAssessments,
  formatFirestoreUserError,
  formatYemeniWhatsAppHref,
  normalizeYemeniPhone,
  removeUserSkill,
  submitEmployerRating,
  submitJobApplication,
  updateUserProfileDetails,
  updateUserSkills,
} from '../services/firestoreService';
import {
  ApplicationStatus,
  AssessmentResult,
  EmployerRating,
  JobApplication,
  JobPosting,
  Language,
  MatchAnalysis,
  PortfolioItem,
  UserProfile,
  WorkMode,
  WorkRequest,
} from '../types';
import { AccountSettingsModal } from './AccountSettingsModal';
import { AssessmentModal } from './AssessmentModal';
import { CvExportModal } from './CvExportModal';
import { DemoBadge } from './DemoBadge';
import { InterviewCoachModal } from './InterviewCoachModal';
import { PublishWorkModal } from './PublishWorkModal';
import { RequestLifecycleStepper } from './RequestLifecycleStepper';
import { WalletPaymentModal } from './WalletPaymentModal';

export type SeekerTab = 'skills' | 'jobs' | 'portfolio' | 'applications';

interface JobSeekerWorkspaceProps {
  lang: Language;
  activeTab: SeekerTab;
  onTabChange: (tab: SeekerTab) => void;
  userProfile: UserProfile;
  onProfileUpdated: (updated: UserProfile) => void;
  onNavigatePath?: (path: string) => void;
  onNotificationsChange?: (count: number) => void;
}

export function JobSeekerWorkspace({
  lang,
  activeTab,
  onTabChange,
  userProfile,
  onProfileUpdated,
  onNavigatePath,
  onNotificationsChange,
}: JobSeekerWorkspaceProps) {
  const t = getTranslations(lang);
  const [newSkill, setNewSkill] = useState('');
  const [savingSkill, setSavingSkill] = useState(false);
  const [skillError, setSkillError] = useState<string | null>(null);

  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [assessments, setAssessments] = useState<AssessmentResult[]>([]);
  const [myPortfolios, setMyPortfolios] = useState<PortfolioItem[]>([]);
  const [workRequests, setWorkRequests] = useState<WorkRequest[]>([]);
  const [employerRatings, setEmployerRatings] = useState<EmployerRating[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | WorkMode>('all');

  const [aiMatches, setAiMatches] = useState<Record<string, MatchAnalysis>>({});
  const [analyzingJobId, setAnalyzingJobId] = useState<string | null>(null);
  const [applyingJobId, setApplyingJobId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [verifyingSkill, setVerifyingSkill] = useState<string | null>(null);
  const [coachJob, setCoachJob] = useState<JobPosting | null>(null);
  const [showPublishWork, setShowPublishWork] = useState(false);
  const [showCvExport, setShowCvExport] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [copiedCertLink, setCopiedCertLink] = useState(false);
  const [payingRequest, setPayingRequest] = useState<WorkRequest | null>(null);
  const [updatingReqId, setUpdatingReqId] = useState<string | null>(null);

  // Employer rating form drafts keyed by requestId
  const [ratingDrafts, setRatingDrafts] = useState<
    Record<string, { rating: number; comment: string }>
  >({});
  const [submittingRatingId, setSubmittingRatingId] = useState<string | null>(null);
  const [ratingError, setRatingError] = useState<string | null>(null);

  // Profile edit state
  const [editingProfile, setEditingProfile] = useState(false);
  const [editName, setEditName] = useState(userProfile.name);
  const [editPhone, setEditPhone] = useState(userProfile.phone || '');
  const [editHeadline, setEditHeadline] = useState(userProfile.headline || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    setEditName(userProfile.name);
    setEditPhone(userProfile.phone || '');
    setEditHeadline(userProfile.headline || '');
  }, [userProfile.name, userProfile.phone, userProfile.headline]);

  const loadWorkspaceData = async () => {
    setLoadingData(true);
    try {
      const [openJobs, myApps, myAssessments, portfolios, incomingReqs, allRatings] =
        await Promise.all([
          fetchOpenJobs(),
          fetchApplicantApplications(userProfile.uid),
          fetchUserAssessments(userProfile.uid),
          fetchMyPortfolios(userProfile.uid),
          fetchSeekerWorkRequests(userProfile.uid),
          fetchAllEmployerRatings().catch(() => []),
        ]);
      setJobs(openJobs);
      setApplications(myApps);
      setAssessments(myAssessments);
      setMyPortfolios(portfolios);
      setWorkRequests(incomingReqs);
      setEmployerRatings(allRatings);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    loadWorkspaceData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile.uid]);

  const verifiedSet = useMemo(
    () => new Set(userProfile.verifiedSkills.map((s) => s.toLowerCase())),
    [userProfile.verifiedSkills],
  );

  const appliedJobIds = useMemo(
    () => new Set(applications.map((a) => a.jobId)),
    [applications],
  );

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newSkill.trim().slice(0, 60);
    if (!cleaned) return;
    if (userProfile.skills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setNewSkill('');
      return;
    }
    if (userProfile.skills.length >= 30) {
      setSkillError(lang === 'ar' ? 'الحد الأقصى 30 مهارة' : 'Maximum 30 skills allowed.');
      return;
    }
    setSavingSkill(true);
    setSkillError(null);
    try {
      const res = await addUserSkill({
        uid: userProfile.uid,
        username: userProfile.username,
        role: userProfile.role,
        name: userProfile.name,
        headline: userProfile.headline,
        skill: cleaned,
        currentSkills: userProfile.skills,
        currentVerifiedSkills: userProfile.verifiedSkills,
      });
      onProfileUpdated({
        ...userProfile,
        skills: res.skills,
        verifiedSkills: res.verifiedSkills,
      });
      setNewSkill('');
    } catch (err) {
      setSkillError(formatFirestoreUserError(err, lang));
    } finally {
      setSavingSkill(false);
    }
  };

  const handleRemoveSkill = async (skillToRemove: string) => {
    setSavingSkill(true);
    setSkillError(null);
    try {
      const res = await removeUserSkill({
        uid: userProfile.uid,
        username: userProfile.username,
        role: userProfile.role,
        name: userProfile.name,
        headline: userProfile.headline,
        skillToRemove,
        currentSkills: userProfile.skills,
        currentVerifiedSkills: userProfile.verifiedSkills,
      });
      onProfileUpdated({
        ...userProfile,
        skills: res.skills,
        verifiedSkills: res.verifiedSkills,
      });
    } catch (err) {
      setSkillError(formatFirestoreUserError(err, lang));
    } finally {
      setSavingSkill(false);
    }
  };

  const handleSkillPassed = async (skill: string, score: number) => {
    const hasSkill = userProfile.skills.some((s) => s.toLowerCase() === skill.toLowerCase());
    const nextSkills = hasSkill ? userProfile.skills : [...userProfile.skills, skill];
    const alreadyVerified = userProfile.verifiedSkills.some(
      (s) => s.toLowerCase() === skill.toLowerCase(),
    );
    const nextVerified = alreadyVerified
      ? userProfile.verifiedSkills
      : [...userProfile.verifiedSkills, skill];

    const res = await updateUserSkills({
      uid: userProfile.uid,
      username: userProfile.username,
      role: userProfile.role,
      name: userProfile.name,
      headline: userProfile.headline,
      skills: nextSkills,
      verifiedSkills: nextVerified,
      skillScoreUpdate: { skill, score },
    });
    onProfileUpdated({
      ...userProfile,
      skills: res.skills,
      verifiedSkills: res.verifiedSkills,
    });
  };

  const handleRunAiMatch = async (job: JobPosting) => {
    setAnalyzingJobId(job.id);
    setActionError(null);
    try {
      const analysis = await analyzeJobMatch({
        jobTitle: job.title,
        jobDescription: job.description,
        requiredSkills: job.requiredSkills,
        candidateVerifiedSkills: userProfile.verifiedSkills,
        candidateAllSkills: userProfile.skills,
        lang,
      });
      setAiMatches((prev) => ({ ...prev, [job.id]: analysis }));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'AI match failed.');
    } finally {
      setAnalyzingJobId(null);
    }
  };

  const handleApply = async (job: JobPosting) => {
    setApplyingJobId(job.id);
    setActionError(null);
    try {
      let analysis = aiMatches[job.id];
      if (!analysis) {
        try {
          analysis = await analyzeJobMatch({
            jobTitle: job.title,
            jobDescription: job.description,
            requiredSkills: job.requiredSkills,
            candidateVerifiedSkills: userProfile.verifiedSkills,
            candidateAllSkills: userProfile.skills,
            lang,
          });
          setAiMatches((prev) => ({ ...prev, [job.id]: analysis }));
        } catch {
          const quick = computeQuickMatch(
            job.requiredSkills,
            userProfile.verifiedSkills,
            userProfile.skills,
          );
          analysis = {
            matchScore: quick.score,
            matchedSkills: [...quick.matchedVerified, ...quick.matchedUnverified],
            missingSkills: quick.missing,
            explanation:
              lang === 'ar'
                ? `تطابق ${quick.matchedVerified.length} مهارة موثقة من أصل ${job.requiredSkills.length} مهارات مطلوبة.`
                : `Matched ${quick.matchedVerified.length} verified skills out of ${job.requiredSkills.length} required skills.`,
          };
        }
      }

      const app = await submitJobApplication({
        job,
        applicant: userProfile,
        matchScore: analysis.matchScore,
        matchExplanation: analysis.explanation,
      });
      setApplications((prev) => [app, ...prev.filter((p) => p.id !== app.id)]);
    } catch (err) {
      setActionError(formatFirestoreUserError(err, lang));
    } finally {
      setApplyingJobId(null);
    }
  };

  const handleDeleteWork = async (portfolioId: string) => {
    await deletePortfolioItem(portfolioId);
    setMyPortfolios((prev) => prev.filter((p) => p.id !== portfolioId));
  };

  const handleDeclineRequest = async (reqId: string) => {
    setUpdatingReqId(reqId);
    try {
      await declineWorkRequest(reqId);
      setWorkRequests((prev) =>
        prev.map((r) => (r.id === reqId ? { ...r, status: 'declined' } : r)),
      );
    } finally {
      setUpdatingReqId(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    setProfileError(null);
    setProfileNotice(null);

    const normalizedPhone = normalizeYemeniPhone(editPhone);
    if (!normalizedPhone) {
      setProfileError(t.errInvalidYemeniPhone);
      return;
    }

    setSavingProfile(true);
    try {
      const updated = await updateUserProfileDetails({
        uid: userProfile.uid,
        username: userProfile.username,
        role: userProfile.role,
        name: editName,
        phone: normalizedPhone,
        headline: editHeadline,
        skills: userProfile.skills,
        verifiedSkills: userProfile.verifiedSkills,
      });
      onProfileUpdated({
        ...userProfile,
        name: updated.name,
        phone: updated.phone,
        headline: updated.headline,
      });
      setEditingProfile(false);
      setProfileNotice(t.profileUpdatedSuccess);
    } catch (err) {
      setProfileError(formatFirestoreUserError(err, lang));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCopyCertificateUrl = () => {
    if (!userProfile.username) return;
    const url = `${window.location.origin}/u/${userProfile.username}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedCertLink(true);
    setTimeout(() => setCopiedCertLink(false), 2000);
  };

  const handleOpenCertificatePage = () => {
    if (!userProfile.username) return;
    const path = `/u/${userProfile.username}`;
    if (onNavigatePath) {
      onNavigatePath(path);
    } else {
      window.history.pushState({}, '', path);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  const handleSubmitEmployerRating = async (req: WorkRequest) => {
    const draft = ratingDrafts[req.id] || { rating: 5, comment: '' };
    setSubmittingRatingId(req.id);
    setRatingError(null);
    try {
      const created = await submitEmployerRating({
        request: req,
        seeker: userProfile,
        rating: draft.rating,
        comment: draft.comment,
      });
      setEmployerRatings((prev) => [created, ...prev.filter((r) => r.id !== created.id)]);
    } catch (err) {
      setRatingError(err instanceof Error ? err.message : 'Failed to submit rating.');
    } finally {
      setSubmittingRatingId(null);
    }
  };

  const employerRatingMap = useMemo(
    () => buildEmployerRatingMap(employerRatings),
    [employerRatings],
  );

  const ratingsByRequestId = useMemo(() => {
    const map: Record<string, EmployerRating> = {};
    for (const r of employerRatings) {
      map[r.requestId] = r;
    }
    return map;
  }, [employerRatings]);

  const pendingActionableCount = useMemo(
    () =>
      workRequests.filter((r) => r.status === 'pending' || r.status === 'payment_rejected').length,
    [workRequests],
  );

  useEffect(() => {
    onNotificationsChange?.(pendingActionableCount);
  }, [pendingActionableCount, onNotificationsChange]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs
      .filter((job) => (modeFilter === 'all' ? true : job.workMode === modeFilter))
      .filter((job) => {
        if (!q) return true;
        return (
          job.title.toLowerCase().includes(q) ||
          job.companyName.toLowerCase().includes(q) ||
          job.requiredSkills.some((s) => s.toLowerCase().includes(q))
        );
      })
      .map((job) => {
        const ai = aiMatches[job.id];
        const quick = computeQuickMatch(
          job.requiredSkills,
          userProfile.verifiedSkills,
          userProfile.skills,
        );
        return {
          job,
          score: ai ? ai.matchScore : quick.score,
          aiAnalysis: ai,
          quick,
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [jobs, searchQuery, modeFilter, aiMatches, userProfile.verifiedSkills, userProfile.skills]);

  const statusLabel = (status: ApplicationStatus) => {
    switch (status) {
      case 'pending':
        return { text: t.statusPending, cls: 'text-slate-600' };
      case 'shortlisted':
        return { text: t.statusShortlisted, cls: 'text-[#38BDF8]' };
      case 'interviewing':
        return { text: t.statusInterviewing, cls: 'text-[#14B8A6]' };
      case 'accepted':
        return { text: t.statusAccepted, cls: 'text-[#10B981]' };
      case 'rejected':
        return { text: t.statusRejected, cls: 'text-rose-600' };
    }
  };

  const workModeLabel = (mode: WorkMode) =>
    mode === 'remote' ? t.remote : mode === 'hybrid' ? t.hybrid : t.onsite;

  return (
    <div className="space-y-6">
      {/* Quick Action Bar + KPI Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 flex-1 w-full">
          <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.statAddedSkills}
            </p>
            <p className="text-2xl font-bold text-[#0F172A] dark:text-white mt-1 font-mono-num">
              {userProfile.skills.length}
            </p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.statVerifiedSkills}
            </p>
            <p className="text-2xl font-bold text-[#10B981] mt-1 font-mono-num">
              {userProfile.verifiedSkills.length}
            </p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.navMyPortfolio}
            </p>
            <p className="text-2xl font-bold text-[#38BDF8] mt-1 font-mono-num">
              {loadingData ? '—' : myPortfolios.length}
            </p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.statApplications}
            </p>
            <p className="text-2xl font-bold text-[#14B8A6] mt-1 font-mono-num">
              {loadingData ? '—' : applications.length}
            </p>
          </div>
        </div>
      </div>

      {/* Responsive 8-Card Action Hub */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              key: 'verified_skills',
              title: lang === 'ar' ? 'ملف المهارات الموثقة' : 'Verified Skills',
              desc: lang === 'ar' ? 'عرض وإدارة مهاراتك' : 'View & manage skills',
              icon: ShieldCheck,
              iconCls: 'bg-teal-50 dark:bg-teal-950/50 text-[#14B8A6]',
              active: activeTab === 'skills',
              onClick: () => onTabChange('skills'),
            },
            {
              key: 'test_skill',
              title: lang === 'ar' ? 'اختبار مهارة جديدة' : 'Verify a New Skill',
              desc: lang === 'ar' ? 'وثّق مهارتك باختبار ذكي' : 'AI micro-assessment',
              icon: Sparkles,
              iconCls: 'bg-sky-50 dark:bg-sky-950/50 text-[#38BDF8]',
              active: false,
              onClick: () => {
                onTabChange('skills');
                window.setTimeout(() => {
                  const el = document.getElementById('add-skill-input');
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    el.focus();
                  }
                }, 80);
              },
            },
            {
              key: 'publish_work',
              title: lang === 'ar' ? 'نشر عمل جديد' : 'Publish New Work',
              desc: lang === 'ar' ? 'أضف مشروعك لمعرض الأعمال' : 'Showcase your project',
              icon: Layers,
              iconCls: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-500',
              active: false,
              onClick: () => setShowPublishWork(true),
            },
            {
              key: 'incoming_requests',
              title: lang === 'ar' ? 'الطلبات الواردة' : 'Incoming Requests',
              desc: lang === 'ar' ? 'عروض العمل والحوالات' : 'Hire offers & payments',
              icon: Bell,
              iconCls: 'bg-amber-50 dark:bg-amber-950/50 text-amber-500',
              active: activeTab === 'portfolio',
              badge: pendingActionableCount > 0 ? pendingActionableCount : undefined,
              onClick: () => onTabChange('portfolio'),
            },
            {
              key: 'interview_coach',
              title: lang === 'ar' ? 'مدرب المقابلات الذكي' : 'AI Interview Coach',
              desc: lang === 'ar' ? 'تدرّب على أسئلة الوظائف' : 'Practice job interviews',
              icon: Bot,
              iconCls: 'bg-violet-50 dark:bg-violet-950/50 text-violet-500',
              active: false,
              onClick: () => {
                const target = filteredJobs[0]?.job || jobs[0];
                if (target) {
                  setCoachJob(target);
                } else {
                  onTabChange('jobs');
                }
              },
            },
            {
              key: 'cv_pdf',
              title: lang === 'ar' ? 'السيرة الذاتية PDF' : 'Export CV PDF',
              desc: lang === 'ar' ? 'تصدير سيرتك بالشارات الموثقة' : 'Download verified resume',
              icon: FileText,
              iconCls: 'bg-emerald-50 dark:bg-emerald-950/50 text-[#10B981]',
              active: false,
              onClick: () => setShowCvExport(true),
            },
            {
              key: 'public_cert',
              title: lang === 'ar' ? 'رابط الشهادة العامة' : 'Public Certificate',
              desc: userProfile.username
                ? lang === 'ar'
                  ? 'افتح صفحتك القابلة للمشاركة'
                  : 'Open shareable profile'
                : lang === 'ar'
                  ? 'انسخ رابط التوثيق العام'
                  : 'Share your certificate',
              icon: Award,
              iconCls: 'bg-cyan-50 dark:bg-cyan-950/50 text-cyan-500',
              active: false,
              onClick: () => {
                if (userProfile.username && onNavigatePath) {
                  handleOpenCertificatePage();
                } else {
                  handleCopyCertificateUrl();
                }
              },
            },
            {
              key: 'account_settings',
              title:
                lang === 'ar' ? 'الإعدادات وتغيير كلمة المرور' : 'Settings & Password',
              desc: lang === 'ar' ? 'بيانات الحساب والأمان' : 'Account & security',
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
                      card.active
                        ? 'bg-[#14B8A6] text-white'
                        : card.iconCls
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  {card.badge !== undefined && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono-num shrink-0">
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

        {/* Quick access switcher for Jobs & My Applications on all screen sizes */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onTabChange('jobs')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'jobs'
                ? 'bg-[#14B8A6] text-white border-[#14B8A6] shadow-sm'
                : 'bg-white dark:bg-[#1E293B] border-slate-200/80 dark:border-slate-800 text-[#0F172A] dark:text-slate-200 hover:border-[#14B8A6]/50'
            }`}
          >
            <Briefcase className="w-4 h-4 shrink-0" />
            <span className="truncate">{t.navJobs}</span>
            {!loadingData && jobs.length > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono-num ${
                  activeTab === 'jobs'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {jobs.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onTabChange('applications')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'applications'
                ? 'bg-[#14B8A6] text-white border-[#14B8A6] shadow-sm'
                : 'bg-white dark:bg-[#1E293B] border-slate-200/80 dark:border-slate-800 text-[#0F172A] dark:text-slate-200 hover:border-[#14B8A6]/50'
            }`}
          >
            <Send className="w-4 h-4 shrink-0" />
            <span className="truncate">{t.navApplications}</span>
            {!loadingData && applications.length > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono-num ${
                  activeTab === 'applications'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {applications.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Pending Work Request Alert Banner */}
      {pendingActionableCount > 0 && activeTab !== 'portfolio' && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-amber-900 dark:text-amber-200">
            <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              {t.pendingRequestsAlert} ({pendingActionableCount})
            </span>
          </div>
          <button
            type="button"
            onClick={() => onTabChange('portfolio')}
            className="px-4 py-1.5 rounded-xl bg-[#0F172A] text-white text-xs font-bold cursor-pointer"
          >
            {t.viewRequestsBtn}
          </button>
        </div>
      )}

      {/* TAB 1: SKILLS & MICRO-ASSESSMENTS */}
      {activeTab === 'skills' && (
        <div className="space-y-6">
          {/* Complete Profile Card with Certificate Share, PDF Export & Edit Mode */}
          <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 sm:p-8">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-teal-50 dark:bg-teal-950/40 text-[#14B8A6] flex items-center justify-center shrink-0">
                  <UserIcon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">
                    {t.profileCardTitle}
                  </h2>
                  {userProfile.username && (
                    <p className="text-xs font-semibold text-[#14B8A6] font-mono-num" dir="ltr">
                      @{userProfile.username}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {userProfile.username && (
                  <>
                    <button
                      type="button"
                      onClick={handleCopyCertificateUrl}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-xs font-bold text-[#0F172A] dark:text-teal-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedCertLink ? (
                        <Check className="w-3.5 h-3.5 text-[#10B981]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[#14B8A6]" />
                      )}
                      <span>{copiedCertLink ? t.linkCopied : t.shareCertificateBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenCertificatePage}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-[#0F172A] dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Award className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>{t.viewCertificateBtn}</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setShowCvExport(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#14B8A6]" />
                  <span>{t.exportCvPdfBtn}</span>
                </button>

                {!editingProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileNotice(null);
                      setProfileError(null);
                      setEditingProfile(true);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-[#0F172A] dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#14B8A6]" />
                    <span>{t.editProfileBtn}</span>
                  </button>
                )}
              </div>
            </div>

            {profileNotice && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[#10B981] text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{profileNotice}</span>
              </div>
            )}

            {profileError && (
              <p className="mb-4 text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl p-3">
                {profileError}
              </p>
            )}

            {!editingProfile ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 p-3.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t.fullNameLabel}</p>
                  <p className="text-sm font-bold text-[#0F172A] dark:text-white mt-0.5 truncate">
                    {userProfile.name}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 p-3.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t.phoneLabel}</p>
                  <p className="text-sm font-bold text-[#0F172A] dark:text-white mt-0.5 font-mono-num flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
                    <span dir="ltr">{userProfile.phone || '—'}</span>
                  </p>
                </div>

                <div className="rounded-xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 p-3.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t.emailLabel}</p>
                  <p className="text-sm font-semibold text-[#0F172A] dark:text-white mt-0.5 truncate flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                    <span className="truncate" dir="ltr">
                      {userProfile.email}
                    </span>
                  </p>
                </div>

                <div className="rounded-xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 p-3.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t.headlineLabel}</p>
                  <p className="text-sm font-medium text-[#0F172A] dark:text-slate-200 mt-0.5 truncate">
                    {userProfile.headline || t.noHeadlineYet}
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                      {t.fullNameLabel}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                      {t.phoneLabel}
                    </label>
                    <input
                      type="tel"
                      required
                      dir="ltr"
                      maxLength={40}
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      placeholder={t.phonePlaceholder}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1">
                    {t.headlineLabel}
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={editHeadline}
                    onChange={(e) => setEditHeadline(e.target.value)}
                    placeholder={t.headlinePlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-5 py-2.5 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {savingProfile ? t.savingProfile : t.saveProfileBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProfile(false);
                      setEditName(userProfile.name);
                      setEditPhone(userProfile.phone || '');
                      setEditHeadline(userProfile.headline || '');
                    }}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {t.cancelEditBtn}
                  </button>
                </div>
              </form>
            )}
          </section>

          <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">
                  {t.skillsTitle}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  {t.skillsSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPublishWork(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Layers className="w-4 h-4 text-[#14B8A6]" />
                <span>{t.publishWorkBtn}</span>
              </button>
            </div>

            <form onSubmit={handleAddSkill} className="flex flex-col sm:flex-row gap-3 mb-6">
              <input
                id="add-skill-input"
                type="text"
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                maxLength={60}
                placeholder={t.addSkillPlaceholder}
                className="flex-1 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
              />
              <button
                type="submit"
                disabled={savingSkill || !newSkill.trim()}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-sm font-semibold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t.addSkillBtn}</span>
              </button>
            </form>

            {skillError && (
              <p className="mb-4 text-sm text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl p-3">
                {skillError}
              </p>
            )}

            {userProfile.skills.length === 0 ? (
              <div className="py-12 px-6 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/50 text-center">
                <ShieldCheck className="w-10 h-10 text-slate-400 mx-auto mb-3" />
                <h3 className="text-base font-bold text-[#0F172A] dark:text-white mb-1">
                  {t.noSkillsTitle}
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  {t.noSkillsDesc}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {userProfile.skills.map((skill) => {
                  const isVerified = verifiedSet.has(skill.toLowerCase());
                  return (
                    <div
                      key={skill}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {isVerified ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-[#10B981] border border-emerald-200 dark:border-emerald-800 text-xs font-semibold shrink-0">
                            <ShieldCheck className="w-4 h-4" />
                            <span>{t.verifiedBadge}</span>
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
                            {t.unverifiedLabel}
                          </span>
                        )}
                        <span className="text-base font-semibold text-[#0F172A] dark:text-white truncate">
                          {skill}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!isVerified ? (
                          <button
                            type="button"
                            onClick={() => setVerifyingSkill(skill)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <ShieldCheck className="w-4 h-4 text-[#14B8A6]" />
                            <span>{t.verifySkillBtn}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setVerifyingSkill(skill)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <span>{t.retryText}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveSkill(skill)}
                          disabled={savingSkill}
                          aria-label={t.removeSkill}
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Assessment History */}
          {assessments.length > 0 && (
            <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6">
              <h3 className="text-base font-bold text-[#0F172A] dark:text-white mb-4">
                {t.recentAssessments}
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {assessments.slice(0, 8).map((item) => (
                  <div key={item.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ShieldCheck
                        className={`w-4 h-4 shrink-0 ${
                          item.passed ? 'text-[#10B981]' : 'text-slate-400'
                        }`}
                      />
                      <span className="font-medium text-[#0F172A] dark:text-white truncate">
                        {item.skill}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 font-mono-num">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {item.correctCount}/{item.totalQuestions}
                      </span>
                      <span
                        className={`font-bold ${
                          item.passed ? 'text-[#10B981]' : 'text-amber-600'
                        }`}
                      >
                        {item.score}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 2: JOB SEARCH & MATCHING */}
      {activeTab === 'jobs' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">{t.jobsTitle}</h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{t.jobsSubtitle}</p>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 self-start">
                {(['all', 'remote', 'hybrid', 'onsite'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setModeFilter(mode)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      modeFilter === mode
                        ? 'bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    {mode === 'all' ? t.allModes : workModeLabel(mode)}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-4" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchJobsPlaceholder}
                className="w-full ps-11 pe-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
              />
            </div>

            {userProfile.verifiedSkills.length === 0 && (
              <p className="mt-3 text-xs text-[#14B8A6] font-medium">{t.verifySkillsTip}</p>
            )}
          </div>

          {actionError && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
              {actionError}
            </div>
          )}

          {loadingData ? (
            <div className="space-y-4">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 p-6 animate-pulse space-y-3"
                >
                  <div className="h-5 w-1/3 bg-slate-100 dark:bg-slate-800 rounded" />
                  <div className="h-4 w-1/4 bg-slate-100 dark:bg-slate-800 rounded" />
                  <div className="h-16 w-full bg-slate-100 dark:bg-slate-800 rounded" />
                </div>
              ))}
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 p-12 text-center">
              <Briefcase className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <h3 className="text-base font-bold text-[#0F172A] dark:text-white mb-1">
                {t.noJobsTitle}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">{t.noJobsDesc}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredJobs.map(({ job, score, aiAnalysis }) => {
                const isApplied = appliedJobIds.has(job.id);
                const isAnalyzing = analyzingJobId === job.id;
                const isApplying = applyingJobId === job.id;
                const empRating = employerRatingMap[job.employerId];
                const missingGapSkills =
                  score < 90
                    ? job.requiredSkills.filter((sk) => !verifiedSet.has(sk.toLowerCase()))
                    : [];

                return (
                  <article
                    key={job.id}
                    className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-bold text-[#0F172A] dark:text-white">
                            {job.title}
                          </h3>
                          <DemoBadge isDemo={job.isDemo} />
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {job.companyName}
                          </span>
                          {empRating && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 font-bold font-mono-num">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                              <span>{empRating.average}</span>
                              <span>({empRating.count})</span>
                            </span>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{job.location}</span>
                          <span aria-hidden="true">·</span>
                          <span>{workModeLabel(job.workMode)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-end">
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {t.matchLabel}
                          </p>
                          <p
                            className={`text-2xl font-extrabold font-mono-num ${
                              score >= 70
                                ? 'text-[#10B981]'
                                : score >= 40
                                  ? 'text-[#38BDF8]'
                                  : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {score}%
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#14B8A6] to-[#38BDF8] transition-all duration-300"
                        style={{ width: `${score}%` }}
                      />
                    </div>

                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                      {job.description}
                    </p>

                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {t.requiredSkillsLabel}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        {job.requiredSkills.map((skill) => {
                          const hasVerified = verifiedSet.has(skill.toLowerCase());
                          return (
                            <span
                              key={skill}
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium border ${
                                hasVerified
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-[#10B981] border-emerald-200 dark:border-emerald-800'
                                  : 'bg-[#F8FAFC] dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {hasVerified && <ShieldCheck className="w-3.5 h-3.5" />}
                              <span>{skill}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {/* Skill Gap Analysis when match < 90% */}
                    {missingGapSkills.length > 0 && (
                      <div className="p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800 space-y-2.5">
                        <div className="flex items-start gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
                          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          <span>{t.skillGapHint}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {missingGapSkills.map((sk) => (
                            <button
                              key={sk}
                              type="button"
                              onClick={() => setVerifyingSkill(sk)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-[#14B8A6]" />
                              <span>
                                {sk} · {t.verifySkillNowBtn}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {aiAnalysis && (
                      <div className="p-4 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800 text-sm text-[#0F172A] dark:text-slate-100">
                        <p className="font-semibold text-xs text-sky-700 dark:text-[#38BDF8] mb-1">
                          {t.matchExplanationLabel}
                        </p>
                        <p className="leading-relaxed">{aiAnalysis.explanation}</p>
                      </div>
                    )}

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleRunAiMatch(job)}
                          disabled={isAnalyzing}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#0F172A] dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {isAnalyzing ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#38BDF8]" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
                          )}
                          <span>{isAnalyzing ? t.analyzingMatch : t.aiMatchBtn}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setCoachJob(job)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Bot className="w-3.5 h-3.5 text-[#38BDF8]" />
                          <span>{t.interviewCoachBtn}</span>
                        </button>
                      </div>

                      {isApplied ? (
                        <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-[#10B981] text-xs font-bold">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{t.appliedBadge}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleApply(job)}
                          disabled={isApplying}
                          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{isApplying ? t.applyingBtn : t.applyBtn}</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MY PORTFOLIO & WORK REQUESTS */}
      {activeTab === 'portfolio' && (
        <div className="space-y-6">
          <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">
                  {t.navMyPortfolio}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  {t.noMyPortfolioDesc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPublishWork(true)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t.publishWorkBtn}</span>
              </button>
            </div>

            {myPortfolios.length === 0 ? (
              <div className="py-12 px-6 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/50 text-center">
                <Layers className="w-10 h-10 text-slate-400 mx-auto mb-3" />
                <h3 className="text-base font-bold text-[#0F172A] dark:text-white mb-1">
                  {t.noPortfolioTitle}
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-4">
                  {t.noMyPortfolioDesc}
                </p>
                <button
                  type="button"
                  onClick={() => setShowPublishWork(true)}
                  className="px-5 py-2.5 rounded-xl bg-[#14B8A6] text-white text-sm font-semibold cursor-pointer"
                >
                  {t.publishWorkBtn}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myPortfolios.map((pf) => (
                  <div
                    key={pf.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/70 p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-[#14B8A6]">{pf.category}</p>
                          <div className="flex flex-wrap items-center gap-2 mt-0.5">
                            <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
                              {pf.title}
                            </h3>
                            <DemoBadge isDemo={pf.isDemo} />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteWork(pf.id)}
                          aria-label={t.removeSkill}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-3">
                        {pf.description}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {pf.skills.map((sk) => (
                          <span
                            key={sk}
                            className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300"
                          >
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-semibold text-[#0F172A] dark:text-white">
                        {pf.ownerName}
                        {pf.ownerPhone || userProfile.phone
                          ? ` · ${pf.ownerPhone || userProfile.phone}`
                          : ''}
                      </span>

                      {pf.projectUrl && (
                        <a
                          href={pf.projectUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-semibold text-[#14B8A6] hover:text-teal-500"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>{t.visitProject}</span>
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Incoming Employer Work & Hire Requests */}
          <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 sm:p-8">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white">
                {t.incomingRequestsTitle}
              </h3>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-bold text-[#0F172A] dark:text-white font-mono-num">
                {workRequests.length}
              </span>
            </div>

            {ratingError && (
              <p className="mb-4 text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl p-3">
                {ratingError}
              </p>
            )}

            {workRequests.length === 0 ? (
              <div className="py-8 px-5 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/50 text-center text-sm text-slate-500 dark:text-slate-400">
                {t.noIncomingRequestsYet}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {workRequests.map((req) => {
                  const existingRating = ratingsByRequestId[req.id];
                  const draft = ratingDrafts[req.id] || { rating: 5, comment: '' };
                  return (
                    <div key={req.id} className="py-5 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-bold text-[#0F172A] dark:text-white text-sm">
                              {req.companyName}
                            </span>
                            <DemoBadge isDemo={req.isDemo} />
                            <span aria-hidden="true">·</span>
                            <span>
                              {req.requestType === 'hire_seeker'
                                ? t.requestTypeHire
                                : t.requestTypeCommission}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-[#14B8A6]">{req.portfolioTitle}</span>
                          </div>
                          {req.message && (
                            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                              {req.message}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-3 text-xs pt-0.5">
                            <span className="font-bold text-[#0F172A] dark:text-white font-mono-num">
                              {t.offeredAmountLabel}: {Number(req.offeredPrice || 0).toLocaleString()}{' '}
                              {t.yerCurrency}
                            </span>
                            {typeof req.platformFeeAmount === 'number' && (
                              <span className="font-semibold text-[#14B8A6] font-mono-num">
                                ({t.platformFeeLabel} {req.platformFeePercent}%:{' '}
                                {req.platformFeeAmount.toLocaleString()} {t.yerCurrency})
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {req.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                disabled={updatingReqId === req.id}
                                onClick={() => setPayingRequest(req)}
                                className="px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                              >
                                {t.acceptAndPayBtn}
                              </button>
                              <button
                                type="button"
                                disabled={updatingReqId === req.id}
                                onClick={() => handleDeclineRequest(req.id)}
                                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                              >
                                {t.declineRequest}
                              </button>
                            </>
                          )}

                          {req.status === 'awaiting_payment_confirmation' && (
                            <span className="px-3 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-bold">
                              {t.reqStatusAwaitingPayment}
                            </span>
                          )}

                          {req.status === 'payment_rejected' && (
                            <button
                              type="button"
                              onClick={() => setPayingRequest(req)}
                              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                            >
                              {t.reuploadReceiptBtn}
                            </button>
                          )}

                          {req.status === 'completed' && (
                            <span className="px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-[#10B981] border border-emerald-200 dark:border-emerald-800 text-xs font-bold">
                              {t.reqStatusCompleted}
                            </span>
                          )}

                          {req.status === 'declined' && (
                            <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                              {t.reqStatusDeclined}
                            </span>
                          )}
                        </div>
                      </div>

                      <RequestLifecycleStepper lang={lang} status={req.status} />

                      {req.status === 'payment_rejected' && req.rejectionReason && (
                        <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl p-3">
                          {req.rejectionReason}
                        </p>
                      )}

                      {req.status === 'completed' && req.employerPhone && (
                        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs text-[#0F172A] dark:text-emerald-100">
                            <Phone className="w-4 h-4 text-[#10B981]" />
                            <span className="font-semibold">{t.directContactUnlocked}</span>
                            <span>{t.employerContactLabel}:</span>
                            <strong className="font-mono-num" dir="ltr">
                              {req.employerPhone}
                            </strong>
                          </div>
                          <div className="flex items-center gap-2">
                            <a
                              href={`tel:${req.employerPhone}`}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#10B981] text-white text-xs font-bold"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>{t.callNow}</span>
                            </a>
                            <a
                              href={formatYemeniWhatsAppHref(req.employerPhone)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-bold"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-[#14B8A6]" />
                              <span>{t.whatsappNow}</span>
                            </a>
                          </div>
                        </div>
                      )}

                      {/* Employer Rating (available once completed) */}
                      {req.status === 'completed' && (
                        <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 space-y-2.5">
                          {existingRating ? (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-xs font-bold text-[#10B981]">
                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                                <span>{t.ratedSuccessBadge}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <Star
                                    key={star}
                                    className={`w-3.5 h-3.5 ${
                                      star <= existingRating.rating
                                        ? 'fill-amber-400 text-amber-500'
                                        : 'text-slate-300 dark:text-slate-600'
                                    }`}
                                  />
                                ))}
                              </div>
                              {existingRating.comment && (
                                <p className="w-full text-xs text-slate-600 dark:text-slate-300 pt-1">
                                  {existingRating.comment}
                                </p>
                              )}
                            </div>
                          ) : (
                            <div className="space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <p className="text-xs font-bold text-[#0F172A] dark:text-white">
                                    {t.rateEmployerTitle}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {t.rateEmployerSubtitle}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1">
                                  {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                      key={star}
                                      type="button"
                                      onClick={() =>
                                        setRatingDrafts((prev) => ({
                                          ...prev,
                                          [req.id]: { ...draft, rating: star },
                                        }))
                                      }
                                      aria-label={`${star} stars`}
                                      className="p-0.5 cursor-pointer"
                                    >
                                      <Star
                                        className={`w-5 h-5 ${
                                          star <= draft.rating
                                            ? 'fill-amber-400 text-amber-500'
                                            : 'text-slate-300 dark:text-slate-600'
                                        }`}
                                      />
                                    </button>
                                  ))}
                                </div>
                              </div>
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text"
                                  maxLength={600}
                                  value={draft.comment}
                                  onChange={(e) =>
                                    setRatingDrafts((prev) => ({
                                      ...prev,
                                      [req.id]: { ...draft, comment: e.target.value },
                                    }))
                                  }
                                  placeholder={t.ratingCommentPlaceholder}
                                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                                />
                                <button
                                  type="button"
                                  disabled={submittingRatingId === req.id}
                                  onClick={() => handleSubmitEmployerRating(req)}
                                  className="px-4 py-2 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-60"
                                >
                                  {t.submitRatingBtn}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: MY APPLICATIONS */}
      {activeTab === 'applications' && (
        <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 sm:p-8">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">{t.myAppsTitle}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{t.myAppsSubtitle}</p>
          </div>

          {applications.length === 0 ? (
            <div className="py-12 px-6 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/50 text-center">
              <Send className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <h3 className="text-base font-bold text-[#0F172A] dark:text-white mb-1">
                {t.noAppsTitle}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-4">
                {t.noAppsDesc}
              </p>
              <button
                type="button"
                onClick={() => onTabChange('jobs')}
                className="px-5 py-2.5 rounded-xl bg-[#14B8A6] text-white text-sm font-semibold cursor-pointer"
              >
                {t.navJobs}
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {applications.map((app) => {
                const st = statusLabel(app.status);
                return (
                  <div
                    key={app.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
                        {app.jobTitle}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {app.matchExplanation}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <span className="text-sm font-bold text-[#0F172A] dark:text-white font-mono-num">
                        {app.matchScore}%
                      </span>
                      <span className={`text-xs font-bold ${st.cls}`}>{st.text}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Modals */}
      {verifyingSkill && (
        <AssessmentModal
          lang={lang}
          userId={userProfile.uid}
          skill={verifyingSkill}
          onClose={() => setVerifyingSkill(null)}
          onPassed={handleSkillPassed}
          onResultSaved={loadWorkspaceData}
        />
      )}

      {coachJob && (
        <InterviewCoachModal
          lang={lang}
          job={coachJob}
          verifiedSkills={userProfile.verifiedSkills}
          onClose={() => setCoachJob(null)}
        />
      )}

      {showPublishWork && (
        <PublishWorkModal
          lang={lang}
          owner={userProfile}
          onClose={() => setShowPublishWork(false)}
          onPublished={(created, updatedPhone) => {
            if (updatedPhone && updatedPhone !== userProfile.phone) {
              onProfileUpdated({ ...userProfile, phone: updatedPhone });
            }
            setMyPortfolios((prev) => [created, ...prev]);
            onTabChange('portfolio');
          }}
        />
      )}

      {payingRequest && (
        <WalletPaymentModal
          lang={lang}
          request={payingRequest}
          seekerPhone={userProfile.phone}
          onClose={() => setPayingRequest(null)}
          onSubmitted={(updated) => {
            setWorkRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
          }}
        />
      )}

      {showCvExport && (
        <CvExportModal
          lang={lang}
          userProfile={userProfile}
          assessments={assessments}
          portfolios={myPortfolios}
          onClose={() => setShowCvExport(false)}
        />
      )}

      {showSettings && (
        <AccountSettingsModal
          lang={lang}
          userProfile={userProfile}
          onClose={() => setShowSettings(false)}
          onProfileUpdated={onProfileUpdated}
        />
      )}
    </div>
  );
}
