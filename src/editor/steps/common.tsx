import { Lightbulb } from 'lucide-react';
import type { ReactNode } from 'react';

export function StepHeader({ title, intro, id }: { title: string; intro: string; id?: string }) {
  return (
    <header className="mb-6">
      <h2 id={id} tabIndex={-1} className="font-display text-4xl leading-tight text-ink focus:outline-none sm:text-[2.75rem]">
        {title}
      </h2>
      <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-muted">{intro}</p>
    </header>
  );
}

export function SubHeader({ title, intro }: { title: string; intro?: string }) {
  return (
    <div className="mb-4 mt-10 border-t border-line pt-6">
      <h3 className="font-display text-2xl text-ink">{title}</h3>
      {intro ? <p className="mt-1 max-w-prose text-sm leading-relaxed text-muted">{intro}</p> : null}
    </div>
  );
}

export function Tip({ children }: { children: ReactNode }) {
  return (
    <p className="mt-8 flex gap-2.5 border-l-2 border-accent pl-3 text-sm leading-relaxed text-muted">
      <Lightbulb className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
