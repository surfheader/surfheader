import { SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';
import type { RowPatch } from '@/lib/profiles/rows';
import type { SameSite, SetCookieRule } from '@/lib/profiles/types';
import { getSetCookieProblem } from '@/lib/rules/setCookies';
import IconButton from './IconButton';
import Switch from './Switch';

export interface SetCookieRowProps {
  cookie: SetCookieRule;
  autoFocus?: boolean;
  onChange: (patch: RowPatch<SetCookieRule>) => void;
  onRemove: () => void;
}

const inputClass =
  'min-w-0 rounded-md border bg-transparent px-2 py-1 font-mono text-xs focus-visible:outline-2 focus-visible:outline-sky-500 aria-invalid:border-amber-500 border-slate-300 dark:border-slate-700 dark:aria-invalid:border-amber-500';

const labelClass = 'flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400';

const SAME_SITE_OPTIONS: { value: SameSite; label: string }[] = [
  { value: '', label: 'Default' },
  { value: 'Lax', label: 'Lax' },
  { value: 'Strict', label: 'Strict' },
  { value: 'None', label: 'None' },
];

/** The cookie's attributes in brief, e.g. "Path=/ · 1 hour · HttpOnly". */
function summarize(cookie: SetCookieRule): string {
  const parts: string[] = [];
  if (cookie.path.trim()) parts.push(`Path=${cookie.path.trim()}`);
  if (cookie.domain.trim()) parts.push(`Domain=${cookie.domain.trim()}`);
  parts.push(cookie.maxAge === null ? 'Session' : `Max-Age=${cookie.maxAge}`);
  if (cookie.secure) parts.push('Secure');
  if (cookie.httpOnly) parts.push('HttpOnly');
  if (cookie.sameSite) parts.push(`SameSite=${cookie.sameSite}`);
  return parts.join(' · ');
}

export default function SetCookieRow({ cookie, autoFocus, onChange, onRemove }: SetCookieRowProps) {
  const [open, setOpen] = useState(false);
  const problem = getSetCookieProblem(cookie);
  const problemId = problem ? `${cookie.id}-problem` : undefined;
  const optionsId = `${cookie.id}-options`;
  const invalid = (field: NonNullable<typeof problem>['field']) => ({
    'aria-invalid': problem?.field === field,
    'aria-describedby': problem?.field === field ? problemId : undefined,
  });
  // Show the options whenever one of them needs fixing.
  const showOptions = open || (problem !== null && !['name', 'value'].includes(problem.field));

  return (
    <li className="space-y-1">
      <div className={`flex items-center gap-1.5 ${cookie.enabled ? '' : 'opacity-50'}`}>
        <Switch
          label={`Enable cookie ${cookie.name || '(empty)'}`}
          checked={cookie.enabled}
          onChange={(enabled) => onChange({ enabled })}
        />
        <input
          aria-label="Cookie name"
          {...invalid('name')}
          autoFocus={autoFocus}
          spellCheck={false}
          value={cookie.name}
          placeholder="session_id"
          onChange={(e) => onChange({ name: e.target.value })}
          className={`${inputClass} w-2/5`}
        />
        <span aria-hidden className="font-mono text-xs text-slate-400">
          =
        </span>
        <input
          aria-label="Cookie value"
          {...invalid('value')}
          spellCheck={false}
          value={cookie.value}
          placeholder="abc123"
          onChange={(e) => onChange({ value: e.target.value })}
          className={`${inputClass} flex-1`}
        />
        <IconButton
          label={showOptions ? 'Hide cookie options' : 'Show cookie options'}
          aria-expanded={showOptions}
          aria-controls={optionsId}
          onClick={() => setOpen(!showOptions)}
        >
          <SlidersHorizontal aria-hidden size={14} />
        </IconButton>
        <IconButton label="Remove cookie" onClick={onRemove}>
          <X aria-hidden size={14} />
        </IconButton>
      </div>
      {showOptions ? (
        <div
          id={optionsId}
          className="grid grid-cols-2 gap-x-3 gap-y-1.5 pl-[42px] pr-[64px] pt-0.5"
        >
          <label className={labelClass}>
            <span className="w-14 shrink-0">Path</span>
            <input
              {...invalid('path')}
              spellCheck={false}
              value={cookie.path}
              placeholder="/"
              onChange={(e) => onChange({ path: e.target.value })}
              className={`${inputClass} w-full`}
            />
          </label>
          <label className={labelClass}>
            <span className="w-14 shrink-0">Domain</span>
            <input
              {...invalid('domain')}
              spellCheck={false}
              value={cookie.domain}
              placeholder="This site"
              onChange={(e) => onChange({ domain: e.target.value })}
              className={`${inputClass} w-full`}
            />
          </label>
          <label className={labelClass}>
            <span className="w-14 shrink-0">Max-Age</span>
            <input
              {...invalid('maxAge')}
              type="number"
              min={0}
              step={1}
              value={cookie.maxAge ?? ''}
              placeholder="Session"
              onChange={(e) =>
                onChange({ maxAge: e.target.value === '' ? null : Number(e.target.value) })
              }
              className={`${inputClass} w-full`}
            />
          </label>
          <label className={labelClass}>
            <span className="w-14 shrink-0">SameSite</span>
            <select
              value={cookie.sameSite}
              onChange={(e) => onChange({ sameSite: e.target.value as SameSite })}
              className={`${inputClass} w-full font-sans`}
            >
              {SAME_SITE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <div className="col-span-2 flex gap-4">
            <label className={labelClass}>
              <input
                type="checkbox"
                {...invalid('secure')}
                checked={cookie.secure}
                onChange={(e) => onChange({ secure: e.target.checked })}
                className="accent-sky-600"
              />
              Secure
            </label>
            <label className={labelClass}>
              <input
                type="checkbox"
                checked={cookie.httpOnly}
                onChange={(e) => onChange({ httpOnly: e.target.checked })}
                className="accent-sky-600"
              />
              HttpOnly
            </label>
          </div>
        </div>
      ) : (
        <p className="pl-[42px] font-mono text-[11px] text-slate-400 dark:text-slate-500">
          {summarize(cookie)}
        </p>
      )}
      {problem && (
        <p id={problemId} className="pl-[42px] text-[11px] text-amber-700 dark:text-amber-400">
          {problem.message}
        </p>
      )}
    </li>
  );
}
