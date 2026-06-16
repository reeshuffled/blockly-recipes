# Blockly Recipes

A visual recipe editor built with [Blockly](https://developers.google.com/blockly). Drag and drop blocks to build cooking recipes, then get a scaled, human-readable recipe with an auto-generated ingredient list.

## Features

- **Visual block editor** — drag ingredients, actions, loops, conditionals, and parallel tracks onto the canvas
- **Live preview** — recipe text updates as you build; servings slider scales all amounts in real time
- **Custom action vocabulary** — add your own cooking verbs (Combine, Fold, Roast, …) with optional emoji, colour, and state metadata
- **Named results** — name any action's output (e.g. "dough") and reference it later as a variable
- **Soft warnings** — mismatched ingredient states (e.g. passing raw dough to a frosting action) are flagged on the block
- **Persistence** — recipes and vocabulary are saved to `localStorage`; no backend required

## Block types

| Block | Description |
|---|---|
| `ingredient` | Carries name, amount, and unit; drops into action slots |
| `action_*` | User-defined verb; accepts 1–N ingredient/variable inputs via mutator |
| `var_ref` | References a named result from an earlier action |
| `step` | Free-text instruction note |
| `repeat_recipe` | Repeat body steps N times |
| `timer_recipe` | Perform body steps for a set duration |
| `until_if` | Conditional: *until golden brown* / *if dough is sticky* |
| `at_the_same_time` | Two parallel tracks (nest for 3+) |
| `sub_recipe_call` | Inline reference to a saved sub-recipe |

## Getting started

```bash
npm install
npm run dev        # dev server at http://localhost:5173
npm run build      # production build → dist/
npm test           # run tests once
npm run test:watch # watch mode
```

## Project structure

```
src/
  blocks/          # Blockly block registrations and built-in action vocabulary
  compile/         # walkWorkspace — converts Blockly workspace to RecipeNode[]
  components/      # React UI (Editor, Preview, RecipeList, ActionBuilder, ServingsControl)
  model/           # Core types: ActionDef, RecipeNode, Recipe, SavedRecipe
  persistence/     # localStorage read/write for recipes and vocabulary
  render/          # renderText, shoppingList, warnings (no Blockly dependency)
  tests/           # Vitest unit tests for compiler and renderer
  toolbox.ts       # Builds the Blockly toolbox config from current vocabulary
  App.tsx          # Root: wires editor → compiler → recipe state → preview
```
