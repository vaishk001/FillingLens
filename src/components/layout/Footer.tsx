export interface FooterProps {
  company: string | null;
}

export function Footer({ company }: FooterProps) {
  return (
    <footer className="mt-16 border-t border-border-subtle bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-ink-secondary sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="font-medium text-ink-primary">
            FillingLens — Corporate Filing Intelligence
          </p>
          <p className="mt-0.5">
            All validation, normalization, anomaly detection, and storytelling run locally in your
            browser. No data leaves your device.
          </p>
        </div>
        <div className="shrink-0 text-left sm:text-right">
          {company ? <p>Active dataset: {company}</p> : null}
          <p className="mt-0.5 text-ink-muted">
            Suspicious or missing values are never silently modified.
          </p>
        </div>
      </div>
    </footer>
  );
}
