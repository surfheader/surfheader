import { useState } from 'react';
import { createQueryParamRule } from '@/lib/profiles/factories';
import { addRow, removeRow, updateRow } from '@/lib/profiles/rows';
import type { QueryParamRule } from '@/lib/profiles/types';
import QueryParamRow from './QueryParamRow';

export interface QueryParamEditorProps {
  params: QueryParamRule[];
  onEdit: (edit: (params: QueryParamRule[]) => QueryParamRule[]) => void;
}

/** Query parameters a profile sets or removes on matching request URLs. */
export default function QueryParamEditor({ params, onEdit }: QueryParamEditorProps) {
  const [focusId, setFocusId] = useState<string | null>(null);

  const add = () => {
    const param = createQueryParamRule();
    onEdit((list) => addRow(list, param));
    setFocusId(param.id);
  };

  return (
    <section aria-label="Query parameters" className="space-y-2">
      <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">Query parameters</h3>
      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        Sets or removes query parameters on matching request URLs. The browser redirects to the
        changed URL, so pages show it in the address bar. Every filter applies.
      </p>
      {params.length === 0 ? (
        <p className="py-2 text-xs text-slate-400 dark:text-slate-500">
          No query parameters changed yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {params.map((param) => (
            <QueryParamRow
              key={param.id}
              param={param}
              autoFocus={param.id === focusId}
              onChange={(patch) => onEdit((list) => updateRow(list, param.id, patch))}
              onRemove={() => onEdit((list) => removeRow(list, param.id))}
            />
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={add}
        className="rounded-md px-2 py-1 text-xs font-medium text-sky-700 hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-sky-500 dark:text-sky-400 dark:hover:bg-sky-500/10"
      >
        + Add query parameter
      </button>
    </section>
  );
}
