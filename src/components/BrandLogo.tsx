import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';

export const OFFICIAL_LOGO_PATH =
  '/assets/aistudio/Meta_AI_ithbat_ar_transparent_20261218_020207_666a70b0.png';

interface BrandLogoProps {
  darkBackground?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
  subtitleText?: string;
  compactMobile?: boolean;
}

export function BrandLogo({
  darkBackground = false,
  size = 'md',
  showSubtitle = false,
  subtitleText = 'منصة التوظيف الذكية بالمهارات',
  compactMobile = true,
}: BrandLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const imgHeight =
    size === 'lg' ? 'h-11 sm:h-14' : size === 'sm' ? 'h-8 sm:h-9' : 'h-9 sm:h-11';
  const titleSize =
    size === 'lg' ? 'text-lg sm:text-xl' : size === 'sm' ? 'text-sm sm:text-base' : 'text-sm sm:text-lg';

  return (
    <div className="inline-flex items-center gap-2 sm:gap-3 shrink-0 max-w-full">
      {!imgFailed ? (
        <div
          className={`shrink-0 flex items-center justify-center ${
            darkBackground
              ? 'bg-white rounded-xl px-2 py-1'
              : 'dark:bg-white dark:rounded-xl dark:px-2 dark:py-1'
          }`}
        >
          <img
            src={OFFICIAL_LOGO_PATH}
            alt="إثبات | SkillProof AI"
            onError={() => setImgFailed(true)}
            className={`${imgHeight} w-auto object-contain shrink-0`}
          />
        </div>
      ) : (
        <span
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-teal-400 to-sky-400 flex items-center justify-center shadow-sm shrink-0"
          aria-hidden="true"
        >
          <ShieldCheck className="w-5 h-5 text-[#0F172A] stroke-[2.3]" />
        </span>
      )}

      <div className="leading-tight shrink-0">
        <div
          className={`${titleSize} font-bold tracking-tight whitespace-nowrap ${
            darkBackground ? 'text-white' : 'text-[#0F172A] dark:text-white'
          }`}
        >
          {compactMobile ? (
            <>
              <span className="sm:hidden font-extrabold">إثبات</span>
              <span className="hidden sm:inline">
                إثبات{' '}
                <span className={darkBackground ? 'text-teal-300' : 'text-[#14B8A6]'}>|</span>{' '}
                SkillProof AI
              </span>
            </>
          ) : (
            <span>
              إثبات{' '}
              <span className={darkBackground ? 'text-teal-300' : 'text-[#14B8A6]'}>|</span>{' '}
              SkillProof AI
            </span>
          )}
        </div>
        {showSubtitle && (
          <p
            className={`hidden md:block text-xs whitespace-nowrap mt-0.5 ${
              darkBackground ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {subtitleText}
          </p>
        )}
      </div>
    </div>
  );
}
