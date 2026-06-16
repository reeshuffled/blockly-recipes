// Tests for vocabulary persistence helpers.
// Uses a localStorage mock — no browser required.

import { describe, it, expect, beforeEach } from 'vitest';
import type { ActionDef } from '../model/types.ts';

// ── localStorage mock ─────────────────────────────────────────────────────────

const store: Record<string, string> = {};
const mockStorage = {
  getItem: (key: string) => store[key] ?? null,
  setItem: (key: string, val: string) => { store[key] = val; },
  removeItem: (key: string) => { delete store[key]; },
  clear: () => { for (const k of Object.keys(store)) delete store[k]; },
};

// Install before module load
Object.defineProperty(globalThis, 'localStorage', {
  value: mockStorage,
  writable: true,
});

// Import after mock is in place
const { loadVocabulary, saveVocabulary } = await import('../persistence/store.ts');
const { BUILT_IN_ACTION_DEFS } = await import('../blocks/actionDefs.ts');

describe('vocabulary persistence', () => {
  beforeEach(() => mockStorage.clear());

  it('returns built-in seed when localStorage is empty', () => {
    const defs = loadVocabulary();
    expect(defs).toEqual(BUILT_IN_ACTION_DEFS);
    expect(defs.length).toBeGreaterThan(0);
  });

  it('save then load round-trips the vocabulary', () => {
    const custom: ActionDef[] = [
      { id: 'caramelize', verb: 'Caramelize', colour: '200' },
      { id: 'glaze', verb: 'Glaze', colour: '45' },
    ];
    saveVocabulary(custom);
    const loaded = loadVocabulary();
    expect(loaded).toEqual(custom);
  });

  it('returns built-ins when JSON is malformed', () => {
    store['recipe_vocabulary'] = 'not-json{{{';
    const defs = loadVocabulary();
    expect(defs).toEqual(BUILT_IN_ACTION_DEFS);
  });
});
