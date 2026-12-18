import { useState } from 'react';
import { ArrowLeft, ArrowRight, Loader2, Phone, Plus, UserCheck, X } from 'lucide-react';
import { getTranslations } from '../i18n';
import {
  createPortfolioItem,
  normalizeYemeniPhone,
  updateUserPhone,
} from '../services/firestoreService';
import { Language, PortfolioItem, UserProfile } from '../types';

interface PublishWorkModalProps {
  lang: Language;
  owner: UserProfile;
  onClose: () => void;
  onPublished: (item: PortfolioItem, updatedPhone?: string) => void;
}

export function PublishWorkModal({
  lang,
  owner,
  onClose,
  onPublished,
}: PublishWorkModalProps) {
  const t = getTranslations(lang);
  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [ownerPhone, setOwnerPhone] = useState(owner.phone || '');
  const [skills, setSkills] = useState<string[]>(owner.skills.slice(0, 6));
  const [manualSkill, setManualSkill] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [projectUrl, setProjectUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddSkill = () => {
    const cleaned = manualSkill.trim().slice(0, 60);
    if (!cleaned) return;
    if (!skills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setSkills((prev) => [...prev, cleaned].slice(0, 20));
    }
    setManualSkill('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 2 || description.trim().length < 10) {
      setError(
        lang === 'ar'
          ? 'يرجى إدخال عنوان المشروع ووصف لا يقل عن 10 أحرف.'
          : 'Please enter a valid title and description (min 10 characters).',
      );
      return;
    }
    const validPhone = normalizeYemeniPhone(ownerPhone);
    if (!validPhone) {
      setError(t.errInvalidYemeniPhone);
      return;
    }

    setSubmitting(true);
    try {
      let savedPhone = owner.phone || '';
      if (validPhone !== (owner.phone || '').trim()) {
        savedPhone = await updateUserPhone(owner.uid, validPhone);
      }
      const created = await createPortfolioItem({
        owner,
        ownerPhone: savedPhone || validPhone,
        title: title.trim(),
        description: description.trim(),
        category: category.trim() || (lang === 'ar' ? 'تطوير وتصميم' : 'Product & Tech'),
        skills,
        previewUrl: previewUrl.trim(),
        projectUrl: projectUrl.trim(),
      });
      onPublished(created, savedPhone);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish work.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden my-8">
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
            <h2 className="text-base sm:text-lg font-bold truncate">{t.publishWorkBtn}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeModal}
            className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Auto-populated Creator Name & Phone Card */}
          <div className="p-3.5 rounded-xl bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200/80 dark:border-teal-800 space-y-2">
            <p className="text-xs font-semibold text-teal-800 dark:text-teal-300">
              {t.autoProfileInfoHint}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="flex items-center gap-2 bg-white dark:bg-slate-800 px-3 py-2 rounded-lg border border-teal-100 dark:border-slate-700">
                <UserCheck className="w-4 h-4 text-[#14B8A6] shrink-0" />
                <span className="font-bold text-[#0F172A] dark:text-white truncate">{owner.name}</span>
              </div>
              <div className="flex items-center gap-2 bg-white dark:bg-slate-800 px-3 py-2 rounded-lg border border-teal-100 dark:border-slate-700">
                <Phone className="w-4 h-4 text-[#14B8A6] shrink-0" />
                {owner.phone && normalizeYemeniPhone(owner.phone) ? (
                  <span className="font-bold text-[#0F172A] dark:text-white font-mono-num" dir="ltr">
                    {owner.phone}
                  </span>
                ) : (
                  <input
                    type="tel"
                    required
                    value={ownerPhone}
                    onChange={(e) => setOwnerPhone(e.target.value)}
                    dir="ltr"
                    placeholder={t.phonePlaceholder}
                    className="w-full text-xs bg-transparent text-[#0F172A] dark:text-white focus:outline-none font-mono-num"
                  />
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                {t.workTitleLabel}
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={140}
                placeholder={t.workTitlePlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                {t.workCategoryLabel}
              </label>
              <input
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                maxLength={60}
                placeholder={t.workCategoryPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
              {t.workDescLabel}
            </label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2500}
              placeholder={t.workDescPlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
            />
          </div>

          {/* Skills */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
              {t.workSkillsLabel}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualSkill}
                onChange={(e) => setManualSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSkill();
                  }
                }}
                maxLength={60}
                placeholder={t.addSkillPlaceholder}
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
              />
              <button
                type="button"
                onClick={handleAddSkill}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#0F172A] dark:text-slate-200 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t.addSkillBtn}</span>
              </button>
            </div>
            {skills.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {skills.map((sk) => (
                  <span
                    key={sk}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-[#0F172A] dark:text-teal-200 border border-teal-200 dark:border-teal-800 text-xs font-medium"
                  >
                    <span>{sk}</span>
                    <button
                      type="button"
                      onClick={() => setSkills((prev) => prev.filter((s) => s !== sk))}
                      className="text-slate-500 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                {t.workPreviewUrlLabel}
              </label>
              <input
                type="url"
                value={previewUrl}
                onChange={(e) => setPreviewUrl(e.target.value)}
                maxLength={500}
                placeholder="https://..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5">
                {t.workProjectUrlLabel}
              </label>
              <input
                type="url"
                value={projectUrl}
                onChange={(e) => setProjectUrl(e.target.value)}
                maxLength={500}
                placeholder="https://..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:bg-white dark:focus:bg-slate-900"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl p-3">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              {t.closeModal}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? t.publishingWork : t.publishWorkBtn}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
