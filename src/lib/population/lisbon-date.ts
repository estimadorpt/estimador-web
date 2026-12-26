/** The calendar date in Lisbon at an instant, as YYYY-MM-DD (the "accessed" date of a citation). */
const lisbonDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' });

export function lisbonDate(now: Date): string {
  const parts: Record<string, string> = {};
  for (const part of lisbonDay.formatToParts(now)) if (part.type !== 'literal') parts[part.type] = part.value;
  return `${parts.year}-${parts.month}-${parts.day}`;
}
