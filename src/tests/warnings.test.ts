// Tests for the soft type-state warning system.

import { describe, it, expect } from 'vitest';
import { computeWarnings } from '../render/warnings.ts';
import type { ActionDef, RecipeNode } from '../model/types.ts';

const BAKE_DEF: ActionDef = {
  id: 'bake',
  verb: 'Bake',
  colour: '10',
  producesState: 'baked',
  acceptsStates: ['shaped'],
};

const COMBINE_DEF: ActionDef = {
  id: 'combine',
  verb: 'Combine',
  colour: '200',
  producesState: 'mixture',
  acceptsStates: ['raw'],
};

const KNEAD_DEF: ActionDef = {
  id: 'knead',
  verb: 'Knead',
  colour: '30',
  producesState: 'dough',
  acceptsStates: ['mixture'],
};

const SHAPE_DEF: ActionDef = {
  id: 'shape',
  verb: 'Shape',
  colour: '30',
  producesState: 'shaped',
  acceptsStates: ['dough'],
};

const DEFS = [COMBINE_DEF, KNEAD_DEF, SHAPE_DEF, BAKE_DEF];

function makeBlockIds(nodes: RecipeNode[]): Map<string, string> {
  const map = new Map<string, string>();
  let i = 0;
  for (const node of nodes) {
    if (node.kind === 'action') {
      map.set(`action_${i}`, `block_${i}`);
      i++;
    }
  }
  return map;
}

describe('computeWarnings', () => {
  it('produces no warnings for a correct flow', () => {
    // flour(raw) → Combine → mixture → Knead → dough → Shape → shaped → Bake → baked
    const nodes: RecipeNode[] = [
      {
        kind: 'action',
        verbId: 'combine',
        verb: 'Combine',
        inputs: [{ kind: 'ingredient', name: 'flour', amount: 1, unit: 'cups' }],
        producesState: 'mixture',
        acceptsStates: ['raw'],
      },
      {
        kind: 'action',
        verbId: 'knead',
        verb: 'Knead',
        inputs: [{ kind: 'prevResult' }],
        producesState: 'dough',
        acceptsStates: ['mixture'],
      },
      {
        kind: 'action',
        verbId: 'shape',
        verb: 'Shape',
        inputs: [{ kind: 'prevResult' }],
        producesState: 'shaped',
        acceptsStates: ['dough'],
      },
      {
        kind: 'action',
        verbId: 'bake',
        verb: 'Bake',
        inputs: [{ kind: 'prevResult' }],
        producesState: 'baked',
        acceptsStates: ['shaped'],
      },
    ];
    const warnings = computeWarnings(nodes, DEFS, makeBlockIds(nodes));
    expect(warnings).toHaveLength(0);
  });

  it('warns when Bake receives a raw ingredient directly', () => {
    const nodes: RecipeNode[] = [
      {
        kind: 'action',
        verbId: 'bake',
        verb: 'Bake',
        inputs: [{ kind: 'ingredient', name: 'flour', amount: 1, unit: 'cups' }],
        producesState: 'baked',
        acceptsStates: ['shaped'],
      },
    ];
    const warnings = computeWarnings(nodes, DEFS, makeBlockIds(nodes));
    expect(warnings).toHaveLength(1);
    expect(warnings[0].message).toMatch(/Bake/);
    expect(warnings[0].message).toMatch(/shaped/);
    expect(warnings[0].message).toMatch(/raw/);
  });

  it('warns when Bake receives mixture (wrong state from prevResult)', () => {
    const nodes: RecipeNode[] = [
      {
        kind: 'action',
        verbId: 'combine',
        verb: 'Combine',
        inputs: [{ kind: 'ingredient', name: 'eggs', amount: 2, unit: 'piece' }],
        producesState: 'mixture',
        acceptsStates: ['raw'],
      },
      {
        kind: 'action',
        verbId: 'bake',
        verb: 'Bake',
        inputs: [{ kind: 'prevResult' }],
        producesState: 'baked',
        acceptsStates: ['shaped'],
      },
    ];
    const warnings = computeWarnings(nodes, DEFS, makeBlockIds(nodes));
    // Bake got mixture, expected shaped
    expect(warnings.some((w) => w.message.includes('mixture'))).toBe(true);
  });

  it('resolves named varRef states correctly', () => {
    const nodes: RecipeNode[] = [
      {
        kind: 'action',
        verbId: 'shape',
        verb: 'Shape',
        inputs: [{ kind: 'ingredient', name: 'dough', amount: 1, unit: 'piece' }],
        resultName: 'loaf',
        producesState: 'shaped',
        acceptsStates: ['dough'],
      },
      {
        kind: 'action',
        verbId: 'bake',
        verb: 'Bake',
        inputs: [{ kind: 'varRef', name: 'loaf' }],
        producesState: 'baked',
        acceptsStates: ['shaped'],
      },
    ];
    // shape gets 'dough' for raw input → warns; bake gets 'shaped' for loaf → ok
    const warnings = computeWarnings(nodes, DEFS, makeBlockIds(nodes));
    // Only the shape warning (raw→dough mismatch), not a bake warning
    expect(warnings.every((w) => !w.message.includes('Bake'))).toBe(true);
  });

  it('produces no warnings for actions with no acceptsStates constraint', () => {
    const nodes: RecipeNode[] = [
      {
        kind: 'action',
        verbId: 'serve',
        verb: 'Serve',
        inputs: [{ kind: 'ingredient', name: 'cake', amount: 1, unit: 'piece' }],
        // No acceptsStates → no constraints
      },
    ];
    const warnings = computeWarnings(nodes, DEFS, makeBlockIds(nodes));
    expect(warnings).toHaveLength(0);
  });
});
