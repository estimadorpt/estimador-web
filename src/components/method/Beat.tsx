import type { ReactNode } from 'react';

/**
 * One scene's text in a scroll story. It stays put while its scene plays, then
 * leaves with it. A `long` one holds the drawing for longer, for the scroll to
 * play it through. The address of a scene (`#id`) is a point inside it where
 * the drawing has already turned into it, not the top of its text.
 */
export function Beat({ id, title, long, children }: { id: string; title: ReactNode; long?: boolean; children: ReactNode }) {
  return (
    <section className="sbeat" data-long={long ? '' : undefined} aria-labelledby={`${id}-titulo`}>
      <span id={id} className="sbeat-place" />
      <div className="sbeat-text">
        <h2 id={`${id}-titulo`}>{title}</h2>
        {children}
      </div>
    </section>
  );
}
