// Numeric input that controls the serving count for live scaling.
// Changing this re-renders the preview without recompiling the recipe model.

interface ServingsControlProps {
  value: number;
  onChange: (value: number) => void;
}

export function ServingsControl({ value, onChange }: ServingsControlProps) {
  return (
    <div className="servings-control">
      <label htmlFor="servings-input">Serves:</label>
      <button
        type="button"
        aria-label="fewer servings"
        onClick={() => onChange(Math.max(1, value - 1))}
      >
        −
      </button>
      <input
        id="servings-input"
        type="number"
        min={1}
        max={100}
        value={value}
        onChange={(e) => {
          const n = parseInt(e.target.value, 10);
          if (!isNaN(n) && n >= 1) onChange(n);
        }}
      />
      <button
        type="button"
        aria-label="more servings"
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}
