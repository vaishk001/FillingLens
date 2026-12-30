export interface FooterProps {
  company: string | null;
}

export function Footer({ company }: FooterProps) {
  return (
    <footer className="mt-8 border-t border-white/10 bg-slate-950/45 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-7 lg:px-10">
        <p>
          <strong className="font-semibold text-ink-secondary">FillingLens</strong> — 100%
          client-side analysis. No data leaves your browser.
        </p>
        <p>
          {company ? `${company} · ` : ''}Suspicious or missing values are never silently modified.
        </p>
      </div>
    </footer>
  );
}
