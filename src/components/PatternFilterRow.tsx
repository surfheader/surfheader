import { X } from 'lucide-react';
import type { RowPatch } from '@/lib/profiles/rows';
import type { UrlFilter } from '@/lib/profiles/types';
import Chip from './Chip';
import IconButton from './IconButton';
import Switch from './Switch';

export interface PatternFilterRowProps {
  filter: UrlFilter;
  /** Accessible name of the text field, e.g. "Include pattern". */
  inputLabel: string;
  /** Names the row for its switch, e.g. "include filter" → "Enable include filter a.test". */
  kindLabel: string;
  placeholder: string;
  isValid: (pattern: string) => boolean;
  /** Shown when the pattern isn't valid. */
  invalidMessage: string;
  autoFocus?: boolean;
  onChange: (patch: RowPatch<UrlFilter>) => void;
  onRemove: () => void;
}

/** One include or exclude entry: an on/off switch, the pattern, and a remove button. */
export default function PatternFilterRow({
  filter,
  inputLabel,
  kindLabel,
  placeholder,
  isValid,
  invalidMessage,
  autoFocus,
  onChange,
  onRemove,
}: PatternFilterRowProps) {
  const pattern = filter.pattern.trim();
  const invalid = pattern !== '' && !isValid(pattern);

  return (
    <li
      className={`rounded-lg border border-slate-200 bg-white transition-opacity dark:border-slate-800 dark:bg-slate-950 ${
        filter.enabled ? '' : 'opacity-55'
      }`}
    >
      <div className="flex items-center gap-1.5 p-1.5">
        <Switch
          checked={filter.enabled}
          onChange={(enabled) => onChange({ enabled })}
          label={`Enable ${kindLabel} ${pattern}`.trim()}
        />
        <input
          aria-label={inputLabel}
          value={filter.pattern}
          onChange={(e) => onChange({ pattern: e.target.value })}
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          spellCheck={false}
          autoFocus={autoFocus}
          className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 font-mono text-[13px] outline-none placeholder:font-sans placeholder:text-slate-400 hover:border-slate-200 focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-500/30 aria-invalid:border-red-400 dark:hover:border-slate-700 dark:focus:bg-slate-900 dark:placeholder:text-slate-500"
        />
        <IconButton
          label="Remove filter"
          onClick={onRemove}
          className="hover:text-red-600 dark:hover:text-red-400"
        >
          <X aria-hidden size={16} />
        </IconButton>
      </div>
      {invalid && (
        <div className="pr-1.5 pb-1.5 pl-12">
          <Chip tone="warn">{invalidMessage}</Chip>
        </div>
      )}
    </li>
  );
}
