// Soft type-state warnings for action inputs.
// Never blocks connections — only surfaced as advisory messages.
// Ingredient inputs are considered "raw"; var_ref/prevResult inputs take the
// producing action's state (tracked sequentially through the node list).

import type { ActionDef, InputValue, RecipeNode } from '../model/types.ts';

export interface RecipeWarning {
  /** Blockly block id or logical path, for display purposes */
  blockId: string;
  message: string;
}

/** Derive the food state produced by a given input value, given the previous action's state. */
function inputState(
  input: InputValue,
  prevState: string | undefined,
  varStates: Map<string, string>,
): string | undefined {
  switch (input.kind) {
    case 'ingredient':
      return 'raw';
    case 'prevResult':
      return prevState;
    case 'varRef':
      return varStates.get(input.name);
    case 'list':
      return 'raw';
  }
}

/** Compute advisory warnings for a flat list of recipe nodes. */
export function computeWarnings(
  nodes: RecipeNode[],
  _defs: ActionDef[],
  blockIds: Map<string, string>, // verbId+index → block id
): RecipeWarning[] {
  const warnings: RecipeWarning[] = [];
  const varStates = new Map<string, string>();
  let prevState: string | undefined;
  let actionIndex = 0;

  function walk(nodeList: RecipeNode[]): void {
    for (const node of nodeList) {
      if (node.kind === 'action') {
        const blockId = blockIds.get(`action_${actionIndex}`) ?? `action_${actionIndex}`;
        actionIndex++;

        if (node.acceptsStates && node.acceptsStates.length > 0) {
          for (const input of node.inputs) {
            const state = inputState(input, prevState, varStates);
            if (state && !node.acceptsStates.includes(state)) {
              warnings.push({
                blockId,
                message: `${node.verb} expects ${node.acceptsStates.join(' or ')} but got "${state}"`,
              });
            }
          }
        }

        // Update tracking state
        prevState = node.producesState;
        if (node.resultName && node.producesState) {
          varStates.set(node.resultName, node.producesState);
        }
      } else if (node.kind === 'loop' || node.kind === 'conditional') {
        walk(node.body);
      } else if (node.kind === 'parallel') {
        walk(node.trackA);
        walk(node.trackB);
      }
    }
  }

  walk(nodes);
  return warnings;
}
