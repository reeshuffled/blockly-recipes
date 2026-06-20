// Aggregates all ingredients from a recipe tree into a shopping list.
// Items with the same name AND unit are summed; different units are kept separate.
// Ingredients now live inside action InputValues, not as top-level nodes.

import type { RecipeNode, UnitType } from '../model/types.ts';

export interface ShoppingItem {
  name: string;
  amount: number;
  unit: UnitType;
}

/** Aggregate ingredients from a recipe's nodes at the given scale factor. */
export function buildShoppingList(nodes: RecipeNode[], scale: number): ShoppingItem[] {
  // Map key: "name||unit" → running total
  const totals = new Map<string, ShoppingItem>();

  function addIngredient(name: string, amount: number, unit: UnitType): void {
    const key = `${name.toLowerCase()}||${unit}`;
    const existing = totals.get(key);
    if (existing) {
      existing.amount += amount * scale;
    } else {
      totals.set(key, { name, amount: amount * scale, unit });
    }
  }

  function collect(nodeList: RecipeNode[]): void {
    for (const node of nodeList) {
      switch (node.kind) {
        case 'action': {
          for (const inp of node.inputs) {
            if (inp.kind === 'ingredient') {
              addIngredient(inp.name, inp.amount, inp.unit);
            } else if (inp.kind === 'list') {
              for (const item of inp.items) {
                if (item.kind === 'ingredient') addIngredient(item.name, item.amount, item.unit);
              }
            }
          }
          break;
        }
        case 'loop':
        case 'conditional':
          collect(node.body);
          break;
        case 'parallel':
          collect(node.trackA);
          collect(node.trackB);
          break;
        default:
          break;
      }
    }
  }

  collect(nodes);
  return Array.from(totals.values()).sort((a, b) => a.name.localeCompare(b.name));
}
