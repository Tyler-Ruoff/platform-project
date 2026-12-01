/* One dropdown menu. We use it twice on the Workout Generator page:
   once for muscle group and once for equipment. */
export default function FilterDropdown({ label, options, value, onPick }:
  { label: string; options: { id: number; name: string }[]; value: string; onPick: (value: string) => void }) {

  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onPick(e.target.value)}>
        <option value="">Any</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </label>
  );
}
