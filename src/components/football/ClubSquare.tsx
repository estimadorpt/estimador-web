import { teamColorOnPaper } from '@/lib/config/football';

/**
 * A club beside its name: a square in its colour, the same mark a party gets.
 * Decorative (the name is always written next to it).
 */
export function ClubSquare({ team, className = '' }: { team: string; className?: string }) {
  return <i aria-hidden="true" className={`block h-2.5 w-2.5 shrink-0 ${className}`} style={{ backgroundColor: teamColorOnPaper(team) }} />;
}
