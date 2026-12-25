import { NavLink } from 'react-router';
import { useTranslation } from 'react-i18next';
import { cn } from '@/app/lib/cn';
import { POLICY_KEYS, POLICY_PATHS } from './policyContent';

/** Links between the policy pages and the contact page. */
export const POLICY_LINKS = [
  ...POLICY_KEYS.map((key) => ({ key, href: `/${POLICY_PATHS[key]}` })),
  { key: 'contact' as const, href: '/contact' },
];

/**
 * The policy pages and the contact page. On phones, a row of pills that
 * scrolls sideways; on wide screens, the handbook's sidebar list, with the
 * open page marked by an ember rule.
 */
export default function PolicyNav() {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('policies.navLabel')}>
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-col lg:gap-0 lg:overflow-visible lg:border-s lg:border-border/70 lg:px-0 lg:pb-0">
        {POLICY_LINKS.map((link) => (
          <li key={link.key} className="shrink-0">
            <NavLink
              to={link.href}
              className={({ isActive }) =>
                cn(
                  'block whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm transition',
                  // The list scrolls, which would cut off a focus ring drawn outside the link.
                  'focus-visible:-outline-offset-2',
                  'lg:-ms-px lg:rounded-none lg:border-0 lg:border-s-2 lg:px-4 lg:py-2 lg:text-base',
                  isActive
                    ? 'border-primary bg-primary text-primary-foreground lg:border-ember lg:bg-transparent lg:text-ember'
                    : 'border-border hover:border-ember/60 hover:text-ember lg:border-transparent lg:opacity-75 lg:hover:border-border lg:hover:opacity-100'
                )
              }
            >
              {t(`policies.title.${link.key}`)}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
