// Golden tests for the workspace tree-walker.
// Uses lightweight mock blocks (no Blockly DOM required) via the BlockLike
// interface exposed by walkWorkspace.ts.

import { describe, it, expect } from 'vitest';
import { walkChain } from '../compile/walkWorkspace.ts';
import type { BlockLike } from '../compile/walkWorkspace.ts';
import type { ActionDef } from '../model/types.ts';

// ── Mock helpers ─────────────────────────────────────────────────────────────

let _idCounter = 0;

interface MockBlockOptions {
  type: string;
  fields?: Record<string, string>;
  inputs?: Record<string, MockBlock | null>;
  next?: MockBlock | null;
}

class MockBlock implements BlockLike {
  readonly type: string;
  readonly id: string;
  private _fields: Record<string, string>;
  private _inputs: Record<string, MockBlock | null>;
  private _next: MockBlock | null;

  constructor({ type, fields = {}, inputs = {}, next = null }: MockBlockOptions) {
    this.type = type;
    this.id = `mock-${++_idCounter}`;
    this._fields = fields;
    this._inputs = inputs;
    this._next = next;
  }

  getFieldValue(name: string): string | null {
    return this._fields[name] ?? null;
  }

  getInputTargetBlock(name: string): BlockLike | null {
    // Return null (not undefined) for missing inputs so the walker stops scanning
    return this._inputs[name] ?? null;
  }

  getNextBlock(): BlockLike | null {
    return this._next ?? null;
  }
}

function block(opts: MockBlockOptions): MockBlock {
  return new MockBlock(opts);
}

const COMBINE_DEF: ActionDef = {
  id: 'combine',
  verb: 'Combine',
  emoji: '🥣',
  colour: '200',
  producesState: 'mixture',
  acceptsStates: ['raw'],
  builtIn: true,
};

const BAKE_DEF: ActionDef = {
  id: 'bake',
  verb: 'Bake',
  emoji: '🔥',
  colour: '10',
  paramLabel: 'temperature',
  producesState: 'baked',
  acceptsStates: ['shaped'],
  builtIn: true,
};

const DEFS = [COMBINE_DEF, BAKE_DEF];

// ── walkChain tests ───────────────────────────────────────────────────────────

