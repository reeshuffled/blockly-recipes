// Sidebar/toolbar for managing saved recipes:
// New, Save (with title + servings), Load, Delete.

import type { SavedRecipe } from '../model/types.ts';

interface RecipeListProps {
  recipes: SavedRecipe[];
  currentId: string | null;
  title: string;
  baseServings: number;
  onTitleChange: (title: string) => void;
  onBaseServingsChange: (n: number) => void;
  onNew: () => void;
  onSave: () => void;
  onLoad: (id: string) => void;
  onDelete: (id: string) => void;
}

export function RecipeList({
  recipes,
  currentId,
  title,
  baseServings,
  onTitleChange,
  onBaseServingsChange,
  onNew,
  onSave,
  onLoad,
  onDelete,
}: RecipeListProps) {
  return (
    <div className="recipe-toolbar">
      {/* Recipe title */}
      <input
        type="text"
        className="recipe-title-input"
        placeholder="Recipe title…"
        value={title}
        onChange={(e) => onTitleChange(e.target.value)}
      />

      {/* Base servings */}
      <label className="base-servings-label">
        Base servings:
        <input
          type="number"
          min={1}
          max={100}
          value={baseServings}
          className="base-servings-input"
          onChange={(e) => {
            const n = parseInt(e.target.value, 10);
            if (!isNaN(n) && n >= 1) onBaseServingsChange(n);
          }}
        />
      </label>

      {/* Actions */}
      <button type="button" className="btn btn-secondary" onClick={onNew}>
        + New
      </button>
      <button type="button" className="btn btn-primary" onClick={onSave}>
        💾 Save
      </button>

      {/* Saved recipes dropdown */}
      {recipes.length > 0 && (
        <select
          className="recipe-select"
          value={currentId ?? ''}
          onChange={(e) => {
            if (e.target.value) onLoad(e.target.value);
          }}
        >
          <option value="">Open saved recipe…</option>
          {recipes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.title || 'Untitled'} ({r.baseServings} servings)
            </option>
          ))}
        </select>
      )}

      {/* Delete current recipe */}
      {currentId && (
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => onDelete(currentId)}
        >
          🗑 Delete
        </button>
      )}
    </div>
  );
}
