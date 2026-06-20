// localStorage persistence for saved recipes and the action vocabulary.
// Uses Blockly's JSON serialization format for workspace state.
// All reads/writes go through these functions to keep localStorage access
// centralised and easy to swap out later.

import type { ActionDef, SavedRecipe } from '../model/types.ts';
import { BUILT_IN_ACTION_DEFS } from '../blocks/actionDefs.ts';

// ── Vocabulary ───────────────────────────────────────────────────────────────

const VOCABULARY_KEY = 'recipe_vocabulary';

/** Load the action vocabulary. Returns built-in seed on first run. */
export function loadVocabulary(): ActionDef[] {
  try {
    const raw = localStorage.getItem(VOCABULARY_KEY);
    if (!raw) return BUILT_IN_ACTION_DEFS;
    return JSON.parse(raw) as ActionDef[];
  } catch {
    return BUILT_IN_ACTION_DEFS;
  }
}

/** Persist the full action vocabulary (replaces existing). */
export function saveVocabulary(defs: ActionDef[]): void {
  localStorage.setItem(VOCABULARY_KEY, JSON.stringify(defs));
}

const RECIPE_IDS_KEY = 'recipe_ids';
const recipeKey = (id: string) => `recipe_${id}`;

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function loadRecipeIds(): string[] {
  try {
    const raw = localStorage.getItem(RECIPE_IDS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function saveRecipeIds(ids: string[]): void {
  localStorage.setItem(RECIPE_IDS_KEY, JSON.stringify(ids));
}

export function loadRecipe(id: string): SavedRecipe | null {
  try {
    const raw = localStorage.getItem(recipeKey(id));
    return raw ? (JSON.parse(raw) as SavedRecipe) : null;
  } catch {
    return null;
  }
}

export function loadAllRecipes(): SavedRecipe[] {
  return loadRecipeIds()
    .map(loadRecipe)
    .filter((r): r is SavedRecipe => r !== null);
}

/** Create or update a saved recipe. Returns the recipe with its final id. */
export function saveRecipe(recipe: Omit<SavedRecipe, 'id' | 'updatedAt'> & { id?: string }): SavedRecipe {
  const id = recipe.id ?? generateId();
  const saved: SavedRecipe = {
    ...recipe,
    id,
    updatedAt: new Date().toISOString(),
  };
  localStorage.setItem(recipeKey(id), JSON.stringify(saved));

  const ids = loadRecipeIds();
  if (!ids.includes(id)) {
    saveRecipeIds([...ids, id]);
  }
  return saved;
}

export function deleteRecipe(id: string): void {
  localStorage.removeItem(recipeKey(id));
  saveRecipeIds(loadRecipeIds().filter((i) => i !== id));
}

// ── Last open ────────────────────────────────────────────────────────────────

const LAST_OPEN_KEY = 'recipe_last_open';

export function loadLastOpenId(): string | null {
  return localStorage.getItem(LAST_OPEN_KEY);
}

export function saveLastOpenId(id: string | null): void {
  if (id === null) localStorage.removeItem(LAST_OPEN_KEY);
  else localStorage.setItem(LAST_OPEN_KEY, id);
}
