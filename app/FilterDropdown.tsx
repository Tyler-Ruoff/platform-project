/* One dropdown menu. We use it twice on the Workout Generator page:
   once for muscle group and once for equipment. */
export default function FilterDropdown({ label, options, value, onPick }:
  { label: string; options: { id: number; name: string }[]; value: string; onPick: (value: string) => void }) {

  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      <span className="relative">
        <select
          value={value}
          onChange={(e) => onPick(e.target.value)}
          className="w-full cursor-pointer appearance-none rounded-lg border border-border bg-background px-3 py-2.5 pr-10 text-base font-normal text-foreground transition-colors hover:border-brand-500 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <option value="">Any</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
        {/* custom arrow, since appearance-none hides the browser's default one */}
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-muted"
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
            clipRule="evenodd"
          />
        </svg>
      </span>
    </label>
  );
}
