export interface FooterProps {
  company: string | null;
}

export function Footer({ company }: FooterProps) {
  return (
    <footer className="mt-16 border-t border-border-subtle bg-white">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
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
