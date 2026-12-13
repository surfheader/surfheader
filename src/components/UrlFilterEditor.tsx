import { useState } from 'react';
import { createUrlFilter } from '@/lib/profiles/factories';
import { addRow, removeRow, updateRow } from '@/lib/profiles/rows';
import type { UrlFilter, UrlFilterType } from '@/lib/profiles/types';
import { isSupportedRegex, isValidUrlPattern } from '@/lib/rules/urlFilters';
import PatternFilterSection from './PatternFilterSection';

export interface UrlFilterEditorProps {
  filters: UrlFilter[];
  onEdit: (edit: (filters: UrlFilter[]) => UrlFilter[]) => void;
}

const codeClass =
  'rounded bg-slate-100 px-1 font-mono text-[11px] whitespace-nowrap dark:bg-slate-800';

/** Include and exclude URL filters for one profile. */
export default function UrlFilterEditor({ filters, onEdit }: UrlFilterEditorProps) {
  const [focusFilterId, setFocusFilterId] = useState<string | null>(null);

  const add = (type: UrlFilterType) => {
    const filter = createUrlFilter(type);
    onEdit((list) => addRow(list, filter));
    setFocusFilterId(filter.id);
  };
  const change = (id: string, patch: Partial<UrlFilter>) =>
    onEdit((list) => updateRow(list, id, patch));
  const remove = (id: string) => onEdit((list) => removeRow(list, id));

  return (
    <div className="space-y-5">
      <PatternFilterSection
        title="Only apply to"
        description={
          <>
            With none, headers apply to every URL. <code className={codeClass}>*</code> matches
            anything, and patterns can match anywhere in the URL, e.g.{' '}
            <code className={codeClass}>*://localhost:3000/*</code> or{' '}
            <code className={codeClass}>||api.example.com^</code>.
          </>
        }
        inputLabel="Include pattern"
        kindLabel="include filter"
        placeholder="*://localhost:3000/*"
        isValid={isValidUrlPattern}
        invalidMessage="Invalid pattern (no spaces or non-ASCII characters): filter is ignored"
        addLabel="+ Add include pattern"
        filters={filters.filter((f) => f.type === 'include')}
        focusFilterId={focusFilterId}
        onAdd={() => add('include')}
        onChange={change}
        onRemove={remove}
      />
      <PatternFilterSection
        title="Never apply to"
        description={
          <>
            Regular expressions, e.g. <code className={codeClass}>^https://prod\.</code>. A matching
            URL skips this profile <strong>and every lower-priority profile</strong> (always-on
            profiles rank below the selected one).
          </>
        }
        inputLabel="Exclude regex"
        kindLabel="exclude filter"
        placeholder="^https://prod\."
        isValid={isSupportedRegex}
        invalidMessage="Unsupported regex (no lookarounds or backreferences): filter is ignored"
        addLabel="+ Add exclude regex"
        filters={filters.filter((f) => f.type === 'exclude')}
        focusFilterId={focusFilterId}
        onAdd={() => add('exclude')}
        onChange={change}
        onRemove={remove}
      />
    </div>
  );
}
