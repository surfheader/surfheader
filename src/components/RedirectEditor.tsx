import { useState } from 'react';
import { createRedirectRule } from '@/lib/profiles/factories';
import { addRow, removeRow, updateRow } from '@/lib/profiles/rows';
import type { RedirectRule } from '@/lib/profiles/types';
import RedirectRow from './RedirectRow';

export interface RedirectEditorProps {
  redirects: RedirectRule[];
  onEdit: (edit: (redirects: RedirectRule[]) => RedirectRule[]) => void;
}

const codeClass =
  'rounded bg-slate-100 px-1 font-mono text-[11px] whitespace-nowrap dark:bg-slate-800';

/** A profile's redirects. */
export default function RedirectEditor({ redirects, onEdit }: RedirectEditorProps) {
  const [focusId, setFocusId] = useState<string | null>(null);

  const add = () => {
    const redirect = createRedirectRule();
    onEdit((list) => addRow(list, redirect));
    setFocusId(redirect.id);
  };

  return (
    <section aria-label="Redirects" className="space-y-2">
      <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">Redirects</h3>
      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        Sends requests that start with one URL to another, keeping the rest of the path, e.g.{' '}
        <code className={codeClass}>https://api.example.com</code> →{' '}
        <code className={codeClass}>http://localhost:3000</code>. Turn on{' '}
        <code className={codeClass}>.*</code> to use a regex with{' '}
        <code className={codeClass}>$1</code> groups. Request type, tab, time, and exclude filters
        apply.
      </p>
      {redirects.length === 0 ? (
        <p className="py-2 text-xs text-slate-400 dark:text-slate-500">
          No redirects in this profile yet.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {redirects.map((redirect) => (
            <RedirectRow
              key={redirect.id}
              redirect={redirect}
              autoFocus={redirect.id === focusId}
              onChange={(patch) => onEdit((list) => updateRow(list, redirect.id, patch))}
              onRemove={() => onEdit((list) => removeRow(list, redirect.id))}
            />
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={add}
        className="rounded-md px-2 py-1 text-xs font-medium text-sky-700 hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-sky-500 dark:text-sky-400 dark:hover:bg-sky-500/10"
      >
        + Add redirect
      </button>
    </section>
  );
}
