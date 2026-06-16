// Custom Blockly block definitions for the recipe editor.
// Call registerBlocks() once before injecting the workspace.
// Call registerActionBlocks(defs) after to register vocabulary action blocks.

import * as Blockly from 'blockly';
import { UNITS } from '../model/types.ts';
import type { ActionDef } from '../model/types.ts';

// Build the dropdown options list Blockly expects: [[label, value], ...]
const UNIT_OPTIONS = UNITS.map((u) => [u, u] as [string, string]);

// ── Mutator helpers (registered once) ───────────────────────────────────────
// Modelled on Blockly's lists_create_with mutator.
// recipe_action_container holds recipe_action_item blocks inside the mutator UI.

const MUTATOR_CONTAINER_TYPE = 'recipe_action_container';
const MUTATOR_ITEM_TYPE = 'recipe_action_item';

function registerMutatorHelpers(): void {
  if (Blockly.Blocks[MUTATOR_CONTAINER_TYPE]) return; // idempotent

  Blockly.Blocks[MUTATOR_CONTAINER_TYPE] = {
    init(this: Blockly.Block) {
      this.appendDummyInput().appendField('ingredient slots');
      this.appendStatementInput('STACK');
      this.setColour(150);
      this.contextMenu = false;
    },
  };

  Blockly.Blocks[MUTATOR_ITEM_TYPE] = {
    init(this: Blockly.Block) {
      this.appendDummyInput().appendField('slot');
      this.setPreviousStatement(true);
      this.setNextStatement(true);
      this.setColour(150);
      this.contextMenu = false;
    },
  };
}

// ── Variadic mutator implementation ─────────────────────────────────────────

interface ActionMutatable extends Blockly.Block {
  itemCount_: number;
  updateShape_(): void;
}

const actionMutator = {
  itemCount_: 1,

  mutationToDom(this: ActionMutatable): Element {
    const container = Blockly.utils.xml.createElement('mutation');
    container.setAttribute('items', String(this.itemCount_));
    return container;
  },

  domToMutation(this: ActionMutatable, xmlElement: Element): void {
    this.itemCount_ = parseInt(xmlElement.getAttribute('items') ?? '1', 10);
    this.updateShape_();
  },

  saveExtraState(this: ActionMutatable): { itemCount: number } {
    return { itemCount: this.itemCount_ };
  },

  loadExtraState(this: ActionMutatable, state: { itemCount: number }): void {
    this.itemCount_ = state.itemCount ?? 1;
    this.updateShape_();
  },

  decompose(this: ActionMutatable, workspace: Blockly.WorkspaceSvg): Blockly.Block {
    const topBlock = workspace.newBlock(MUTATOR_CONTAINER_TYPE);
    (topBlock as Blockly.Block & { initSvg(): void; render(): void }).initSvg();
    let connection = topBlock.getInput('STACK')!.connection!;
    for (let i = 0; i < this.itemCount_; i++) {
      const itemBlock = workspace.newBlock(MUTATOR_ITEM_TYPE);
      (itemBlock as Blockly.Block & { initSvg(): void }).initSvg();
      connection.connect(itemBlock.previousConnection!);
      connection = itemBlock.nextConnection!;
    }
    return topBlock;
  },

  compose(this: ActionMutatable, topBlock: Blockly.Block): void {
    let itemBlock: Blockly.Block | null = topBlock.getInputTargetBlock('STACK');
    const connections: (Blockly.Connection | null)[] = [];
    while (itemBlock && !itemBlock.isInsertionMarker()) {
      connections.push(
        (itemBlock as Blockly.Block & { valueConnection_?: Blockly.Connection | null })
          .valueConnection_ ?? null,
      );
      itemBlock = itemBlock.nextConnection?.targetBlock() ?? null;
    }
    // Disconnect preserved connections
    for (let i = 0; i < this.itemCount_; i++) {
      const input = this.getInput(`INPUT${i}`);
      if (input) {
        const connection = input.connection?.targetConnection;
        if (connection && !connections.includes(connection.getSourceBlock().outputConnection)) {
          connection.disconnect();
        }
      }
    }
    this.itemCount_ = connections.length;
    this.updateShape_();
    // Reconnect
    for (let i = 0; i < this.itemCount_; i++) {
      if (connections[i]) {
        const input = this.getInput(`INPUT${i}`);
        if (input?.connection) {
          connections[i]!.reconnect(this, `INPUT${i}`);
        }
      }
    }
  },

  saveConnections(this: ActionMutatable, topBlock: Blockly.Block): void {
    let itemBlock: Blockly.Block | null = topBlock.getInputTargetBlock('STACK');
    let i = 0;
    while (itemBlock && !itemBlock.isInsertionMarker()) {
      const b = itemBlock as Blockly.Block & { valueConnection_?: Blockly.Connection | null };
      const input = this.getInput(`INPUT${i}`);
      b.valueConnection_ = input?.connection?.targetConnection ?? null;
      itemBlock = itemBlock.nextConnection?.targetBlock() ?? null;
      i++;
    }
  },

  updateShape_(this: ActionMutatable): void {
    // Remove old INPUT slots
    let i = 0;
    while (this.getInput(`INPUT${i}`)) {
      this.removeInput(`INPUT${i}`);
      i++;
    }
    // Add new INPUT slots
    for (let j = 0; j < this.itemCount_; j++) {
      this.appendValueInput(`INPUT${j}`).setAlign(Blockly.inputs.Align.RIGHT);
    }
  },
};

