import { useEffect, useRef, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { getTranslations } from '../i18n';
import { Language } from '../types';

export const OFFICIAL_SUPPORT_PHONE = '774907728';
export const OFFICIAL_WHATSAPP_URL = 'https://wa.me/967774907728';

interface FloatingWhatsAppButtonProps {
  lang: Language;
}

export function FloatingWhatsAppButton({ lang }: FloatingWhatsAppButtonProps) {
  const t = getTranslations(lang);
  const [isScrolling, setIsScrolling] = useState(false);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolling(true);
      if (timeoutRef.current) {
        window.clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = window.setTimeout(() => {
        setIsScrolling(false);
      }, 280);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (timeoutRef.current) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return (
    <a
      href={OFFICIAL_WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t.supportWhatsappLabel}
      title={`${t.supportWhatsappLabel} (${OFFICIAL_SUPPORT_PHONE})`}
      className={`no-print fixed bottom-4 right-4 z-40 w-12 h-12 rounded-full bg-[#25D366] hover:bg-[#1EB958] text-white shadow-lg shadow-[#25D366]/30 flex items-center justify-center transition-all duration-200 hover:scale-105 cursor-pointer ${
        isScrolling
          ? 'opacity-0 pointer-events-none translate-y-2'
          : 'opacity-90 hover:opacity-100 translate-y-0'
      }`}
    >
      <MessageCircle className="w-5 h-5 shrink-0 fill-white/15" />
    </a>
  );
}
