"use client";

import { useEffect, useState } from "react";
import { formatKickoff } from "@/lib/football-format";

/**
 * The hero's deadline line. The page is built once per forecast, so the
 * static text can only state a deadline; after mount it re-reads the clock
 * and, once the deadline has passed, says the round has closed instead of
 * sitting above "Não há jornada aberta" (audit FR-11).
 */
export function DeadlineLine({
  matchday,
  lockAt,
  confirmed,
  locale,
}: {
  matchday: number;
  /** ISO time the round closes (its earliest lock). */
  lockAt: string;
  /** False while some kickoffs are placeholders. */
  confirmed: boolean;
  locale: string;
}) {
  const pt = locale !== "en";
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    const check = () => setClosed(Date.now() >= Date.parse(lockAt));
    check();
    const id = setInterval(check, 60_000);
    return () => clearInterval(id);
  }, [lockAt]);

  const when = formatKickoff(lockAt, locale);
  if (closed) {
    return (
      <span>
        {pt
          ? `A jornada ${matchday} fechou no primeiro jogo (${when}, hora de Lisboa). A próxima abre quando sair a nova previsão, depois dos jogos.`
          : `Matchday ${matchday} closed at its first match (${when}, Lisbon time). The next opens when the new forecast is published after the games.`}
      </span>
    );
  }
  if (!confirmed) {
    return (
      <span>
        {pt
          ? `A jornada ${matchday} ainda tem horários por confirmar e fecha no primeiro jogo.`
          : `Matchday ${matchday} still has kickoffs to be confirmed and closes at the first match.`}
      </span>
    );
  }
  return (
    <span>
      {pt
        ? `A jornada ${matchday} fecha ${when} (hora de Lisboa), no primeiro jogo.`
        : `Matchday ${matchday} closes on ${when} (Lisbon time), at the first match.`}
    </span>
  );
}
