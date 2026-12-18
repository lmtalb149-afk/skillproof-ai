import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { getTranslations } from '../i18n';
import { Language } from '../types';

interface BackToTopButtonProps {
  lang: Language;
}

export function BackToTopButton({ lang }: BackToTopButtonProps) {
  const t = getTranslations(lang);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 400);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label={t.backToTopLabel}
      title={t.backToTopLabel}
      className="no-print fixed bottom-[4.75rem] right-4 z-40 w-12 h-12 rounded-full bg-[#14B8A6] hover:bg-teal-600 text-white shadow-lg shadow-teal-500/30 opacity-90 hover:opacity-100 flex items-center justify-center transition-all hover:scale-105 cursor-pointer"
    >
      <ArrowUp className="w-5 h-5" />
    </button>
  );
}
