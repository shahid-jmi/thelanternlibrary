// Makes user input safe to drop into a MongoDB $regex: every regex special
// character is matched literally, so a search like "C++" or "(" can't error
// and a crafted pattern can't make the database backtrack for seconds.
export const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
