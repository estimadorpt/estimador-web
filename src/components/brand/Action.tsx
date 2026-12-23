import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from '@/i18n/routing';

type Variant = 'primary' | 'secondary' | 'text';

interface ActionProps {
  href?: string;
  locale?: string;
  /** Plain `<a>` for anchors and external destinations. */
  external?: boolean;
  onClick?: () => void;
  type?: 'button' | 'submit';
  /** A button that cannot act yet (links are never disabled). */
  disabled?: boolean;
  variant?: Variant;
  /** Trailing arrow, for actions that lead somewhere. */
  arrow?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * The site's actions: an ink main action, a ruled secondary one on white, and
 * a text action. All 44px tall and square, on a black 1px outline; the keyboard focus ring is global
 * (globals.css). One main action per view.
 */
const base = 'inline-flex min-h-11 items-center justify-center gap-2 border border-ink px-4 text-[14px] font-semibold leading-none transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50';
const variants: Record<Variant, string> = {
  primary: `${base} bg-ink text-paper hover:bg-ink-dark`,
  secondary: `${base} bg-paper text-ink hover:bg-field`,
  text: 'inline-flex min-h-11 items-center gap-1.5 text-[14px] font-semibold text-ink underline underline-offset-4 hover:decoration-2',
};

export function Action({ href, locale, external, onClick, type = 'button', disabled, variant = 'primary', arrow, className = '', children }: ActionProps) {
  const cls = `${variants[variant]} ${className}`;
  const content = (
    <>
      {children}
      {arrow && <ArrowRight aria-hidden="true" className="h-4 w-4" />}
    </>
  );
  if (href && external) return <a href={href} className={cls}>{content}</a>;
  if (href) return <Link href={href} locale={locale} className={cls}>{content}</Link>;
  return <button type={type} onClick={onClick} disabled={disabled} className={cls}>{content}</button>;
}
