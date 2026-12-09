// Shared shape of the social sign-in buttons: the same height and corners
// as the form's Sign In button.
const base =
  'inline-flex h-11 w-full items-center justify-center gap-3 rounded-sm px-4 text-sm font-medium transition';

/** Facebook's classic deep blue. */
export const facebookButtonClass = `${base} bg-[#3B5998] text-white hover:bg-[#344F88]`;

/**
 * A lighter blue than Facebook's, so the two read apart; the G logo sits on a
 * white circle. `group-hover` because the real click
 * target is Google's own invisible button laid on top, so the hover lands on
 * the wrapper.
 */
export const googleButtonClass = `${base} bg-[#5B86E5] text-white hover:bg-[#4F79D8] group-hover:bg-[#4F79D8]`;
