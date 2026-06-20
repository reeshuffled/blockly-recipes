// Custom Blockly block definitions for the recipe editor.
// Call registerBlocks() once before injecting the workspace.
// Call registerActionBlocks(defs) after to register vocabulary action blocks.

import * as Blockly from 'blockly';
import { UNITS } from '../model/types.ts';
import type { ActionDef } from '../model/types.ts';
import { StickyNoteIcon } from './stickyNoteIcon.ts';

// Build the dropdown options list Blockly expects: [[label, value], ...]
const UNIT_OPTIONS = UNITS.map((u) => [u, u] as [string, string]);

// ── defineActionBlock ────────────────────────────────────────────────────────

/** Register a single action block from an ActionDef. Idempotent. */
export function defineActionBlock(def: ActionDef): void {
  const blockType = `action_${def.id}`;
  if (Blockly.Blocks[blockType]) return;

  Blockly.Blocks[blockType] = {
    init(this: Blockly.Block) {
      const header = this.appendDummyInput('HEADER');
      if (def.emoji) header.appendField(def.emoji + ' ');
      header.appendField(def.verb);

      if (def.paramLabel) {
        header.appendField(' ');
        header.appendField(new Blockly.FieldTextInput(''), 'PARAM');
        header.appendField(` ${def.paramLabel}`);
      }

      header.appendField('  in ');
      header.appendField(new Blockly.FieldTextInput(''), 'VESSEL');
      header.appendField('  →');
      header.appendField(new Blockly.FieldTextInput(''), 'RESULT');

      if (!def.noInput) {
        this.appendValueInput('INPUT0').setAlign(Blockly.inputs.Align.RIGHT);
      }

      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(parseInt(def.colour, 10));
      this.setCommentText('');
      this.setTooltip(
        def.noInput
          ? `${def.verb}. Set the ${def.paramLabel ?? 'param'} in the field. Use the comment icon to add a note.`
          : `${def.verb} ingredients. Use a list block for multiple inputs. "in" sets the vessel. Use the comment icon to add an aside.`,
      );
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
  // ── ingredient (VALUE block) ───────────────────────────────────────────────
  if (!Blockly.Blocks['ingredient']) {
    Blockly.Blocks['ingredient'] = {
      init(this: Blockly.Block) {
        this.appendDummyInput()
          .appendField(new Blockly.FieldTextInput('flour'), 'NAME')
          .appendField(new Blockly.FieldNumber(1, 0, undefined, undefined), 'AMOUNT')
          .appendField(new Blockly.FieldDropdown(UNIT_OPTIONS), 'UNIT');
        this.setOutput(true, null);
        this.setColour(43);
        this.addIcon(new StickyNoteIcon(this as unknown as Blockly.Block));
        this.setTooltip('An ingredient. Use the comment icon to add a prep note (e.g. "melted & cooled").');
      },
    };
  }

  // ── ingredient_list (VALUE block) ─────────────────────────────────────────
  // Inline + / − buttons add/remove slots without a mutator bubble.
  if (!Blockly.Blocks['ingredient_list']) {
    interface ListBlock extends Blockly.Block {
      itemCount_: number;
      updateShape_(): void;
    }

    const PLUS_URI =
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20">' +
          '<rect width="20" height="20" rx="3" fill="#555"/>' +
          '<text x="10" y="15" text-anchor="middle" font-size="15" fill="#fff" font-family="sans-serif">+</text>' +
          '</svg>',
      );
    const MINUS_URI =
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20">' +
          '<rect width="20" height="20" rx="3" fill="#555"/>' +
          '<text x="10" y="15" text-anchor="middle" font-size="15" fill="#fff" font-family="sans-serif">−</text>' +
          '</svg>',
      );

    Blockly.Blocks['ingredient_list'] = {
      itemCount_: 2,

      init(this: ListBlock) {
        const addSlot = () => {
          this.itemCount_++;
          this.updateShape_();
        };
        const removeSlot = () => {
          if (this.itemCount_ <= 1) return;
          const last = this.getInput(`INPUT${this.itemCount_ - 1}`);
          last?.connection?.targetConnection?.getSourceBlock().unplug(true);
          this.itemCount_--;
          this.updateShape_();
        };

        this.appendDummyInput('HEADER')
          .appendField('📋 ')
          .appendField(new Blockly.FieldDropdown([['and', 'and'], ['or', 'or']]), 'CONJUNCTION')
          .appendField('  ')
          .appendField(new Blockly.FieldImage(PLUS_URI, 20, 20, '+', addSlot))
          .appendField(' ')
          .appendField(new Blockly.FieldImage(MINUS_URI, 20, 20, '−', removeSlot));

        for (let i = 0; i < this.itemCount_; i++) {
          this.appendValueInput(`INPUT${i}`).setAlign(Blockly.inputs.Align.RIGHT);
        }

        this.setOutput(true, null);
        this.setColour(43);
        this.setTooltip('A list of ingredients. + adds a slot, − removes the last.');
      },

      saveExtraState(this: ListBlock) {
        return { itemCount: this.itemCount_ };
      },
      loadExtraState(this: ListBlock, state: { itemCount: number }) {
        this.itemCount_ = state.itemCount ?? 2;
        this.updateShape_();
      },
      mutationToDom(this: ListBlock) {
        const el = Blockly.utils.xml.createElement('mutation');
        el.setAttribute('items', String(this.itemCount_));
        return el;
      },
      domToMutation(this: ListBlock, xmlElement: Element) {
        this.itemCount_ = parseInt(xmlElement.getAttribute('items') ?? '2', 10);
        this.updateShape_();
      },

      updateShape_(this: ListBlock) {
        let i = 0;
        while (this.getInput(`INPUT${i}`)) {
          this.removeInput(`INPUT${i}`);
          i++;
        }
        for (let j = 0; j < this.itemCount_; j++) {
          this.appendValueInput(`INPUT${j}`).setAlign(Blockly.inputs.Align.RIGHT);
        }
      },
    };
  }

  // ── var_ref (VALUE block) ──────────────────────────────────────────────────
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
  if (!Blockly.Blocks['step']) {
    Blockly.Blocks['step'] = {
      init(this: Blockly.Block) {
        this.appendDummyInput()
          .appendField('📝')
          .appendField(new Blockly.FieldTextInput('Mix the ingredients'), 'TEXT');
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setColour(210);
        this.addIcon(new StickyNoteIcon(this as unknown as Blockly.Block));
        this.setTooltip('A single free-text cooking instruction. Click 💬 to add an aside.');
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
