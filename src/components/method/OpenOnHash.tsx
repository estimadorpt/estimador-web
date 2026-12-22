'use client';

import { useEffect } from 'react';
import { hashId } from '@/lib/hash-id';

/**
 * A link into a closed row ("#como-medimos-os-jogadores") opens it: on
 * arrival, on a later hash change and on a second click on the same link,
 * every closed <details> around or holding the target opens, then the target
 * scrolls into view.
 */
export function OpenOnHash() {
  useEffect(() => {
    const open = () => {
      const id = hashId(window.location.hash);
      const target = id ? document.getElementById(id) : null;
      if (!target) return;
      let opened = false;
      for (let el: HTMLElement | null = target; el; el = el.parentElement) {
        if (el instanceof HTMLDetailsElement && !el.open) {
          el.open = true;
          opened = true;
        }
      }
      if (opened) target.scrollIntoView();
    };
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[href*="#"]');
      // The hash may already be this one, and then no hashchange fires.
      if (link && (link as HTMLAnchorElement).hash === window.location.hash) requestAnimationFrame(open);
    };
    open();
    window.addEventListener('hashchange', open);
    document.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('hashchange', open);
      document.removeEventListener('click', onClick);
    };
  }, []);
  return null;
}
