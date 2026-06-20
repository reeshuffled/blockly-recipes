// Blockly toolbox configuration.
// buildToolboxConfig() generates the full toolbox from the current vocabulary
// and the set of named variables currently in the workspace.
// Call workspace.updateToolbox(buildToolboxConfig(...)) whenever either changes.

import type * as Blockly from 'blockly';
import type { ActionDef } from './model/types.ts';

/** Build a fresh toolbox config from the current vocabulary and named variable list. */
export function buildToolboxConfig(
  defs: ActionDef[],
  varNames: string[],
): Blockly.utils.toolbox.ToolboxDefinition {
  // Actions category: one block per def
  const actionContents: Blockly.utils.toolbox.ToolboxItemInfo[] = defs.map((def) => ({
    kind: 'block',
    type: `action_${def.id}`,
  }));

  // Variables category: one var_ref block per named result
  const varContents: Blockly.utils.toolbox.ToolboxItemInfo[] =
    varNames.length > 0
      ? varNames.map((name) => ({
          kind: 'block',
          type: 'var_ref',
          fields: { NAME: name },
        }))
      : [{ kind: 'label', text: 'Name an action result with →' } as Blockly.utils.toolbox.LabelInfo];

  return {
    kind: 'categoryToolbox',
    contents: [
      {
        kind: 'category',
        name: 'Ingredients',
        colour: '43',
        contents: [
          {
            kind: 'block',
            type: 'ingredient',
            fields: { NAME: 'flour', AMOUNT: 1, UNIT: 'cups' },
          },
          {
            kind: 'block',
            type: 'ingredient_list',
            extraState: { itemCount: 2 },
          },
        ],
      },
      {
        kind: 'category',
        name: 'Actions',
        colour: '200',
        contents: actionContents,
      },
      {
        kind: 'category',
        name: 'Variables',
        colour: '290',
        contents: varContents,
      },
      {
        kind: 'category',
        name: 'Steps & Notes',
        colour: '210',
        contents: [
          {
            kind: 'block',
            type: 'step',
            fields: { TEXT: 'Add to the bowl and mix well' },
          },
        ],
      },
      {
        kind: 'category',
        name: 'Loops & Timing',
        colour: '120',
        contents: [
          { kind: 'block', type: 'repeat_recipe', fields: { COUNT: 3 } },
          { kind: 'block', type: 'timer_recipe', fields: { DURATION: '10 minutes' } },
        ],
      },
      {
        kind: 'category',
        name: 'Conditionals',
        colour: '160',
        contents: [
          {
            kind: 'block',
            type: 'until_if',
            fields: { MODE: 'until', CONDITION: 'golden brown' },
          },
        ],
      },
      {
        kind: 'category',
        name: 'Parallel',
        colour: '260',
        contents: [{ kind: 'block', type: 'at_the_same_time' }],
      },
      {
        kind: 'category',
        name: 'Sub-recipes',
        colour: '290',
        contents: [
          {
            kind: 'block',
            type: 'sub_recipe_call',
            fields: { NAME: 'the sauce' },
          },
        ],
      },
    ],
  };
}
