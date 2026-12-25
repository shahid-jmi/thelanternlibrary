import { useTranslation } from 'react-i18next';
import { Instagram, MessageCircle } from 'lucide-react';
import { Logo } from '@/app/components/Logo';
import { usePageMeta } from '@/app/lib/usePageMeta';
import Reveal from '@/app/components/Reveal';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, WHATSAPP_URL } from '@/app/lib/site';
import { buttonClasses } from '@/app/components/ui/Button';

export default function ComingSoonPage() {
  const { t } = useTranslation();
  usePageMeta({ path: '/' });

  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center lg:min-h-[calc(100vh-5rem)] px-4 py-20 sm:px-6">
      <Reveal className="mx-auto max-w-xl text-center">
        {/* The shop's own logo is the page's title; it already spells out
            the name, and screen readers read it as "The Lantern Library". */}
        <h1>
          <Logo variant="mark" className="mx-auto h-32! sm:h-40!" />
        </h1>
        <p className="mt-8 text-[12px] uppercase tracking-widest text-accent">
          {t('comingSoon.eyebrow', { location: t('site.location') })}
        </p>
        <p className="mt-4 text-xs uppercase tracking-label text-ember">{t('site.tagline')}</p>
        <p className="mx-auto mt-8 max-w-md text-base leading-8 opacity-80">
          {t('comingSoon.body')}
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <a href={WHATSAPP_URL} target="_blank" rel="noreferrer" className={buttonClasses()}>
            <MessageCircle className="h-4 w-4" />
            {t('comingSoon.messageUs')}
          </a>
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noreferrer"
            className={buttonClasses({ variant: 'ember-outline' })}
          >
            <Instagram className="h-4 w-4" />@{INSTAGRAM_HANDLE}
          </a>
        </div>
        <p className="mt-12 text-[12px] uppercase tracking-wide-lg opacity-65">
          {t('site.established')}
        </p>
      </Reveal>
    </main>
  );
}
