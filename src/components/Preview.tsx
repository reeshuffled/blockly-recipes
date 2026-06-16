// Live preview panel: renders the current recipe as human-readable text
// and shows an aggregated shopping list. Re-renders on every workspace change
// or servings adjustment, without recompiling the workspace.

import { useState } from 'react';
import type { Recipe } from '../model/types.ts';
import { renderText } from '../render/renderText.ts';
import { buildShoppingList } from '../render/shoppingList.ts';
import { formatAmount } from '../render/renderText.ts';
import { ServingsControl } from './ServingsControl.tsx';

interface PreviewProps {
  recipe: Recipe;
  servings: number;
  warnings: { blockId: string; message: string }[];
  onServingsChange: (n: number) => void;
}

export function Preview({ recipe, servings, warnings, onServingsChange }: PreviewProps) {
  const [showShoppingList, setShowShoppingList] = useState(false);
  const [showWarnings, setShowWarnings] = useState(true);

  const text = renderText(recipe, servings);
  const scale = recipe.baseServings > 0 ? servings / recipe.baseServings : 1;
  const shoppingList = buildShoppingList(recipe.nodes, scale);

  return (
    <div className="preview-panel">
      <div className="preview-header">
        <ServingsControl value={servings} onChange={onServingsChange} />
      </div>

      <pre className="preview-text">{text || '← Drag blocks to build your recipe'}</pre>

      {warnings.length > 0 && (
        <div className="warnings-section">
          <button
            type="button"
            className="toggle-btn toggle-btn--warn"
            onClick={() => setShowWarnings((s) => !s)}
          >
            {showWarnings ? '▲' : '▼'} ⚠ {warnings.length} warning{warnings.length !== 1 ? 's' : ''}
          </button>
          {showWarnings && (
            <ul className="warnings-list">
              {warnings.map((w, i) => (
                <li key={i} className="warning-item">
                  {w.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="shopping-list-section">
        <button
          type="button"
          className="toggle-btn"
          onClick={() => setShowShoppingList((s) => !s)}
        >
          {showShoppingList ? '▲' : '▼'} Shopping list
          {shoppingList.length > 0 ? ` (${shoppingList.length} items)` : ''}
        </button>

        {showShoppingList && (
          <ul className="shopping-list">
            {shoppingList.length === 0 ? (
              <li className="empty">No ingredients yet</li>
            ) : (
              shoppingList.map((item, i) => (
                <li key={i}>
                  {formatAmount(item.amount)} {item.unit} {item.name}
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
