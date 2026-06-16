// Pure renderer: (Recipe, targetServings) -> human-readable recipe text.
// Scaling is applied here; the model stores base amounts.
// No Blockly dependency — safe to unit-test in Node.

import type { InputValue, Recipe, RecipeNode, UnitType } from '../model/types.ts';

// ── Amount formatting ────────────────────────────────────────────────────────

const VULGAR_FRACTIONS: Array<[number, string]> = [
  [1 / 8, '⅛'],
  [1 / 4, '¼'],
  [1 / 3, '⅓'],
  [3 / 8, '⅜'],
  [1 / 2, '½'],
  [5 / 8, '⅝'],
  [2 / 3, '⅔'],
  [3 / 4, '¾'],
  [7 / 8, '⅞'],
];

/** Format a numeric amount as a readable string, e.g. 1.5 → "1½", 0.333 → "⅓" */
export function formatAmount(amount: number): string {
  if (amount <= 0) return '0';

  const whole = Math.floor(amount);
  const remainder = amount - whole;

  if (remainder < 0.03) {
    return whole.toString();
  }

  for (const [val, sym] of VULGAR_FRACTIONS) {
    if (Math.abs(remainder - val) < 0.02) {
      return whole > 0 ? `${whole}${sym}` : sym;
    }
  }

  // No neat fraction — round to 2 decimal places and drop trailing zeros
  const rounded = parseFloat(amount.toFixed(2)).toString();
  return rounded;
}

/** Format amount + unit, handling pluralization of "piece". */
function formatIngredient(amount: number, unit: UnitType, name: string): string {
  const unitLabel = unit === 'piece' ? (amount === 1 ? 'piece' : 'pieces') : unit;
  return `${formatAmount(amount)} ${unitLabel} ${name}`;
}

// ── Input value rendering ────────────────────────────────────────────────────

function renderInputValue(
  input: InputValue,
  scale: number,
  currentNoun: string,
): string {
  switch (input.kind) {
    case 'ingredient':
      return formatIngredient(input.amount * scale, input.unit, input.name);
    case 'varRef':
      return input.name;
    case 'prevResult':
      return currentNoun || 'it';
  }
}

// ── Node rendering ───────────────────────────────────────────────────────────

interface StepCounter {
  n: number;
}

function indent(depth: number): string {
  return '   '.repeat(depth);
}

/** Derive a default noun from a state string ("dough" → "the dough"). */
function stateNoun(state: string | undefined, resultName: string | undefined): string {
  if (resultName) return resultName;
  if (state) return `the ${state}`;
  return 'it';
}