// ── defineActionBlock ────────────────────────────────────────────────────────

/** Register a single action block from an ActionDef. Idempotent. */
export function defineActionBlock(def: ActionDef): void {
  const blockType = `action_${def.id}`;
  if (Blockly.Blocks[blockType]) return;

  Blockly.Blocks[blockType] = {
    init(this: Blockly.Block) {
      const self = this as ActionMutatable;
      self.itemCount_ = 1;

      // Header row: emoji + verb
      const header = self.appendDummyInput('HEADER');
      if (def.emoji) header.appendField(def.emoji + ' ');
      header.appendField(def.verb);

      // Optional param field (e.g. temperature)
      if (def.paramLabel) {
        header.appendField(' ');
        header.appendField(new Blockly.FieldTextInput(''), 'PARAM');
        header.appendField(` ${def.paramLabel}`);
      }

      // → result name
      header.appendField('  →');
      header.appendField(new Blockly.FieldTextInput(''), 'RESULT');

      // Initial single value input slot
      self.appendValueInput('INPUT0').setAlign(Blockly.inputs.Align.RIGHT);

      self.setPreviousStatement(true, null);
      self.setNextStatement(true, null);
      self.setColour(parseInt(def.colour, 10));
      self.setTooltip(
        `${def.verb} ingredients. Add slots with the ⚙ mutator. Name the result with →.`,
      );
      self.setMutator(
        new Blockly.icons.MutatorIcon(
          [MUTATOR_ITEM_TYPE],
          self as unknown as Blockly.BlockSvg,
        ),
      );

      // Mix in the mutator methods
      Object.assign(self, actionMutator);
      self.itemCount_ = 1;
    },
  };
}

// ── registerActionBlocks ─────────────────────────────────────────────────────

/** Register all action blocks from a vocabulary list. Safe to call multiple times. */
export function registerActionBlocks(defs: ActionDef[]): void {
  for (const def of defs) {
    defineActionBlock(def);
  }
}

// ── Static block definitions ─────────────────────────────────────────────────

