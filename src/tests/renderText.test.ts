// Golden tests for the pure text renderer.
// No Blockly dependency — tests run in Node with vitest.

import { describe, it, expect } from 'vitest';
import { renderText, formatAmount } from '../render/renderText.ts';
import type { Recipe } from '../model/types.ts';

// ── formatAmount ─────────────────────────────────────────────────────────────

describe('formatAmount', () => {
  it('formats whole numbers', () => {
    expect(formatAmount(2)).toBe('2');
    expect(formatAmount(10)).toBe('10');
  });

  it('formats common vulgar fractions', () => {
    expect(formatAmount(0.5)).toBe('½');
    expect(formatAmount(0.25)).toBe('¼');
    expect(formatAmount(0.333)).toBe('⅓');
    expect(formatAmount(0.666)).toBe('⅔');
    expect(formatAmount(0.75)).toBe('¾');
  });

  it('formats mixed numbers', () => {
    expect(formatAmount(1.5)).toBe('1½');
    expect(formatAmount(2.25)).toBe('2¼');
  });

  it('falls back to decimal for non-vulgar fractions', () => {
    expect(formatAmount(1.8)).toBe('1.8');
  });
});

// ── renderText: action-based recipe ──────────────────────────────────────────

describe('renderText with actions', () => {
  it('renders title and servings', () => {
    const recipe: Recipe = {
      title: 'Bread',
      baseServings: 2,
      nodes: [],
    };
    const text = renderText(recipe, 2);
    expect(text).toContain('Bread');
    expect(text).toContain('Serves: 2');
  });

  it('renders action with ingredient inputs', () => {
    const recipe: Recipe = {
      title: 'Dough',
      baseServings: 1,
      nodes: [
        {
          kind: 'action',
          verbId: 'combine',
          verb: 'Combine',
          inputs: [
            { kind: 'ingredient', name: 'flour', amount: 3, unit: 'cups' },
            { kind: 'ingredient', name: 'salt', amount: 1.5, unit: 'tsp' },
          ],
          resultName: 'dough',
        },
      ],
    };
    const text = renderText(recipe, 1);
    expect(text).toContain('Ingredients:');
    expect(text).toContain('3 cups flour');
    expect(text).toContain('1½ tsp salt');
    expect(text).toContain('Combine');
    expect(text).toContain('→ dough');
  });

  it('scales ingredient amounts by servings', () => {
    const recipe: Recipe = {
      title: 'Sauce',
      baseServings: 2,
      nodes: [
        {
          kind: 'action',
          verbId: 'simmer',
          verb: 'Simmer',
          inputs: [{ kind: 'ingredient', name: 'butter', amount: 2, unit: 'tbsp' }],
        },
      ],
    };
    const text = renderText(recipe, 4); // 2× scale
    expect(text).toContain('4 tbsp butter');
  });

  it('renders prevResult input using current noun', () => {
    const recipe: Recipe = {
      title: 'Bread',
      baseServings: 1,
      nodes: [
        {
          kind: 'action',
          verbId: 'combine',
          verb: 'Combine',
          inputs: [{ kind: 'ingredient', name: 'flour', amount: 1, unit: 'cups' }],
          resultName: 'dough',
          producesState: 'dough',
        },
        {
          kind: 'action',
          verbId: 'knead',
          verb: 'Knead',
          inputs: [{ kind: 'prevResult' }],
        },
      ],
    };
    const text = renderText(recipe, 1);
    // Second action should reference the named result "dough"
    expect(text).toContain('Knead dough');
  });

  it('renders varRef input by name', () => {
    const recipe: Recipe = {
      title: 'Test',
      baseServings: 1,
      nodes: [
        {
          kind: 'action',
          verbId: 'bake',
          verb: 'Bake',
          inputs: [{ kind: 'varRef', name: 'my dough' }],
          param: '425°F',
        },
      ],
    };
    const text = renderText(recipe, 1);
    expect(text).toContain('Bake my dough');
    expect(text).toContain('425°F');
  });

  it('renders step (free-text note) block', () => {
    const recipe: Recipe = {
      title: 'Note',
      baseServings: 1,
      nodes: [{ kind: 'step', text: 'Rest for 30 minutes.' }],
    };
    const text = renderText(recipe, 1);
    expect(text).toContain('Rest for 30 minutes.');
  });

  it('renders loop (count) block', () => {
    const recipe: Recipe = {
      title: 'Bread',
      baseServings: 1,
      nodes: [
        {
          kind: 'loop',
          mode: 'count',
          count: 5,
          duration: '',
          body: [{ kind: 'step', text: 'Fold the dough.' }],
        },
      ],
    };
    const text = renderText(recipe, 1);
    expect(text).toContain('Repeat 5 times');
    expect(text).toContain('Fold the dough.');
  });

  it('renders loop (duration) block', () => {
    const recipe: Recipe = {
      title: 'Bread',
      baseServings: 1,
      nodes: [
        {
          kind: 'loop',
          mode: 'duration',
          count: 1,
          duration: '10 minutes',
          body: [{ kind: 'step', text: 'Stir constantly.' }],
        },
      ],
    };
    const text = renderText(recipe, 1);
    expect(text).toContain('For 10 minutes');
    expect(text).toContain('Stir constantly.');
  });

  it('renders conditional (until) block', () => {
    const recipe: Recipe = {
      title: 'Jam',
      baseServings: 1,
      nodes: [
        {
          kind: 'conditional',
          mode: 'until',
          condition: 'set',
          body: [{ kind: 'step', text: 'Stir and check consistency.' }],
        },
      ],
    };
    const text = renderText(recipe, 1);
    expect(text).toContain('Until set:');
    expect(text).toContain('Stir and check consistency.');
  });

  it('renders parallel tracks', () => {
    const recipe: Recipe = {
      title: 'Rice and sauce',
      baseServings: 2,
      nodes: [
        {
          kind: 'parallel',
          trackA: [{ kind: 'step', text: 'Cook the rice.' }],
          trackB: [{ kind: 'step', text: 'Reduce the sauce.' }],
        },
      ],
    };
    const text = renderText(recipe, 2);
    expect(text).toContain('At the same time:');
    expect(text).toContain('Meanwhile:');
    expect(text).toContain('Cook the rice.');
    expect(text).toContain('Reduce the sauce.');
  });

  it('renders empty workspace gracefully', () => {
    const empty: Recipe = { title: 'Empty', baseServings: 2, nodes: [] };
    const text = renderText(empty, 2);
    expect(text).toContain('Empty');
    expect(text).not.toContain('Ingredients:');
    expect(text).not.toContain('Instructions:');
  });
});
