import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { lastShelf } from '@/app/lib/lastShelf';

/** "Continue shopping": back to the last list browsed (books or keepsakes). */
export default function ContinueShopping({
  className,
  onNavigate,
}: {
  className?: string;
  onNavigate?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Link to={lastShelf()} onClick={onNavigate} className={className}>
      {t('cart.continueShopping')}
    </Link>
  );
}
