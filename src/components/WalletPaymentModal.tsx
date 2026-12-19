import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ImagePlus,
  Loader2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { getTranslations } from '../i18n';
import {
  DEFAULT_PLATFORM_SETTINGS,
  fetchPlatformSettings,
  submitWorkRequestPayment,
  uploadReceiptImage,
} from '../services/firestoreService';
import { Language, PlatformSettings, WorkRequest, YemeniWalletKey } from '../types';

interface WalletPaymentModalProps {
  lang: Language;
  request: WorkRequest;
  seekerPhone?: string;
  onClose: () => void;
  onSubmitted: (updated: WorkRequest) => void;
}

export function WalletPaymentModal({
  lang,
  request,
  seekerPhone,
  onClose,
  onSubmitted,
}: WalletPaymentModalProps) {
  const t = getTranslations(lang);
  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [selectedWallet, setSelectedWallet] = useState<YemeniWalletKey>('jaib');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchPlatformSettings()
      .then((res) => {
        if (active) setSettings(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingSettings(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const feePercent = settings.platformFeePercent ?? 10;
  const feeAmount = Math.round((request.offeredPrice * feePercent) / 100);

  const wallets: Array<{ key: YemeniWalletKey; label: string; number: string }> = [
    { key: 'jaib', label: t.walletJaib, number: settings.jaibNumber },
    { key: 'floosak', label: t.walletFloosak, number: settings.floosakNumber },
    { key: 'onecash', label: t.walletOneCash, number: settings.oneCashNumber },
    { key: 'kuraimi', label: t.walletKuraimi, number: settings.kuraimiNumber },
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isJpgOrPng =
      file.type === 'image/png' ||
      file.type === 'image/jpeg' ||
      /\.(png|jpe?g)$/i.test(file.name);
    if (!isJpgOrPng) {
      setError(t.errOnlyJpgPng);
      setReceiptFile(null);
      setPreviewSrc(null);
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError(t.uploadReceiptHint);
      return;
    }
    setError(null);
    setReceiptFile(file);
    const reader = new FileReader();
    reader.onload = () => setPreviewSrc(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleCopy = (key: string, val: string) => {
    if (!val) return;
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiptFile) {
      setError(
        lang === 'ar'
          ? 'يرجى إرفاق صورة سند الحوالة أولاً.'
          : 'Please attach the payment receipt image first.',
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const receiptUrl = await uploadReceiptImage(receiptFile, request.id);
      await submitWorkRequestPayment({
        requestId: request.id,
        platformFeePercent: feePercent,
        platformFeeAmount: feeAmount,
        selectedWallet,
        receiptUrl,
        seekerPhone: seekerPhone || request.seekerPhone || '',
      });
      onSubmitted({
        ...request,
        status: 'awaiting_payment_confirmation',
        platformFeePercent: feePercent,
        platformFeeAmount: feeAmount,
        selectedWallet,
        receiptUrl,
        seekerPhone: seekerPhone || request.seekerPhone || '',
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload receipt.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden my-8">
        <div className="px-4 sm:px-6 py-4 bg-[#0F172A] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#14B8A6] hover:bg-teal-500 text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              <BackArrow className="w-4 h-4 shrink-0" />
              <span>{t.backBtn}</span>
            </button>
            <Wallet className="w-5 h-5 text-[#14B8A6] shrink-0 hidden sm:block" />
            <h2 className="text-sm sm:text-lg font-bold truncate">{t.walletModalTitle}</h2>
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

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{t.walletModalDesc}</p>

          {/* Fee Calculation Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.offeredAmountLabel}</p>
              <p className="text-base font-bold text-[#0F172A] dark:text-white mt-0.5 font-mono-num">
                {request.offeredPrice.toLocaleString()} {t.yerCurrency}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.platformFeeLabel}</p>
              <p className="text-base font-bold text-[#38BDF8] mt-0.5 font-mono-num">
                {loadingSettings ? '...' : `${feePercent}%`}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.requiredFeeLabel}</p>
              <p className="text-lg font-extrabold text-[#10B981] mt-0.5 font-mono-num">
                {loadingSettings ? '...' : `${feeAmount.toLocaleString()} ${t.yerCurrency}`}
              </p>
            </div>
          </div>

          {/* Wallet Selection */}
          <div className="space-y-3">
            <label className="block text-xs font-bold text-[#0F172A] dark:text-slate-200">
              {t.chooseWalletLabel}
            </label>

            {/* Primary Official Wallet: Jaib */}
            {wallets
              .filter((w) => w.key === 'jaib')
              .map((w) => {
                const active = selectedWallet === w.key;
                const jaibNum = w.number || DEFAULT_PLATFORM_SETTINGS.jaibNumber;
                return (
                  <div
                    key={w.key}
                    onClick={() => setSelectedWallet(w.key)}
                    className={`p-4 rounded-2xl border-2 transition-all cursor-pointer space-y-3 ${
                      active
                        ? 'border-[#14B8A6] bg-teal-50/60 dark:bg-teal-950/35 shadow-sm'
                        : 'border-teal-200 dark:border-teal-900/60 bg-[#F8FAFC] dark:bg-slate-800/80 hover:border-[#14B8A6]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-[#0F172A] dark:text-white">
                          {w.label}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#14B8A6] text-white text-[11px] font-bold">
                          {t.officialWalletBadge}
                        </span>
                      </div>
                      {active && <CheckCircle2 className="w-5 h-5 text-[#14B8A6] shrink-0" />}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-teal-200/70 dark:border-slate-700">
                      <div className="space-y-1">
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {t.jaibBeneficiaryLabel}:{' '}
                          <strong className="text-[#0F172A] dark:text-white">
                            {t.jaibBeneficiaryValue}
                          </strong>
                        </p>
                        <p
                          dir="ltr"
                          className="text-xl font-extrabold font-mono-num text-[#0F172A] dark:text-white tracking-wide"
                        >
                          {jaibNum}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopy(w.key, jaibNum);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold transition-colors shrink-0 cursor-pointer"
                      >
                        {copiedKey === w.key ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#10B981]" />
                            <span>{t.walletNumberCopied}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-[#38BDF8]" />
                            <span>{t.copyWalletNumberBtn}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}

            {/* Other Supported Yemeni E-Wallets */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {wallets
                .filter((w) => w.key !== 'jaib')
                .map((w) => {
                  const active = selectedWallet === w.key;
                  return (
                    <div
                      key={w.key}
                      onClick={() => setSelectedWallet(w.key)}
                      className={`p-3.5 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                        active
                          ? 'border-[#14B8A6] bg-teal-50/40 dark:bg-teal-950/30'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0F172A] dark:text-white">
                          {w.label}
                        </span>
                        {active && <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span
                          dir="ltr"
                          className={`text-sm font-bold font-mono-num ${
                            w.number
                              ? 'text-[#0F172A] dark:text-slate-100'
                              : 'text-slate-400 text-xs font-normal'
                          }`}
                        >
                          {w.number || t.walletNotConfigured}
                        </span>
                        {w.number && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopy(w.key, w.number);
                            }}
                            className="p-1 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-500 hover:text-[#14B8A6] cursor-pointer"
                            title={t.copyWalletNumberBtn}
                          >
                            {copiedKey === w.key ? (
                              <Check className="w-3.5 h-3.5 text-[#10B981]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Receipt Upload (JPG/PNG only) */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#0F172A] dark:text-slate-200">
              {t.uploadReceiptLabel}
            </label>
            <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[#14B8A6] bg-[#F8FAFC] dark:bg-slate-800/70 cursor-pointer transition-colors">
              {previewSrc ? (
                <img
                  src={previewSrc}
                  alt="Receipt preview"
                  className="max-h-48 rounded-xl object-contain"
                />
              ) : (
                <>
                  <ImagePlus className="w-8 h-8 text-[#14B8A6]" />
                  <span className="text-xs font-semibold text-[#0F172A] dark:text-white">
                    {t.uploadReceiptLabel}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {t.uploadReceiptHint}
                  </span>
                </>
              )}
              <input
                type="file"
                accept="image/png,image/jpeg"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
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
              disabled={submitting || loadingSettings}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              <span>{submitting ? t.submittingPayment : t.submitPaymentBtn}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
