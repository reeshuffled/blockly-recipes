// Core data model for the recipe builder.
// The walker produces RecipeNode[] from the Blockly workspace;
// renderers consume Recipe to produce text or shopping lists.

export const UNITS = [
  'cups', 'tbsp', 'tsp', 'fl oz', 'oz', 'lb',
  'g', 'kg', 'ml', 'L', 'piece', 'pinch', 'clove', 'to taste',
] as const;

export type UnitType = (typeof UNITS)[number];

// ── Ingredient / variable inputs to an action ────────────────────────────────
// Amounts live at point of use, inside the action slot.

export type InputValue =
  | { kind: 'ingredient'; name: string; amount: number; unit: UnitType; note?: string }
  | { kind: 'varRef'; name: string }
  | { kind: 'prevResult' }
  | { kind: 'list'; items: InputValue[]; conjunction: 'and' | 'or' };

// ── Action vocabulary ────────────────────────────────────────────────────────

export interface ActionDef {
  id: string;           // stable; Blockly block type is `action_<id>`
  verb: string;         // e.g. "Combine"
  emoji?: string;       // e.g. "🥣"
  colour: string;       // Blockly hue string, e.g. "210"
  paramLabel?: string;  // optional trailing free-text field label, e.g. "temperature"
  noInput?: boolean;    // block has no ingredient slot (e.g. preheat)
  acceptsStates?: string[];  // advisory — soft-warning when input doesn't match
  producesState?: string;    // e.g. "baked"
  builtIn?: boolean;
}

// ── Recipe tree nodes ────────────────────────────────────────────────────────
// All amounts are stored as base-serving quantities.
// Scaling happens at render time only: scaled = amount * (target / base).

export type RecipeNode =
  | {
      kind: 'action';
      verbId: string;
      verb: string;
      inputs: InputValue[];    // empty → [{kind:'prevResult'}] unless noInput
      resultName?: string;     // user-given name for this action's output
      param?: string;          // value of paramLabel field, if any
      vessel?: string;         // e.g. "large bowl"
      aside?: string;          // from Blockly block comment
      noInput?: boolean;
      producesState?: string;
      acceptsStates?: string[];
    }
  | { kind: 'step'; text: string; aside?: string }
  | { kind: 'loop'; mode: 'count' | 'duration'; count: number; duration: string; body: RecipeNode[] }
  | { kind: 'conditional'; mode: 'if' | 'until'; condition: string; body: RecipeNode[] }
  | { kind: 'parallel'; trackA: RecipeNode[]; trackB: RecipeNode[] }
  | { kind: 'subRecipe'; refId: string; name: string };

export interface Recipe {
  title: string;
  baseServings: number;
  nodes: RecipeNode[];
}

// Persisted shape stored in localStorage
export interface SavedRecipe {
  id: string;
  title: string;
  baseServings: number;
  workspaceJson: object;
  updatedAt: string;
}
