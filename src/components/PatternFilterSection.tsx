import type { ReactNode } from 'react';
import type { RowPatch } from '@/lib/profiles/rows';
import type { UrlFilter } from '@/lib/profiles/types';
import PatternFilterRow, { type PatternFilterRowProps } from './PatternFilterRow';

export interface PatternFilterSectionProps extends Pick<
  PatternFilterRowProps,
  'inputLabel' | 'kindLabel' | 'placeholder' | 'isValid' | 'invalidMessage'
> {
  title: string;
  description: ReactNode;
  addLabel: string;
  filters: UrlFilter[];
  focusFilterId: string | null;
  onAdd: () => void;
  onChange: (id: string, patch: RowPatch<UrlFilter>) => void;
  onRemove: (id: string) => void;
}

/** A titled list of include or exclude entries, with a button to add one. */
export default function PatternFilterSection({
  title,
  description,
  addLabel,
  filters,
  focusFilterId,
  onAdd,
  onChange,
  onRemove,
  ...rowProps
}: PatternFilterSectionProps) {
  return (
    <section aria-label={title} className="space-y-1.5">
      <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">{title}</h3>
      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>
      {filters.length > 0 && (
        <ul className="space-y-1.5">
          {filters.map((filter) => (
            <PatternFilterRow
              key={filter.id}
              {...rowProps}
              filter={filter}
              autoFocus={filter.id === focusFilterId}
              onChange={(patch) => onChange(filter.id, patch)}
              onRemove={() => onRemove(filter.id)}
            />
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={onAdd}
        className="rounded-md px-2 py-1 text-xs font-medium text-sky-700 hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-sky-500 dark:text-sky-400 dark:hover:bg-sky-500/10"
      >
        {addLabel}
      </button>
    </section>
  );
}
