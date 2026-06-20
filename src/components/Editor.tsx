// Wraps react-blockly's BlocklyWorkspace component.
// Captures the workspace ref via onInject so the parent can call
// Blockly.serialization.workspaces.save/load directly (the JSON path).

import { useRef, useCallback, useEffect } from 'react';
import { BlocklyWorkspace } from 'react-blockly';
import type * as Blockly from 'blockly';
import type { WorkspaceSvg } from 'blockly';

// Defined outside the component so it's a stable object reference.
// react-blockly puts this in a useEffect dep array — a new object on every
// render would trigger workspace.updateToolbox() on every render, closing the flyout.
const WORKSPACE_CONFIG = {
  grid: { spacing: 20, length: 3, colour: '#ccc', snap: true },
  zoom: { controls: true, wheel: true, startScale: 1.0 },
  trashcan: true,
} as const;

interface EditorProps {
  toolboxConfig: Blockly.utils.toolbox.ToolboxDefinition;
  /** Called whenever any block changes; parent recompiles recipe from workspace. */
  onWorkspaceChange: (workspace: WorkspaceSvg) => void;
  /** Passes the workspace ref up to the parent for save/load. */
  onInject: (workspace: WorkspaceSvg) => void;
  className?: string;
}

export function Editor({ toolboxConfig, onWorkspaceChange, onInject, className }: EditorProps) {
  const injected = useRef(false);

  // Reset on unmount so StrictMode's second mount re-fires onInject with the live workspace.
  useEffect(() => () => { injected.current = false; }, []);

  const handleInject = useCallback(
    (ws: WorkspaceSvg) => {
      if (!injected.current) {
        injected.current = true;

        // Set context-aware placeholder text when a comment bubble opens.
        ws.addChangeListener((event) => {
          const e = event as { type: string; bubbleType?: string; blockId?: string; isOpen?: boolean };
          if (e.type !== 'bubble_open' || e.bubbleType !== 'comment' || !e.isOpen) return;
          setTimeout(() => {
            const block = e.blockId ? ws.getBlockById(e.blockId) : null;
            const placeholder =
              block?.type === 'ingredient'
                ? 'Prep note, e.g. melted & cooled'
                : 'Aside or tip, e.g. dough will be very soft';
            document
              .querySelectorAll<HTMLTextAreaElement>('.blocklyCommentTextarea')
              .forEach((ta) => { ta.placeholder = placeholder; });
          }, 0);
        });

        onInject(ws);
      }
    },
    [onInject],
  );

  return (
    <BlocklyWorkspace
      className={className}
      toolboxConfiguration={toolboxConfig}
      workspaceConfiguration={WORKSPACE_CONFIG}
      onInject={handleInject}
      onWorkspaceChange={onWorkspaceChange}
    />
  );
}
