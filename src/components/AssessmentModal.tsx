import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, RotateCcw, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { getTranslations } from '../i18n';
import { generateSkillAssessment } from '../services/aiService';
import { saveAssessmentResult } from '../services/firestoreService';
import { AssessmentQuestion, Language } from '../types';

interface AssessmentModalProps {
  lang: Language;
  userId: string;
  skill: string;
  onClose: () => void;
  onPassed: (skill: string, score: number) => Promise<void>;
  onResultSaved: () => void;
}

export function AssessmentModal({
  lang,
  userId,
  skill,
  onClose,
  onPassed,
  onResultSaved,
}: AssessmentModalProps) {
  const t = getTranslations(lang);
  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<AssessmentQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    score: number;
    correctCount: number;
    passed: boolean;
  } | null>(null);

  const loadQuiz = useCallback(async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    setCurrentIndex(0);
    setAnswers({});
    try {
      const data = await generateSkillAssessment(skill, lang);
      if (!data?.questions || data.questions.length === 0) {
        throw new Error(
          lang === 'ar'
            ? 'لم تصل أسئلة الاختبار بشكل مكتمل. يرجى الضغط على "إعادة المحاولة".'
            : 'No quiz questions were returned. Please click Retry.',
        );
      }
      setQuestions(data.questions);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر توليد أسئلة الاختبار. يرجى إعادة المحاولة.'
            : 'Failed to generate assessment. Please retry.',
      );
    } finally {
      setLoading(false);
    }
  }, [skill, lang]);

  useEffect(() => {
    loadQuiz();
  }, [loadQuiz]);

  const handleSelectOption = (optionIndex: number) => {
    if (result) return;
    setAnswers((prev) => ({ ...prev, [currentIndex]: optionIndex }));
  };

  const handleSubmit = async () => {
    if (questions.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      let correctCount = 0;
      questions.forEach((q, idx) => {
        if (answers[idx] === q.correctIndex) {
          correctCount += 1;
        }
      });
      const score = Math.round((correctCount / questions.length) * 100);
      const passed = score >= 70;

      await saveAssessmentResult({
        userId,
        skill,
        score,
        correctCount,
        totalQuestions: questions.length,
        passed,
      });

      if (passed) {
        await onPassed(skill, score);
      }

      onResultSaved();
      setResult({ score, correctCount, passed });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save assessment result.');
    } finally {
      setSubmitting(false);
    }
  };

  const allAnswered =
    questions.length > 0 && questions.every((_, idx) => typeof answers[idx] === 'number');
  const currentQuestion = questions[currentIndex];

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden my-8">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-[#0F172A] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#14B8A6] hover:bg-teal-500 text-white text-xs font-bold transition-colors shrink-0 cursor-pointer"
            >
              <BackArrow className="w-4 h-4 shrink-0" />
              <span>{t.backBtn}</span>
            </button>
            <div className="min-w-0">
              <p className="text-xs text-[#38BDF8] font-medium truncate">{t.assessmentTitle}</p>
              <h2 className="text-base sm:text-lg font-bold truncate">{skill}</h2>
            </div>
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

        {/* Body */}
        <div className="p-6">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-center gap-4">
              <Loader2 className="w-9 h-9 text-[#14B8A6] animate-spin" />
              <p className="text-sm font-medium text-[#0F172A] dark:text-white">{t.generatingQuiz}</p>
              <div className="w-full max-w-md space-y-2.5 mt-2">
                <div className="h-4 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
                <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
                <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
              </div>
            </div>
          ) : error ? (
            <div className="py-8 text-center">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex items-center justify-center mb-4">
                <ShieldAlert className="w-6 h-6 text-rose-600 dark:text-rose-400" />
              </div>
              <p className="text-sm text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl p-4 mb-5 leading-relaxed">
                {error}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={loadQuiz}
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  {t.closeModal}
                </button>
              </div>
            </div>
          ) : result ? (
            <div className="space-y-6">
              <div
                className={`rounded-2xl p-6 border ${
                  result.passed
                    ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                    : 'bg-amber-50/60 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    {result.passed ? (
                      <ShieldCheck className="w-8 h-8 text-[#10B981] shrink-0" />
                    ) : (
                      <ShieldAlert className="w-8 h-8 text-amber-600 shrink-0" />
                    )}
                    <div>
                      <h3 className="text-lg font-bold text-[#0F172A] dark:text-white">
                        {result.passed ? t.quizPassedTitle : t.quizFailedTitle}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                        {result.passed ? t.quizPassHint : t.quizFailHint}
                      </p>
                    </div>
                  </div>
                  <div className="text-end shrink-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400">{t.quizScoreLabel}</p>
                    <p
                      className={`text-3xl font-extrabold font-mono-num ${
                        result.passed ? 'text-[#10B981]' : 'text-amber-600'
                      }`}
                    >
                      {result.score}%
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                      {result.correctCount} / {questions.length}
                    </p>
                  </div>
                </div>
              </div>

              {/* Answer Review */}
              <div className="max-h-72 overflow-y-auto space-y-3 pe-1">
                {questions.map((q, idx) => {
                  const chosen = answers[idx];
                  const isCorrect = chosen === q.correctIndex;
                  return (
                    <div
                      key={q.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/80 text-sm"
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <p className="font-semibold text-[#0F172A] dark:text-white">
                          {idx + 1}. {q.question}
                        </p>
                        <span
                          className={`text-xs font-semibold shrink-0 ${
                            isCorrect ? 'text-[#10B981]' : 'text-rose-600'
                          }`}
                        >
                          {isCorrect
                            ? lang === 'ar'
                              ? 'صحيحة'
                              : 'Correct'
                            : lang === 'ar'
                              ? 'غير صحيحة'
                              : 'Incorrect'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {q.explanation}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {t.closeModal}
                </button>
              </div>
            </div>
          ) : currentQuestion ? (
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
                  <span>{t.assessmentRule}</span>
                  <span className="font-semibold text-[#0F172A] dark:text-white font-mono-num">
                    {t.questionOf} {currentIndex + 1} {t.of} {questions.length}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-[#38BDF8] transition-all duration-200"
                    style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
                  />
                </div>
              </div>

              <h3 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-white leading-relaxed">
                {currentQuestion.question}
              </h3>

              <div className="space-y-2.5">
                {currentQuestion.options.map((option, optIdx) => {
                  const selected = answers[currentIndex] === optIdx;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => handleSelectOption(optIdx)}
                      className={`w-full text-start p-4 rounded-xl border text-sm transition-all flex items-center justify-between gap-3 cursor-pointer ${
                        selected
                          ? 'border-[#14B8A6] bg-teal-50/60 dark:bg-teal-950/40 text-[#0F172A] dark:text-white font-semibold'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span>{option}</span>
                      {selected && <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {/* Navigation Footer */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  {t.prevQuestion}
                </button>

                <div className="flex items-center gap-1.5">
                  {questions.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      aria-label={`Question ${idx + 1}`}
                      className={`w-7 h-7 rounded-lg text-xs font-semibold font-mono-num transition-colors cursor-pointer ${
                        idx === currentIndex
                          ? 'bg-[#0F172A] text-white'
                          : typeof answers[idx] === 'number'
                            ? 'bg-teal-100 text-[#0F172A]'
                            : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>

                {currentIndex < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                    className="px-5 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
                  >
                    {t.nextQuestion}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!allAnswered || submitting}
                    onClick={handleSubmit}
                    className="px-5 py-2 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? '...' : t.submitQuiz}
                  </button>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
