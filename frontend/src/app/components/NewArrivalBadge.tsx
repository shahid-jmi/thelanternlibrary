import { useTranslation } from 'react-i18next';

/** Small corner label on a card's cover for recently added items. */
export default function NewArrivalBadge() {
  const { t } = useTranslation();
  return (
    <span className="absolute start-1.5 top-1.5 rounded-sm bg-ember px-1.5 py-0.5 text-[9px] uppercase tracking-[0.16em] text-ember-foreground shadow-sm sm:start-2 sm:top-2 sm:px-2 sm:py-1 sm:text-[10px]">
      {t('card.newArrival')}
    </span>
  );
}
