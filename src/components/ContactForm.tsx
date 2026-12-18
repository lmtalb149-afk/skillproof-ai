import { useState } from 'react';
import { CheckCircle2, Loader2, Mail, Send } from 'lucide-react';
import { getTranslations } from '../i18n';
import { submitContactMessage } from '../services/firestoreService';
import { Language } from '../types';

interface ContactFormProps {
  lang: Language;
  compact?: boolean;
}

export function ContactForm({ lang, compact = false }: ContactFormProps) {
  const t = getTranslations(lang);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    const cleanName = name.trim();
    const cleanContact = contact.trim();
    const cleanMessage = message.trim();

    if (!cleanName || !cleanContact || !cleanMessage) {
      setError(t.contactErrRequired);
      return;
    }

    if (cleanName.length < 2 || cleanContact.length < 4 || cleanMessage.length < 5) {
      setError(t.contactErrShort);
      return;
    }

    setSubmitting(true);
    try {
      await submitContactMessage({
        name: cleanName,
        contact: cleanContact,
        message: cleanMessage,
      });
      setName('');
      setContact('');
      setMessage('');
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.contactErrRequired);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 shadow-sm ${
        compact ? 'p-5 sm:p-6' : 'p-6 sm:p-8'
      }`}
    >
      <div className="flex items-start gap-3 mb-5">
        <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-[#14B8A6] flex items-center justify-center shrink-0">
          <Mail className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#0F172A] dark:text-white">
            {t.contactFormTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
            {t.contactFormSubtitle}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="contact-name"
              className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5"
            >
              {t.contactNameLabel}
            </label>
            <input
              id="contact-name"
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.contactNamePlaceholder}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
            />
          </div>

          <div>
            <label
              htmlFor="contact-info"
              className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5"
            >
              {t.contactFieldLabel}
            </label>
            <input
              id="contact-info"
              type="text"
              required
              minLength={4}
              maxLength={200}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder={t.contactFieldPlaceholder}
              dir="ltr"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="contact-message"
            className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200 mb-1.5"
          >
            {t.contactMessageLabel}
          </label>
          <textarea
            id="contact-message"
            required
            minLength={5}
            maxLength={2000}
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t.contactMessagePlaceholder}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14B8A6] resize-y"
          />
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs sm:text-sm">
            {error}
          </div>
        )}

        {success && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[#10B981] text-xs sm:text-sm font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{t.contactSuccessMsg}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#14B8A6] hover:bg-teal-600 text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
          <span>{submitting ? t.contactSendingBtn : t.contactSendBtn}</span>
        </button>
      </form>
    </div>
  );
}