export function registerBlocks(): void {
  registerMutatorHelpers();

  // ── ingredient (VALUE block) ───────────────────────────────────────────────
  // Dropped into action slots; carries name + amount + unit.
  if (!Blockly.Blocks['ingredient']) {
    Blockly.Blocks['ingredient'] = {
      init(this: Blockly.Block) {
        this.appendDummyInput()
          .appendField('🧂')
          .appendField(new Blockly.FieldTextInput('flour'), 'NAME')
          .appendField(new Blockly.FieldNumber(1, 0, undefined, undefined), 'AMOUNT')
          .appendField(new Blockly.FieldDropdown(UNIT_OPTIONS), 'UNIT');
        this.setOutput(true, null);
        this.setColour(43);
        this.setTooltip('An ingredient. Drop into an action slot.');
      },
    };
  }

  // ── var_ref (VALUE block) ──────────────────────────────────────────────────
  // References a named result produced by an earlier action.
  if (!Blockly.Blocks['var_ref']) {
    Blockly.Blocks['var_ref'] = {
      init(this: Blockly.Block) {
        this.appendDummyInput()
          .appendField('📌')
          .appendField(new Blockly.FieldTextInput('dough'), 'NAME');
        this.setOutput(true, null);
        this.setColour(290);
        this.setTooltip('Reference a named result from an earlier step.');
      },
    };
  }

  // ── step ────────────────────────────────────────────────────────────────────
  // A single free-text instruction step (kept for backwards compat / plain notes).
  if (!Blockly.Blocks['step']) {
    Blockly.Blocks['step'] = {
      init(this: Blockly.Block) {
        this.appendDummyInput()
          .appendField('📝')
          .appendField(new Blockly.FieldTextInput('Mix the ingredients'), 'TEXT');
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setColour(210);
        this.setTooltip('A single free-text cooking instruction.');
      },
    };
  }

  // ── repeat ──────────────────────────────────────────────────────────────────
  if (!Blockly.Blocks['repeat_recipe']) {
    Blockly.Blocks['repeat_recipe'] = {
      init(this: Blockly.Block) {
        this.appendDummyInput()
          .appendField('🔁 repeat')
          .appendField(new Blockly.FieldNumber(3, 1, undefined, 1), 'COUNT')
          .appendField('times:');
        this.appendStatementInput('BODY');
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setColour(120);
        this.setTooltip('Repeat steps a specific number of times.');
      },
    };
  }

  // ── timer ───────────────────────────────────────────────────────────────────
  if (!Blockly.Blocks['timer_recipe']) {
    Blockly.Blocks['timer_recipe'] = {
      init(this: Blockly.Block) {
        this.appendDummyInput()
          .appendField('⏱ for')
          .appendField(new Blockly.FieldTextInput('10 minutes'), 'DURATION')
          .appendField(':');
        this.appendStatementInput('BODY');
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setColour(120);
        this.setTooltip('Perform steps for a set duration.');
      },
    };
  }

  // ── until / if ──────────────────────────────────────────────────────────────
  if (!Blockly.Blocks['until_if']) {
    Blockly.Blocks['until_if'] = {
      init(this: Blockly.Block) {
        this.appendDummyInput()
          .appendField(
            new Blockly.FieldDropdown([['until', 'until'], ['if', 'if']]),
            'MODE',
          )
          .appendField(new Blockly.FieldTextInput('golden brown'), 'CONDITION')
          .appendField(':');
        this.appendStatementInput('BODY');
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setColour(160);
        this.setTooltip('Do steps until/if a condition is met.');
      },
    };
  }

  // ── at the same time ────────────────────────────────────────────────────────
  if (!Blockly.Blocks['at_the_same_time']) {
    Blockly.Blocks['at_the_same_time'] = {
      init(this: Blockly.Block) {
        this.appendDummyInput().appendField('⚡ at the same time:');
        this.appendStatementInput('TRACK_A').appendField('meanwhile:');
        this.appendStatementInput('TRACK_B').appendField('and also:');
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setColour(260);
        this.setTooltip(
          'Do two tracks simultaneously. For 3+ tracks, nest another "at the same time" inside.',
        );
      },
    };
  }

  // ── sub-recipe call ─────────────────────────────────────────────────────────
  if (!Blockly.Blocks['sub_recipe_call']) {
    Blockly.Blocks['sub_recipe_call'] = {
      init(this: Blockly.Block) {
        this.appendDummyInput()
          .appendField('📚 make:')
          .appendField(new Blockly.FieldTextInput('the sauce'), 'NAME');
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setColour(290);
        this.setTooltip('Reference a saved sub-recipe.');
      },
    };
  }
}
