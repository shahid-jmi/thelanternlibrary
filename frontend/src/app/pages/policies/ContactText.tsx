import type { ReactNode } from 'react';
import { telHref } from '@/app/lib/contact';

// Never hyphenated (the paragraphs use hyphens-auto, which split the email
// address with a hyphen that isn't part of it); long ones wrap anywhere.
const linkClass = 'hyphens-none [overflow-wrap:anywhere] text-ember hover:opacity-80';

/** Policy text with the shop's own email and phone number made tappable. */
export default function ContactText({
  text,
  email,
  phone,
}: {
  text: string;
  email: string;
  phone: string;
}) {
  const parts: ReactNode[] = [];
  let rest = text;
  while (rest) {
    const next = [email, phone]
      .filter(Boolean)
      .map((value) => ({ value, at: rest.indexOf(value) }))
      .filter(({ at }) => at >= 0)
      .sort((a, b) => a.at - b.at)[0];
    if (!next) break;
    parts.push(
      rest.slice(0, next.at),
      <a
        key={parts.length}
        href={next.value === email ? `mailto:${email}` : telHref(phone)}
        className={linkClass}
      >
        {next.value}
      </a>
    );
    rest = rest.slice(next.at + next.value.length);
  }
  return (
    <>
      {parts}
      {rest}
    </>
  );
}
