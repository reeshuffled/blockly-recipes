import { useState, useRef } from 'react';
import type { SavedRecipe } from '../model/types.ts';

interface RecipeListProps {
  recipes: SavedRecipe[];
  currentId: string | null;
  title: string;
  baseServings: number;
  onTitleChange: (title: string) => void;
  onBaseServingsChange: (n: number) => void;
  onNew: () => void;
  onExport: (format: 'md' | 'json') => void;
  onImport: (file: File) => void;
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
  onExport,
  onImport,
  onLoad,
  onDelete,
}: RecipeListProps) {
  const [exportFormat, setExportFormat] = useState<'md' | 'json'>('md');
  const importRef = useRef<HTMLInputElement>(null);

  function handleImportChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) onImport(file);
    e.target.value = '';
  }

  return (
    <div className="recipe-toolbar">
      <input
        type="text"
        className="recipe-title-input"
        placeholder="Recipe title…"
        value={title}
        onChange={(e) => onTitleChange(e.target.value)}
      />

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

      <button type="button" className="btn btn-secondary" onClick={onNew}>
        + New
      </button>
      <button type="button" className="btn btn-secondary" onClick={() => importRef.current?.click()}>
        📥 Import
      </button>
      <input
        ref={importRef}
        type="file"
        accept=".json"
        style={{ display: 'none' }}
        onChange={handleImportChange}
      />

      <button type="button" className="btn btn-primary" onClick={() => onExport(exportFormat)}>
        📤 Export
      </button>
      <select
        className="export-format-select"
        value={exportFormat}
        onChange={(e) => setExportFormat(e.target.value as 'md' | 'json')}
      >
        <option value="md">Markdown</option>
        <option value="json">JSON</option>
      </select>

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
