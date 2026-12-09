/* Shared looks for the form fields. They are exported so the "Number of exercises"
   select on the page can use the exact same styling as the dropdowns made here. */

// The small uppercase label above a field.
export const fieldLabelStyle = "text-xs font-semibold uppercase tracking-widest text-muted";

// Goes on a wrapper around the <select>. The "after:" classes draw the little down arrow
// on the right, because appearance-none (below) hides the browser's own arrow.
export const selectArrowStyle =
  "relative block after:pointer-events-none after:absolute after:right-4 after:top-1/2 after:size-2 after:-translate-y-3/4 after:rotate-45 after:border-r-2 after:border-b-2 after:border-muted after:content-['']";

// The dark, bordered, rounded dropdown itself.
export const selectStyle =
  "w-full cursor-pointer appearance-none rounded-lg border border-border bg-raised py-3 pr-10 pl-4 text-base text-white transition-colors hover:border-accent/60 focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-accent/40 disabled:cursor-not-allowed disabled:opacity-60";

/* One dropdown menu. We use it twice on the Workout Generator page:
   once for muscle group and once for equipment. */
export default function FilterDropdown({ label, options, value, onPick }:
  { label: string; options: { id: number; name: string }[]; value: string; onPick: (value: string) => void }) {

  return (
    <label className="flex flex-col gap-2">
      <span className={fieldLabelStyle}>{label}</span>
      <span className={selectArrowStyle}>
        <select value={value} onChange={(e) => onPick(e.target.value)} className={selectStyle}>
          <option value="">Any</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}
