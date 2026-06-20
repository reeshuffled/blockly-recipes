// Walker: converts a Blockly workspace's block tree into a RecipeNode[].
//
// The walker is decoupled from the Blockly DOM via the BlockLike interface,
// making it fully testable without a browser environment.
// walkWorkspace() is the production entry point; walkChain() is exported
// for unit tests with mock blocks.

import type * as Blockly from 'blockly';
import type { ActionDef, InputValue, RecipeNode, UnitType } from '../model/types.ts';

/** Minimal block interface the walker requires. Satisfied by Blockly.Block. */
export interface BlockLike {
  readonly type: string;
  readonly id: string;
  getFieldValue(name: string): string | null;
  getInputTargetBlock(name: string): BlockLike | null;
  getNextBlock(): BlockLike | null;
  getCommentText?(): string | null;
}

/** Walk the entire workspace; concatenate all top-level chains. */
export function walkWorkspace(
  workspace: Blockly.WorkspaceSvg,
  defs: ActionDef[] = [],
): RecipeNode[] {
  const topBlocks = workspace.getTopBlocks(true) as unknown as BlockLike[];
  const nodes: RecipeNode[] = [];
  for (const block of topBlocks) {
    nodes.push(...walkChain(block, defs));
  }
  return nodes;
}

/** Walk a chain starting at block, following getNextBlock(). Exported for tests. */
export function walkChain(block: BlockLike | null, defs: ActionDef[] = []): RecipeNode[] {
  const nodes: RecipeNode[] = [];
  let current: BlockLike | null = block;
  while (current !== null) {
    const node = walkBlock(current, defs);
    if (node !== null) nodes.push(node);
    current = current.getNextBlock();
  }
  return nodes;
}

function walkInputValue(block: BlockLike | null): InputValue | null {
  if (!block) return null;
  if (block.type === 'ingredient') {
    const rawAmount = block.getFieldValue('AMOUNT');
    const note = block.getCommentText?.()?.trim() || undefined;
    return {
      kind: 'ingredient',
      name: block.getFieldValue('NAME') ?? '',
      amount: rawAmount !== null ? parseFloat(rawAmount) : 1,
      unit: (block.getFieldValue('UNIT') ?? 'piece') as UnitType,
      ...(note ? { note } : {}),
    };
  }
  if (block.type === 'var_ref') {
    return {
      kind: 'varRef',
      name: block.getFieldValue('NAME') ?? '',
    };
  }
  if (block.type === 'ingredient_list') {
    const items: InputValue[] = [];
    let i = 0;
    let emptyStreak = 0;
    while (i <= 50) {
      const child = block.getInputTargetBlock(`INPUT${i}`) as BlockLike | null | undefined;
      if (child === undefined) break;
      if (child !== null) {
        emptyStreak = 0;
        const val = walkInputValue(child);
        if (val) items.push(val);
      } else {
        emptyStreak++;
        if (emptyStreak > 2) break;
      }
      i++;
    }
    const conjunction = (block.getFieldValue('CONJUNCTION') ?? 'and') as 'and' | 'or';
    return { kind: 'list', items, conjunction };
  }
  return null;
}

function walkBlock(block: BlockLike, defs: ActionDef[]): RecipeNode | null {
  // ── action_* blocks ──────────────────────────────────────────────────────
  if (block.type.startsWith('action_')) {
    const verbId = block.type.slice('action_'.length);
    const def = defs.find((d) => d.id === verbId);

    // Collect variadic inputs INPUT0, INPUT1, …
    // getInputTargetBlock returns null for an empty slot and null/undefined when the
    // named input doesn't exist. We stop as soon as we see undefined (real Blockly)
    // or after scanning past where we find any defined input (mock / serialisation).
    const inputs: InputValue[] = [];
    let i = 0;
    let emptyStreak = 0;
    while (i <= 50) {
      const inputBlock = block.getInputTargetBlock(`INPUT${i}`) as BlockLike | null | undefined;
      if (inputBlock === undefined) break; // named input doesn't exist on this block
      if (inputBlock !== null) {
        emptyStreak = 0;
        const val = walkInputValue(inputBlock);
        if (val) inputs.push(val);
      } else {
        // null: slot exists but nothing connected
        emptyStreak++;
        if (emptyStreak > 2) break; // past the last defined slot
      }
      i++;
    }

    // If no slots were filled and the action takes input, treat as "consume previous result"
    if (inputs.length === 0 && !def?.noInput) {
      inputs.push({ kind: 'prevResult' });
    }

    const resultName = block.getFieldValue('RESULT') ?? '';
    const param = block.getFieldValue('PARAM') ?? undefined;
    const vessel = block.getFieldValue('VESSEL')?.trim() || undefined;

    const aside = block.getCommentText?.()?.trim() || undefined;
    return {
      kind: 'action',
      verbId,
      verb: def?.verb ?? verbId,
      inputs,
      resultName: resultName || undefined,
      param: param || undefined,
      vessel,
      aside,
      noInput: def?.noInput,
      producesState: def?.producesState,
      acceptsStates: def?.acceptsStates,
    };
  }

  switch (block.type) {
    case 'step': {
      const aside = block.getCommentText?.()?.trim() || undefined;
      return { kind: 'step', text: block.getFieldValue('TEXT') ?? '', aside };
    }

    case 'repeat_recipe': {
      const rawCount = block.getFieldValue('COUNT');
      return {
        kind: 'loop',
        mode: 'count',
        count: rawCount !== null ? parseInt(rawCount, 10) : 1,
        duration: '',
        body: walkChain(block.getInputTargetBlock('BODY'), defs),
      };
    }

    case 'timer_recipe': {
      return {
        kind: 'loop',
        mode: 'duration',
        count: 1,
        duration: block.getFieldValue('DURATION') ?? '',
        body: walkChain(block.getInputTargetBlock('BODY'), defs),
      };
    }

    case 'until_if': {
      return {
        kind: 'conditional',
        mode: (block.getFieldValue('MODE') ?? 'until') as 'if' | 'until',
        condition: block.getFieldValue('CONDITION') ?? '',
        body: walkChain(block.getInputTargetBlock('BODY'), defs),
      };
    }

    case 'at_the_same_time': {
      return {
        kind: 'parallel',
        trackA: walkChain(block.getInputTargetBlock('TRACK_A'), defs),
        trackB: walkChain(block.getInputTargetBlock('TRACK_B'), defs),
      };
    }

    case 'sub_recipe_call': {
      return {
        kind: 'subRecipe',
        refId: block.id,
        name: block.getFieldValue('NAME') ?? '',
      };
    }

    default:
      return null;
  }
}