describe('walkChain', () => {
  it('returns empty array for null block', () => {
    expect(walkChain(null)).toEqual([]);
  });

  it('walks a step (free-text note) block', () => {
    const b = block({ type: 'step', fields: { TEXT: 'Mix well.' } });
    const nodes = walkChain(b);
    expect(nodes).toHaveLength(1);
    expect(nodes[0]).toEqual({ kind: 'step', text: 'Mix well.' });
  });

  it('follows getNextBlock() chain', () => {
    const step2 = block({ type: 'step', fields: { TEXT: 'Step 2' } });
    const step1 = block({ type: 'step', fields: { TEXT: 'Step 1' }, next: step2 });
    const nodes = walkChain(step1);
    expect(nodes).toHaveLength(2);
    expect(nodes[0]).toMatchObject({ kind: 'step', text: 'Step 1' });
    expect(nodes[1]).toMatchObject({ kind: 'step', text: 'Step 2' });
  });

  it('skips unknown block types', () => {
    const b = block({ type: 'unknown_block' });
    expect(walkChain(b)).toHaveLength(0);
  });

  it('walks action_combine with ingredient inputs', () => {
    const flour = block({
      type: 'ingredient',
      fields: { NAME: 'flour', AMOUNT: '3', UNIT: 'cups' },
    });
    const salt = block({
      type: 'ingredient',
      fields: { NAME: 'salt', AMOUNT: '1.5', UNIT: 'tsp' },
    });
    const combine = block({
      type: 'action_combine',
      fields: { RESULT: 'dough', PARAM: '' },
      inputs: { INPUT0: flour, INPUT1: salt },
    });
    const nodes = walkChain(combine, DEFS);
    expect(nodes).toHaveLength(1);
    const node = nodes[0];
    expect(node.kind).toBe('action');
    if (node.kind === 'action') {
      expect(node.verbId).toBe('combine');
      expect(node.verb).toBe('Combine');
      expect(node.resultName).toBe('dough');
      expect(node.inputs).toHaveLength(2);
      expect(node.inputs[0]).toMatchObject({ kind: 'ingredient', name: 'flour', amount: 3, unit: 'cups' });
      expect(node.inputs[1]).toMatchObject({ kind: 'ingredient', name: 'salt', amount: 1.5, unit: 'tsp' });
    }
  });

  it('action with no filled slots produces prevResult input', () => {
    const bake = block({
      type: 'action_bake',
      fields: { RESULT: '', PARAM: '425°F' },
      inputs: { INPUT0: null },
    });
    const nodes = walkChain(bake, DEFS);
    expect(nodes).toHaveLength(1);
    const node = nodes[0];
    expect(node.kind).toBe('action');
    if (node.kind === 'action') {
      expect(node.inputs).toEqual([{ kind: 'prevResult' }]);
      expect(node.param).toBe('425°F');
    }
  });

  it('action with var_ref input', () => {
    const ref = block({ type: 'var_ref', fields: { NAME: 'my dough' } });
    const bake = block({
      type: 'action_bake',
      fields: { RESULT: '', PARAM: '' },
      inputs: { INPUT0: ref },
    });
    const nodes = walkChain(bake, DEFS);
    const node = nodes[0];
    expect(node.kind).toBe('action');
    if (node.kind === 'action') {
      expect(node.inputs[0]).toEqual({ kind: 'varRef', name: 'my dough' });
    }
  });

  it('walks repeat_recipe with nested body', () => {
    const inner = block({ type: 'step', fields: { TEXT: 'Knead.' } });
    const outer = block({
      type: 'repeat_recipe',
      fields: { COUNT: '5' },
      inputs: { BODY: inner },
    });
    const nodes = walkChain(outer);
    expect(nodes).toHaveLength(1);
    expect(nodes[0]).toMatchObject({
      kind: 'loop',
      mode: 'count',
      count: 5,
      body: [{ kind: 'step', text: 'Knead.' }],
    });
  });

  it('walks timer_recipe', () => {
    const inner = block({ type: 'step', fields: { TEXT: 'Simmer.' } });
    const b = block({
      type: 'timer_recipe',
      fields: { DURATION: '20 minutes' },
      inputs: { BODY: inner },
    });
    const [node] = walkChain(b);
    expect(node).toMatchObject({
      kind: 'loop',
      mode: 'duration',
      duration: '20 minutes',
      body: [{ kind: 'step', text: 'Simmer.' }],
    });
  });

  it('walks until_if block', () => {
    const inner = block({ type: 'step', fields: { TEXT: 'Stir.' } });
    const b = block({
      type: 'until_if',
      fields: { MODE: 'until', CONDITION: 'thickened' },
      inputs: { BODY: inner },
    });
    const [node] = walkChain(b);
    expect(node).toMatchObject({
      kind: 'conditional',
      mode: 'until',
      condition: 'thickened',
      body: [{ kind: 'step', text: 'Stir.' }],
    });
  });

  it('walks at_the_same_time block', () => {
    const a = block({ type: 'step', fields: { TEXT: 'Cook rice.' } });
    const b_ = block({ type: 'step', fields: { TEXT: 'Sear chicken.' } });
    const parallel = block({
      type: 'at_the_same_time',
      inputs: { TRACK_A: a, TRACK_B: b_ },
    });
    const [node] = walkChain(parallel);
    expect(node).toMatchObject({
      kind: 'parallel',
      trackA: [{ kind: 'step', text: 'Cook rice.' }],
      trackB: [{ kind: 'step', text: 'Sear chicken.' }],
    });
  });

  it('walks sub_recipe_call block', () => {
    const b = block({
      type: 'sub_recipe_call',
      fields: { NAME: 'the sauce' },
    });
    const [node] = walkChain(b);
    expect(node).toMatchObject({ kind: 'subRecipe', name: 'the sauce' });
  });

  it('handles a full recipe chain: action + step + loop', () => {
    const step2 = block({ type: 'step', fields: { TEXT: 'Serve hot.' } });
    const loopBody = block({ type: 'step', fields: { TEXT: 'Fold gently.' } });
    const loop = block({
      type: 'repeat_recipe',
      fields: { COUNT: '3' },
      inputs: { BODY: loopBody },
      next: step2,
    });
    const flour = block({ type: 'ingredient', fields: { NAME: 'flour', AMOUNT: '2', UNIT: 'cups' } });
    const action = block({
      type: 'action_combine',
      fields: { RESULT: '', PARAM: '' },
      inputs: { INPUT0: flour },
      next: loop,
    });

    const nodes = walkChain(action, DEFS);
    expect(nodes).toHaveLength(3); // action, loop, step
    expect(nodes[0].kind).toBe('action');
    expect(nodes[1].kind).toBe('loop');
    expect(nodes[2].kind).toBe('step');
  });
});
