// Root application component.
// Wires together: Blockly editor, walker, recipe model, live preview, persistence.
//
// Data flow:
//   onWorkspaceChange → walkWorkspace(ws, defs) → recipe state → renderText(recipe, servings)
//   Servings change   → re-render only (no recompile)
//   Save              → Blockly.serialization.workspaces.save → localStorage
//   Load              → localStorage → Blockly.serialization.workspaces.load
//
// Toolbox:
//   buildToolboxConfig(defs, varNames) → passed to Editor (re-renders when either changes)
//   No custom category callbacks needed — toolbox is rebuilt and pushed via updateToolbox.

import { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import * as Blockly from 'blockly';
import type { WorkspaceSvg } from 'blockly';
import { registerBlocks, registerActionBlocks, defineActionBlock } from './blocks/definitions.ts';
import { Editor } from './components/Editor.tsx';
import { Preview } from './components/Preview.tsx';
import { RecipeList } from './components/RecipeList.tsx';
import { ActionBuilder } from './components/ActionBuilder.tsx';
import { buildToolboxConfig } from './toolbox.ts';
import { walkWorkspace } from './compile/walkWorkspace.ts';
import { computeWarnings } from './render/warnings.ts';
import {
  loadAllRecipes,
  loadRecipe,
  saveRecipe,
  deleteRecipe,
  loadVocabulary,
  saveVocabulary,
  loadLastOpenId,
  saveLastOpenId,
} from './persistence/store.ts';
import { renderMarkdown } from './render/renderText.ts';
import type { ActionDef, Recipe, RecipeNode, SavedRecipe } from './model/types.ts';
import './App.css';

// ── Bootstrap ────────────────────────────────────────────────────────────────
// Load vocabulary and register all blocks before React renders.
const initialDefs = loadVocabulary();
registerBlocks();
registerActionBlocks(initialDefs);

const EMPTY_RECIPE: Recipe = { title: '', baseServings: 4, nodes: [] };

export default function App() {
  const workspaceRef = useRef<WorkspaceSvg | null>(null);
  const varNamesKeyRef = useRef('');
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Read currentId in the auto-save closure without making it a dep (avoids infinite loops)
  const currentIdRef = useRef<string | null>(null);
  const [workspaceReady, setWorkspaceReady] = useState(false);

  // Recipe metadata (stored outside Blockly)
  const [title, setTitle] = useState('');
  const [baseServings, setBaseServings] = useState(4);
  const [servings, setServings] = useState(4);

  // Compiled recipe model from the current workspace
  const [nodes, setNodes] = useState<RecipeNode[]>([]);

  // Action vocabulary
  const [defs, setDefs] = useState<ActionDef[]>(initialDefs);

  // Named variables currently in the workspace (for Variables toolbox category)
  const [varNames, setVarNames] = useState<string[]>([]);

  // ActionBuilder modal
  const [showActionBuilder, setShowActionBuilder] = useState(false);

  // Warnings (soft type state mismatches)
  const [warnings, setWarnings] = useState<{ blockId: string; message: string }[]>([]);

  // Persistence state
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [savedRecipes, setSavedRecipes] = useState<SavedRecipe[]>(loadAllRecipes);

  // Keep ref in sync so auto-save can read it without a dep
  currentIdRef.current = currentId;

  // ── Toolbox config ───────────────────────────────────────────────────────────
  // Memoized so react-blockly only calls workspace.updateToolbox() when defs or
  // varNames actually change — not on every render (which would close the flyout).
  const toolboxConfig = useMemo(
    () => buildToolboxConfig(defs, varNames),
    [defs, varNames],
  );

  // ── Workspace lifecycle ────────────────────────────────────────────────────

  const handleInject = useCallback((ws: WorkspaceSvg) => {
    workspaceRef.current = ws;
    setWorkspaceReady(true);
  }, []);

  // Load last open recipe once after workspace is ready
  useEffect(() => {
    if (!workspaceReady) return;
    const lastId = loadLastOpenId();
    if (!lastId) return;
    const saved = loadRecipe(lastId);
    if (!saved) return;
    setTitle(saved.title);
    setBaseServings(saved.baseServings);
    setServings(saved.baseServings);
    setCurrentId(saved.id);
    Blockly.serialization.workspaces.load(
      saved.workspaceJson as Parameters<typeof Blockly.serialization.workspaces.load>[0],
      workspaceRef.current!,
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceReady]);

  // Auto-save: debounced 600ms whenever workspace content changes
  useEffect(() => {
    if (!workspaceRef.current) return;
    if (nodes.length === 0 && title.trim() === '') return;

    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      if (!workspaceRef.current) return;
      const workspaceJson = Blockly.serialization.workspaces.save(workspaceRef.current);
      const saved = saveRecipe({
        id: currentIdRef.current ?? undefined,
        title: title || 'Untitled',
        baseServings,
        workspaceJson,
      });
      setCurrentId(saved.id);
      setSavedRecipes(loadAllRecipes());
      saveLastOpenId(saved.id);
    }, 600);

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [nodes, title, baseServings]);

  const handleWorkspaceChange = useCallback(
    (ws: WorkspaceSvg) => {
      const newNodes = walkWorkspace(ws, defs);
      setNodes(newNodes);

      // Collect named result variables for the Variables toolbox category.
      // Only update state when the set actually changes to avoid spurious toolbox rebuilds.
      const names = new Set<string>();
      for (const block of ws.getAllBlocks(false)) {
        const result = block.getFieldValue?.('RESULT');
        if (result && result.trim()) names.add(result.trim());
      }
      const namesArr = Array.from(names).sort();
      const namesKey = namesArr.join('\0');
      if (namesKey !== varNamesKeyRef.current) {
        varNamesKeyRef.current = namesKey;
        setVarNames(namesArr);
      }

      // Compute soft warnings and apply to blocks
      const blockIdMap = new Map<string, string>();
      let idx = 0;
      for (const block of ws.getAllBlocks(false)) {
        if (block.type.startsWith('action_')) {
          blockIdMap.set(`action_${idx}`, block.id);
          idx++;
        }
      }
      const newWarnings = computeWarnings(newNodes, defs, blockIdMap);
      setWarnings(newWarnings);

      // Apply / clear warning text on blocks
      const warningByBlockId = new Map(newWarnings.map((w) => [w.blockId, w.message]));
      for (const block of ws.getAllBlocks(false)) {
        if (block.type.startsWith('action_')) {
          const msg = warningByBlockId.get(block.id);
          (block as Blockly.Block & { setWarningText(msg: string | null): void }).setWarningText(
            msg ?? null,
          );
        }
      }
    },
    [defs],
  );

  // ── Custom action handling ───────────────────────────────────────────────────

  function handleAddAction(def: ActionDef) {
    defineActionBlock(def);
    const newDefs = [...defs, def];
    setDefs(newDefs);
    saveVocabulary(newDefs);
    setShowActionBuilder(false);
    // toolboxConfig will be rebuilt automatically on next render via buildToolboxConfig(newDefs, varNames)
  }

  // ── Persistence actions ────────────────────────────────────────────────────

  function handleNew() {
    setTitle('');
    setBaseServings(4);
    setServings(4);
    setNodes([]);
    setVarNames([]);
    setWarnings([]);
    setCurrentId(null);
    saveLastOpenId(null);
    if (workspaceRef.current) {
      workspaceRef.current.clear();
    }
  }

  function handleExport(format: 'md' | 'json') {
    let content: string;
    let mime: string;
    let ext: string;

    if (format === 'json') {
      if (!workspaceRef.current) return;
      const workspaceJson = Blockly.serialization.workspaces.save(workspaceRef.current);
      content = JSON.stringify({ title: title || 'Untitled', baseServings, workspaceJson }, null, 2);
      mime = 'application/json';
      ext = 'json';
    } else {
      content = renderMarkdown(recipe, servings);
      mime = 'text/markdown';
      ext = 'md';
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title || 'recipe'}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImport(file: File) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string) as {
          title?: string;
          baseServings?: number;
          workspaceJson?: object;
        };
        if (!data.workspaceJson || !workspaceRef.current) return;
        const t = data.title ?? 'Untitled';
        const s = data.baseServings ?? 4;
        setTitle(t);
        setBaseServings(s);
        setServings(s);
        setCurrentId(null);
        Blockly.serialization.workspaces.load(
          data.workspaceJson as Parameters<typeof Blockly.serialization.workspaces.load>[0],
          workspaceRef.current,
        );
      } catch {
        // malformed JSON — silently ignore
      }
    };
    reader.readAsText(file);
  }

  function handleLoad(id: string) {
    const recipe = savedRecipes.find((r) => r.id === id);
    if (!recipe || !workspaceRef.current) return;

    setTitle(recipe.title);
    setBaseServings(recipe.baseServings);
    setServings(recipe.baseServings);
    setCurrentId(recipe.id);

    Blockly.serialization.workspaces.load(
      recipe.workspaceJson as Parameters<typeof Blockly.serialization.workspaces.load>[0],
      workspaceRef.current,
    );
    // Walker runs automatically via onWorkspaceChange after load
  }

  function handleDelete(id: string) {
    deleteRecipe(id);
    setSavedRecipes(loadAllRecipes());
    if (currentId === id) handleNew();
  }

  function handleBaseServingsChange(n: number) {
    setBaseServings(n);
    setServings(n);
  }

  // ── Recipe model for the preview ──────────────────────────────────────────

  const recipe: Recipe = { title, baseServings, nodes };
  const displayRecipe: Recipe =
    nodes.length > 0 ? recipe : { ...EMPTY_RECIPE, title, baseServings };

  return (
    <div className="app">
      <header className="app-header">
        <span className="app-logo">🍳 Blockly Recipes</span>
        <RecipeList
          recipes={savedRecipes}
          currentId={currentId}
          title={title}
          baseServings={baseServings}
          onTitleChange={setTitle}
          onBaseServingsChange={handleBaseServingsChange}
          onNew={handleNew}
          onExport={handleExport}
          onImport={handleImport}
          onLoad={handleLoad}
          onDelete={handleDelete}
        />
      </header>

      <main className="app-body">
        <Editor
          toolboxConfig={toolboxConfig}
          className="blockly-editor"
          onInject={handleInject}
          onWorkspaceChange={handleWorkspaceChange}
        />
        <Preview
          recipe={displayRecipe}
          servings={servings}
          warnings={warnings}
          onServingsChange={setServings}
        />
      </main>

      {/* "＋ New action" button — placed in the header area, outside Blockly */}
      <button
        type="button"
        className="btn btn-new-action"
        onClick={() => setShowActionBuilder(true)}
        title="Add a new action verb to your vocabulary"
      >
        ＋ Action
      </button>

      {showActionBuilder && (
        <ActionBuilder onSave={handleAddAction} onClose={() => setShowActionBuilder(false)} />
      )}
    </div>
  );
}
