import { useState } from 'react';
import { createCookieRule } from '@/lib/profiles/factories';
import { addRow, removeRow, updateRow } from '@/lib/profiles/rows';
import type { CookieRule } from '@/lib/profiles/types';
import CookieRow from './CookieRow';

export interface CookieEditorProps {
  cookies: CookieRule[];
  onEdit: (edit: (cookies: CookieRule[]) => CookieRule[]) => void;
}

/** Cookies a profile adds to requests. */
export default function CookieEditor({ cookies, onEdit }: CookieEditorProps) {
  const [focusId, setFocusId] = useState<string | null>(null);

  const add = () => {
    const cookie = createCookieRule();
    onEdit((list) => addRow(list, cookie));
    setFocusId(cookie.id);
  };

  return (
    <section aria-label="Send cookies" className="space-y-2">
      <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">Send cookies</h3>
      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        Adds cookies to matching requests, after the ones the site already set. A site cookie with
        the same name is still sent too, and comes first.
      </p>
      {cookies.length === 0 ? (
        <p className="py-2 text-xs text-slate-400 dark:text-slate-500">No cookies sent yet.</p>
      ) : (
        <ul className="space-y-1.5">
          {cookies.map((cookie) => (
            <CookieRow
              key={cookie.id}
              cookie={cookie}
              autoFocus={cookie.id === focusId}
              onChange={(patch) => onEdit((list) => updateRow(list, cookie.id, patch))}
              onRemove={() => onEdit((list) => removeRow(list, cookie.id))}
            />
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={add}
        className="rounded-md px-2 py-1 text-xs font-medium text-sky-700 hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-sky-500 dark:text-sky-400 dark:hover:bg-sky-500/10"
      >
        + Add cookie
      </button>
    </section>
  );
}
