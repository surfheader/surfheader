export interface ChipFilterProps<T extends string> {
  /** Section heading, also its accessible name. */
  title: string;
  options: { value: T; label: string }[];
  /** The chosen values; empty means no limit. */
  value: T[];
  onChange: (value: T[]) => void;
  /** Shown when nothing is chosen. */
  allHint: string;
  /** Shown when some values are chosen. */
  someHint: string;
}

/** Toggle chips that limit a profile to some of a set of values, e.g. request types. */
export default function ChipFilter<T extends string>({
  title,
  options,
  value,
  onChange,
  allHint,
  someHint,
}: ChipFilterProps<T>) {
  const toggle = (option: T) =>
    onChange(value.includes(option) ? value.filter((v) => v !== option) : [...value, option]);

  return (
    <section aria-label={title} className="space-y-1.5">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">{title}</h3>
        {value.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="rounded-md px-2 py-0.5 text-xs font-medium text-sky-700 hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-sky-500 dark:text-sky-400 dark:hover:bg-sky-500/10"
          >
            Clear
          </button>
        )}
      </div>
      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        {value.length === 0 ? allHint : someHint}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {options.map(({ value: option, label }) => {
          const pressed = value.includes(option);
          return (
            <button
              key={option}
              type="button"
              aria-pressed={pressed}
              onClick={() => toggle(option)}
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-500 ${
                pressed
                  ? 'border-sky-500 bg-sky-500 text-white dark:border-sky-400 dark:bg-sky-500/80'
                  : 'border-slate-300 text-slate-600 hover:border-slate-400 hover:text-slate-800 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-500 dark:hover:text-slate-100'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
