import { NavLink } from 'react-router';
import { useTranslation } from 'react-i18next';
import { cn } from '@/app/lib/cn';
import { POLICY_KEYS, POLICY_PATHS } from './policyContent';

/** Links between the policy pages and the contact page. */
export const POLICY_LINKS = [
  ...POLICY_KEYS.map((key) => ({ key, href: `/${POLICY_PATHS[key]}` })),
  { key: 'contact' as const, href: '/contact' },
];

export default function PolicyNav() {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('policies.navLabel')} className="mb-8 flex flex-wrap gap-2">
      {POLICY_LINKS.map((link) => (
        <NavLink
          key={link.key}
          to={link.href}
          className={({ isActive }) =>
            cn(
              'rounded-full border px-3.5 py-1.5 text-sm transition',
              isActive
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border hover:border-ember/60 hover:text-ember'
            )
          }
        >
          {t(`policies.title.${link.key}`)}
        </NavLink>
      ))}
    </nav>
  );
}
