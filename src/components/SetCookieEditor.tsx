import { useState } from 'react';
import { createSetCookieRule } from '@/lib/profiles/factories';
import { addRow, removeRow, updateRow } from '@/lib/profiles/rows';
import type { SetCookieRule } from '@/lib/profiles/types';
import SetCookieRow from './SetCookieRow';

export interface SetCookieEditorProps {
  cookies: SetCookieRule[];
  onEdit: (edit: (cookies: SetCookieRule[]) => SetCookieRule[]) => void;
}

/** Cookies a profile adds to responses, so the browser saves them. */
export default function SetCookieEditor({ cookies, onEdit }: SetCookieEditorProps) {
  const [focusId, setFocusId] = useState<string | null>(null);

  const add = () => {
    const cookie = createSetCookieRule();
    onEdit((list) => addRow(list, cookie));
    setFocusId(cookie.id);
  };

  return (
    <section aria-label="Set cookies" className="space-y-2">
      <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">Set cookies</h3>
      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        Sets cookies in the browser from matching responses, as if the site had set them. The
        site&apos;s own cookies are still set too.
      </p>
      {cookies.length === 0 ? (
        <p className="py-2 text-xs text-slate-400 dark:text-slate-500">No cookies set yet.</p>
      ) : (
        <ul className="space-y-2">
          {cookies.map((cookie) => (
            <SetCookieRow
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
        + Set cookie
      </button>
    </section>
  );
}
