export type NavSectionId =
  'overview' | 'financials' | 'story' | 'timeline' | 'quality' | 'explorer';

export interface NavItem {
  id: NavSectionId;
  label: string;
}

const SECTION_NAV_ITEMS: readonly NavItem[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'financials', label: 'Financials' },
  { id: 'story', label: 'Business Story' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'quality', label: 'Data Quality' },
  { id: 'explorer', label: 'Explorer' },
];

export interface SectionNavProps {
  activeSection: NavSectionId;
  onSelect: (id: NavSectionId) => void;
  qualityAlertCount: number;
}

export function SectionNav({ activeSection, onSelect, qualityAlertCount }: SectionNavProps) {
  return (
    <nav
      aria-label="Report sections"
      className="sticky top-0 z-20 border-b border-border-subtle bg-white/95 backdrop-blur-xs"
    >
      <div className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 sm:px-6">
        {SECTION_NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                onSelect(item.id);
              }}
              className={`relative inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-3 text-xs font-medium transition-colors sm:px-4 sm:text-sm ${
                isActive
                  ? 'border-brand-700 text-brand-800'
                  : 'border-transparent text-ink-secondary hover:border-border-strong hover:text-ink-primary'
              }`}
            >
              <span>{item.label}</span>
              {item.id === 'quality' && qualityAlertCount > 0 ? (
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">
                  {qualityAlertCount}
                </span>
              ) : null}
            </a>
          );
        })}
      </div>
    </nav>
  );
}
