import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Award, Bot, Loader2, RotateCcw, Send, User, X } from 'lucide-react';
import { getTranslations } from '../i18n';
import { sendInterviewTurn } from '../services/aiService';
import { InterviewEvaluation, InterviewMessage, JobPosting, Language } from '../types';

interface InterviewCoachModalProps {
  lang: Language;
  job: JobPosting;
  verifiedSkills: string[];
  onClose: () => void;
}

export function InterviewCoachModal({
  lang,
  job,
  verifiedSkills,
  onClose,
}: InterviewCoachModalProps) {
  const t = getTranslations(lang);
  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;
  const [messages, setMessages] = useState<InterviewMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [questionNum, setQuestionNum] = useState(1);
  const [totalQuestions, setTotalQuestions] = useState(4);
  const [isComplete, setIsComplete] = useState(false);
  const [evaluation, setEvaluation] = useState<InterviewEvaluation | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const startSession = async () => {
    setLoading(true);
    setError(null);
    setMessages([]);
    setIsComplete(false);
    setEvaluation(null);
    setQuestionNum(1);
    try {
      const res = await sendInterviewTurn({
        jobTitle: job.title,
        jobDescription: job.description,
        requiredSkills: job.requiredSkills,
        verifiedSkills,
        messages: [],
        lang,
      });
      setMessages([{ role: 'assistant', content: res.reply }]);
      setQuestionNum(res.questionNumber);
      setTotalQuestions(res.totalQuestions);
      setIsComplete(res.isComplete);
      if (res.evaluation) setEvaluation(res.evaluation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start AI interview session.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    startSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job.id, lang]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, evaluation, loading]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading || isComplete) return;

    const updatedMessages: InterviewMessage[] = [...messages, { role: 'user', content: trimmed }];
    setMessages(updatedMessages);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const res = await sendInterviewTurn({
        jobTitle: job.title,
        jobDescription: job.description,
        requiredSkills: job.requiredSkills,
        verifiedSkills,
        messages: updatedMessages,
        lang,
      });
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply }]);
      setQuestionNum(res.questionNumber);
      setTotalQuestions(res.totalQuestions);
      setIsComplete(res.isComplete);
      if (res.evaluation) setEvaluation(res.evaluation);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر تقييم إجابتك. يرجى الضغط على "إعادة المحاولة".'
            : 'Failed to evaluate your response. Please click Retry.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRetry = async () => {
    if (messages.length === 0) {
      await startSession();
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await sendInterviewTurn({
        jobTitle: job.title,
        jobDescription: job.description,
        requiredSkills: job.requiredSkills,
        verifiedSkills,
        messages,
        lang,
      });
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply }]);
      setQuestionNum(res.questionNumber);
      setTotalQuestions(res.totalQuestions);
      setIsComplete(res.isComplete);
      if (res.evaluation) setEvaluation(res.evaluation);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر الاتصال بالمدرب الذكي. يرجى الضغط على "إعادة المحاولة".'
            : 'Could not reach the AI coach. Please click Retry.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-3xl h-[85vh] max-h-[760px] rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 shadow-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-[#0F172A] text-white flex items-center justify-between gap-3 shrink-0">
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
              <div className="flex items-center gap-2 text-xs text-[#38BDF8] font-medium">
                <Bot className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.interviewTitle}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num shrink-0">
                  {t.interviewProgress} {questionNum}/{totalQuestions}
                </span>
              </div>
              <h2 className="text-sm sm:text-lg font-bold truncate mt-0.5">
                {job.title} — {job.companyName}
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={startSession}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.restartInterview}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.closeModal}
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Chat Transcript */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-[#F8FAFC] dark:bg-[#0B1120]">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-3 ${
                msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  msg.role === 'user'
                    ? 'bg-[#14B8A6] text-white'
                    : 'bg-[#0F172A] text-[#38BDF8]'
                }`}
              >
                {msg.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-slate-100 shadow-xs'
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
              <div className="w-8 h-8 rounded-xl bg-[#0F172A] text-[#38BDF8] flex items-center justify-center">
                <Loader2 className="w-4 h-4 animate-spin" />
              </div>
              <span>{t.coachThinking}</span>
            </div>
          )}

          {error && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="leading-relaxed">{error}</span>
              <button
                type="button"
                onClick={handleRetry}
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-xs font-semibold shrink-0 disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}</span>
              </button>
            </div>
          )}

          {isComplete && evaluation && (
            <div className="rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 shadow-sm p-6 space-y-5 mt-4">
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <Award className="w-6 h-6 text-[#14B8A6]" />
                  <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
                    {t.finalEvalTitle}
                  </h3>
                </div>
                <div className="text-end">
                  <span className="text-xs text-slate-500 dark:text-slate-400 block">
                    {t.overallScore}
                  </span>
                  <span className="text-2xl font-extrabold text-[#10B981] font-mono-num">
                    {evaluation.score}%
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <h4 className="text-sm font-bold text-[#10B981] mb-2">{t.strengthsTitle}</h4>
                  <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc ps-5">
                    {evaluation.strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[#38BDF8] mb-2">{t.improvementsTitle}</h4>
                  <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc ps-5">
                    {evaluation.improvements.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSend}
          className="p-4 bg-white dark:bg-[#1E293B] border-t border-slate-200 dark:border-slate-800 flex items-center gap-3 shrink-0"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading || isComplete}
            placeholder={t.interviewPlaceholder}
            className="flex-1 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={loading || isComplete || !input.trim()}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-sm font-semibold transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{t.sendAnswer}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