function renderNode(
  node: RecipeNode,
  scale: number,
  depth: number,
  counter: StepCounter,
  currentNoun: string,
): { text: string; nextNoun: string } {
  const pad = indent(depth);
  const prefix = depth === 0 ? `${counter.n++}. ` : '• ';

  switch (node.kind) {
    case 'action': {
      // Render all inputs as a comma-separated list
      const inputStrs = node.inputs.map((inp) => renderInputValue(inp, scale, currentNoun));
      const inputList =
        inputStrs.length === 0
          ? currentNoun || 'it'
          : inputStrs.length === 1
            ? inputStrs[0]
            : inputStrs.slice(0, -1).join(', ') + ' and ' + inputStrs[inputStrs.length - 1];

      // Verb + inputs + optional param + optional result name
      let sentence = `${node.verb} ${inputList}`;
      if (node.param) sentence += ` at ${node.param}`;
      if (node.resultName) sentence += ` → ${node.resultName}`;

      const nextNoun = stateNoun(node.producesState, node.resultName);
      return {
        text: `${pad}${prefix}${sentence}.`,
        nextNoun,
      };
    }

    case 'step':
      return {
        text: `${pad}${prefix}${node.text}`,
        nextNoun: currentNoun,
      };

    case 'loop': {
      const header =
        node.mode === 'count'
          ? `${pad}${prefix}Repeat ${node.count} ${node.count === 1 ? 'time' : 'times'}:`
          : `${pad}${prefix}For ${node.duration}:`;
      let noun = currentNoun;
      const bodyLines: string[] = [];
      for (const child of node.body) {
        const { text, nextNoun } = renderNode(child, scale, depth + 1, counter, noun);
        if (text) bodyLines.push(text);
        noun = nextNoun;
      }
      return {
        text: [header, ...bodyLines].filter(Boolean).join('\n'),
        nextNoun: noun,
      };
    }

    case 'conditional': {
      const intro = node.mode === 'until' ? `Until ${node.condition}:` : `If ${node.condition}:`;
      const header = `${pad}${prefix}${intro}`;
      let noun = currentNoun;
      const bodyLines: string[] = [];
      for (const child of node.body) {
        const { text, nextNoun } = renderNode(child, scale, depth + 1, counter, noun);
        if (text) bodyLines.push(text);
        noun = nextNoun;
      }
      return {
        text: [header, ...bodyLines].filter(Boolean).join('\n'),
        nextNoun: noun,
      };
    }

    case 'parallel': {
      const header = `${pad}${prefix}At the same time:`;
      let nounA = currentNoun;
      const aLines: string[] = [];
      for (const child of node.trackA) {
        const { text, nextNoun } = renderNode(child, scale, depth + 2, counter, nounA);
        if (text) aLines.push(text);
        nounA = nextNoun;
      }
      let nounB = currentNoun;
      const bLines: string[] = [];
      for (const child of node.trackB) {
        const { text, nextNoun } = renderNode(child, scale, depth + 2, counter, nounB);
        if (text) bLines.push(text);
        nounB = nextNoun;
      }
      return {
        text: [
          header,
          `${indent(depth + 1)}Meanwhile:`,
          ...aLines,
          `${indent(depth + 1)}At the same time:`,
          ...bLines,
        ]
          .filter(Boolean)
          .join('\n'),
        nextNoun: currentNoun,
      };
    }

    case 'subRecipe': {
      return {
        text: `${pad}${prefix}Make: ${node.name}`,
        nextNoun: currentNoun,
      };
    }
  }
}

// ── Ingredient collection for the Ingredients section ────────────────────────

interface IngredientEntry {
  name: string;
  amount: number;
  unit: UnitType;
}

function collectIngredients(nodes: RecipeNode[]): IngredientEntry[] {
  const result: IngredientEntry[] = [];
  for (const node of nodes) {
    if (node.kind === 'action') {
      for (const inp of node.inputs) {
        if (inp.kind === 'ingredient') {
          result.push({ name: inp.name, amount: inp.amount, unit: inp.unit });
        }
      }
    } else if (node.kind === 'loop' || node.kind === 'conditional') {
      result.push(...collectIngredients(node.body));
    } else if (node.kind === 'parallel') {
      result.push(...collectIngredients(node.trackA));
      result.push(...collectIngredients(node.trackB));
    }
  }
  return result;
}

// ── Main export ──────────────────────────────────────────────────────────────

/** Render a complete recipe to human-readable text at the given serving count. */
export function renderText(recipe: Recipe, targetServings: number): string {
  const scale = recipe.baseServings > 0 ? targetServings / recipe.baseServings : 1;
  const lines: string[] = [];

  lines.push(recipe.title || 'Untitled Recipe');
  lines.push(`Serves: ${targetServings}`);
  lines.push('');

  // Collect ingredients used across all actions
  const ingredients = collectIngredients(recipe.nodes);
  if (ingredients.length > 0) {
    lines.push('Ingredients:');
    for (const ing of ingredients) {
      lines.push(`  • ${formatIngredient(ing.amount * scale, ing.unit, ing.name)}`);
    }
    lines.push('');
  }

  // Render instruction nodes
  if (recipe.nodes.length > 0) {
    lines.push('Instructions:');
    const counter: StepCounter = { n: 1 };
    let currentNoun = '';
    for (const node of recipe.nodes) {
      const { text, nextNoun } = renderNode(node, scale, 0, counter, currentNoun);
      if (text) lines.push(text);
      currentNoun = nextNoun;
    }
  }

  return lines.join('\n');
}
