// Modal form for adding a new custom action (verb) to the vocabulary.
// On save: the ActionDef is appended, the block registered, and the vocabulary persisted.

import { useState } from 'react';
import type { ActionDef } from '../model/types.ts';

interface ActionBuilderProps {
  onSave: (def: ActionDef) => void;
  onClose: () => void;
}

const COLOUR_OPTIONS = [
  { label: 'Blue (mixing)', value: '200' },
  { label: 'Orange (cutting)', value: '45' },
  { label: 'Brown (shaping)', value: '30' },
  { label: 'Red (heat)', value: '10' },
  { label: 'Green (finishing)', value: '150' },
  { label: 'Purple (serving)', value: '270' },
  { label: 'Teal (steps)', value: '210' },
];

function generateId(verb: string): string {
  return `${verb.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now().toString(36)}`;
}

export function ActionBuilder({ onSave, onClose }: ActionBuilderProps) {
  const [verb, setVerb] = useState('');
  const [emoji, setEmoji] = useState('');
  const [colour, setColour] = useState('200');
  const [paramLabel, setParamLabel] = useState('');
  const [producesState, setProducesState] = useState('');
  const [acceptsStatesRaw, setAcceptsStatesRaw] = useState('');

  function handleSave() {
    if (!verb.trim()) return;
    const acceptsStates = acceptsStatesRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const def: ActionDef = {
      id: generateId(verb.trim()),
      verb: verb.trim(),
      emoji: emoji.trim() || undefined,
      colour,
      paramLabel: paramLabel.trim() || undefined,
      producesState: producesState.trim() || undefined,
      acceptsStates: acceptsStates.length > 0 ? acceptsStates : undefined,
    };
    onSave(def);
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <h2>New Action</h2>

        <label>
          Verb <span className="required">*</span>
          <input
            type="text"
            value={verb}
            placeholder="e.g. Caramelize"
            onChange={(e) => setVerb(e.target.value)}
            autoFocus
          />
        </label>

        <label>
          Emoji
          <input
            type="text"
            value={emoji}
            placeholder="e.g. 🍬"
            onChange={(e) => setEmoji(e.target.value)}
            maxLength={4}
          />
        </label>

        <label>
          Colour
          <select value={colour} onChange={(e) => setColour(e.target.value)}>
            {COLOUR_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          Extra param label <span className="hint">(optional, e.g. "temperature")</span>
          <input
            type="text"
            value={paramLabel}
            placeholder="e.g. temperature"
            onChange={(e) => setParamLabel(e.target.value)}
          />
        </label>

        <label>
          Produces state <span className="hint">(optional, e.g. "caramel")</span>
          <input
            type="text"
            value={producesState}
            placeholder="e.g. caramel"
            onChange={(e) => setProducesState(e.target.value)}
          />
        </label>

        <label>
          Accepts states <span className="hint">(comma-separated, e.g. "raw, mixture")</span>
          <input
            type="text"
            value={acceptsStatesRaw}
            placeholder="e.g. raw, mixture"
            onChange={(e) => setAcceptsStatesRaw(e.target.value)}
          />
        </label>

        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={handleSave}
            disabled={!verb.trim()}
          >
            Add Action
          </button>
        </div>
      </div>
    </div>
  );
}
