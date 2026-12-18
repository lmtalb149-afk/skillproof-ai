import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { getTranslations } from '../i18n';
import { JobPosting, Language, PortfolioItem, ThemeMode, UserProfile, WorkRequest } from '../types';

interface AdminChartsProps {
  lang: Language;
  theme?: ThemeMode;
  users: UserProfile[];
  jobs: JobPosting[];
  portfolios: PortfolioItem[];
  workRequests: WorkRequest[];
}

function getTimestampMillis(ts: unknown): number {
  if (!ts) return 0;
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'seconds' in ts &&
    typeof (ts as { seconds: number }).seconds === 'number'
  ) {
    return (ts as { seconds: number }).seconds * 1000;
  }
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export function AdminCharts({
  lang,
  theme = 'light',
  users,
  jobs,
  portfolios,
  workRequests,
}: AdminChartsProps) {
  const t = getTranslations(lang);
  const isDark = theme === 'dark';

  const axisColor = isDark ? '#94A3B8' : '#475569';
  const gridColor = isDark ? '#334155' : '#E2E8F0';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    borderRadius: '12px',
    color: isDark ? '#F8FAFC' : '#0F172A',
    fontSize: '12px',
    fontWeight: 600,
    boxShadow: '0 8px 24px rgba(15, 23, 42, 0.14)',
  };

  const userChartData = useMemo(() => {
    const seekers = users.filter((u) => u.role === 'job_seeker').length;
    const employers = users.filter((u) => u.role === 'employer').length;
    return [
      { name: t.statSeekers, count: seekers, fill: '#14B8A6' },
      { name: t.statEmployers, count: employers, fill: '#38BDF8' },
    ];
  }, [users, t.statSeekers, t.statEmployers]);

  const requestStatusData = useMemo(() => {
    const pending = workRequests.filter((r) => r.status === 'pending').length;
    const awaiting = workRequests.filter((r) => r.status === 'awaiting_payment_confirmation').length;
    const completed = workRequests.filter((r) => r.status === 'completed').length;
    const rejected = workRequests.filter(
      (r) => r.status === 'declined' || r.status === 'payment_rejected',
    ).length;

    return [
      { name: t.chartLabelPending, value: pending, color: '#38BDF8' },
      { name: t.chartLabelAwaitingPayment, value: awaiting, color: isDark ? '#94A3B8' : '#0F172A' },
      { name: t.chartLabelCompleted, value: completed, color: '#14B8A6' },
      { name: t.chartLabelRejected, value: rejected, color: '#F43F5E' },
    ].filter((item) => item.value > 0);
  }, [
    workRequests,
    isDark,
    t.chartLabelPending,
    t.chartLabelAwaitingPayment,
    t.chartLabelCompleted,
    t.chartLabelRejected,
  ]);

  const contentGrowthData = useMemo(() => {
    const buckets = new Map<string, { label: string; sortKey: number; portfolios: number; jobs: number }>();
    const formatter = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-YE' : 'en-US', {
      month: 'short',
      year: 'numeric',
    });

    const addItem = (ts: unknown, field: 'portfolios' | 'jobs') => {
      const ms = getTimestampMillis(ts);
      const date = ms > 0 ? new Date(ms) : new Date();
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const sortKey = date.getFullYear() * 100 + (date.getMonth() + 1);
      const existing = buckets.get(key) || {
        label: formatter.format(date),
        sortKey,
        portfolios: 0,
        jobs: 0,
      };
      existing[field] += 1;
      buckets.set(key, existing);
    };

    portfolios.forEach((p) => addItem(p.createdAt, 'portfolios'));
    jobs.forEach((j) => addItem(j.createdAt, 'jobs'));

    const sorted = Array.from(buckets.values()).sort((a, b) => a.sortKey - b.sortKey);
    let runningPortfolios = 0;
    let runningJobs = 0;
    return sorted.map((entry) => {
      runningPortfolios += entry.portfolios;
      runningJobs += entry.jobs;
      return {
        name: entry.label,
        [t.chartSeriesPortfolios]: runningPortfolios,
        [t.chartSeriesJobs]: runningJobs,
      };
    });
  }, [portfolios, jobs, lang, t.chartSeriesPortfolios, t.chartSeriesJobs]);

  const hasUsers = users.length > 0;
  const hasRequests = requestStatusData.length > 0;
  const hasGrowth = contentGrowthData.length > 0;

  return (
    <section className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 space-y-6">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-[#14B8A6]" />
          <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">{t.adminChartsTitle}</h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
          {t.adminChartsSubtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bar Chart: Users (Seekers vs Employers) */}
        <div className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
              {t.chartUsersTitle}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.chartUsersSubtitle}</p>
          </div>
          {!hasUsers ? (
            <div className="h-60 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              {t.chartNoData}
            </div>
          ) : (
            <div className="h-60 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={userChartData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: axisColor, fontSize: 12, fontWeight: 600 }}
                    axisLine={{ stroke: gridColor }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: axisColor, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar
                    dataKey="count"
                    name={t.chartSeriesCount}
                    radius={[10, 10, 0, 0]}
                    maxBarSize={72}
                  >
                    {userChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Donut/Pie Chart: Work Request Statuses */}
        <div className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
              {t.chartRequestsTitle}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.chartRequestsSubtitle}</p>
          </div>
          {!hasRequests ? (
            <div className="h-60 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              {t.chartNoData}
            </div>
          ) : (
            <div className="h-60 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={requestStatusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {requestStatusData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend
                    wrapperStyle={{ fontSize: '12px', color: axisColor, paddingTop: '8px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Full-Width Grouped Bar Chart: Growth of Published Works & Jobs */}
        <div className="lg:col-span-2 rounded-2xl bg-[#F8FAFC] dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
              {t.chartGrowthTitle}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.chartGrowthSubtitle}</p>
          </div>
          {!hasGrowth ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              {t.chartNoData}
            </div>
          ) : (
            <div className="h-64 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={contentGrowthData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: axisColor, fontSize: 12, fontWeight: 600 }}
                    axisLine={{ stroke: gridColor }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: axisColor, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '12px', color: axisColor, paddingTop: '8px' }} />
                  <Bar
                    dataKey={t.chartSeriesPortfolios}
                    fill="#14B8A6"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={56}
                  />
                  <Bar
                    dataKey={t.chartSeriesJobs}
                    fill="#38BDF8"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={56}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
