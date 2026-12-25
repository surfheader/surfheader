import { X } from 'lucide-react';
import type { RowPatch } from '@/lib/profiles/rows';
import type { QueryParamOperation, QueryParamRule } from '@/lib/profiles/types';
import { getQueryParamProblem } from '@/lib/rules/queryParams';
import IconButton from './IconButton';
import Switch from './Switch';

export interface QueryParamRowProps {
  param: QueryParamRule;
  autoFocus?: boolean;
  onChange: (patch: RowPatch<QueryParamRule>) => void;
  onRemove: () => void;
}

const inputClass =
  'min-w-0 rounded-md border bg-transparent px-2 py-1 font-mono text-xs focus-visible:outline-2 focus-visible:outline-sky-500 aria-invalid:border-amber-500 border-slate-300 dark:border-slate-700 dark:aria-invalid:border-amber-500';

export default function QueryParamRow({
  param,
  autoFocus,
  onChange,
  onRemove,
}: QueryParamRowProps) {
  const problem = getQueryParamProblem(param);
  const problemId = problem ? `${param.id}-problem` : undefined;
  const invalid = (field: NonNullable<typeof problem>['field']) => ({
    'aria-invalid': problem?.field === field,
    'aria-describedby': problem?.field === field ? problemId : undefined,
  });
  const setting = param.operation === 'set';

  return (
    <li className="space-y-1">
      <div className={`flex items-center gap-1.5 ${param.enabled ? '' : 'opacity-50'}`}>
        <Switch
          label={`Enable query parameter ${param.name || '(empty)'}`}
          checked={param.enabled}
          onChange={(enabled) => onChange({ enabled })}
        />
        <input
          aria-label="Parameter name"
          {...invalid('name')}
          autoFocus={autoFocus}
          spellCheck={false}
          value={param.name}
          placeholder="debug"
          onChange={(e) => onChange({ name: e.target.value })}
          className={`${inputClass} w-1/3`}
        />
        <select
          aria-label="Parameter change"
          value={param.operation}
          onChange={(e) => onChange({ operation: e.target.value as QueryParamOperation })}
          className={`${inputClass} shrink-0 font-sans`}
        >
          <option value="set">Set</option>
          <option value="remove">Remove</option>
        </select>
        {setting ? (
          <input
            aria-label="Parameter value"
            {...invalid('value')}
            spellCheck={false}
            value={param.value}
            placeholder="1"
            onChange={(e) => onChange({ value: e.target.value })}
            className={`${inputClass} flex-1`}
          />
        ) : (
          <span className="flex-1 px-2 text-xs text-slate-400 dark:text-slate-500">
            from every matching URL
          </span>
        )}
        <IconButton label="Remove query parameter" onClick={onRemove}>
          <X aria-hidden size={14} />
        </IconButton>
      </div>
      {setting && (
        <label className="flex items-center gap-1.5 pl-[42px] text-[11px] text-slate-500 dark:text-slate-400">
          <input
            type="checkbox"
            checked={param.onlyIfPresent}
            onChange={(e) => onChange({ onlyIfPresent: e.target.checked })}
            className="accent-sky-600"
          />
          Only if the URL already has it
        </label>
      )}
      {problem && (
        <p id={problemId} className="pl-[42px] text-[11px] text-amber-700 dark:text-amber-400">
          {problem.message}
        </p>
      )}
    </li>
  );
}
