# TagPro Map Editor Blueprint

This blueprint documents architecture, core data model, and a robust Tool/VectorEffect plugin system. It is intentionally new (not based on LEGACY_EDITOR). Diagrams are Mermaid-style class diagrams for clarity.

---

## 1. Architectural Overview

### 1.1 Core subsystems
- **Document/Map Model**: Layered tile + vector data + metadata.
- **Renderer**: Canvas/SVG mix for tiles + vector + markup.
- **Input/Interaction**: Pointer, keyboard, gestures, snapping.
- **Tool System**: Built-in and plugin tools with event-driven undo.
- **VectorEffect System**: Vector shapes + effects that auto-generate tiles.
- **Undo/Redo**: Event queue and reversible operations.
- **Persistence**: LocalStorage autosave, file import/export, uploads.
- **Collaboration**: Realtime sync, cursor presence, lock/conflict rules.
- **Symmetry**: Automatic mirroring for edits.

### 1.2 Layer stack (bottom → top)
1. **Floor Tile Layer** (floor-only tiles)
2. **Automatic Tile Layer** (generated from VectorEffects)
3. **Manual Tile Layer** (user edits)
4. **Vector Layer** (shapes & effects)
5. **Markup Vector Layer** (analytics overlays, tool UI modals)

---

## 2. Class Diagrams

### 2.1 Map document & layers

```mermaid
classDiagram
class MapDocument {
  +string id
  +MapMeta meta
  +TileGrid floorGrid
  +TileGrid autoGrid
  +TileGrid manualGrid
  +LogicDocument logic
  +VectorScene vectorScene
  +MarkupScene markupScene
  +SuggestionsBoard suggestions
  +SymmetrySettings symmetry
  +History history
  +CollabState collab
  +DocumentEvents events
  +validate(): ValidationReport
  +exportTPMV(): TPMVFile
  +exportPNG(): PNGBlob
  +exportJSON(): object
}

class MapMeta {
  +string name
  +int width
  +int height
  +string author
  +string description
  +Date createdAt
  +Date updatedAt
}

class TileGrid {
  +int width
  +int height
  +TileLayerType type
  +Tile[] data
  +get(x,y): Tile
  +set(x,y,tile)
  +fill(rect,tile)
  +cloneRegion(rect): TilePatch
  +applyPatch(patch)
}

class VectorScene {
  +VectorShape[] shapes
  +VectorEffectBinding[] bindings
  +addShape(shape)
  +removeShape(id)
  +updateShape(id, delta)
  +listBindings(shapeId): VectorEffectBinding[]
}

class MarkupScene {
  +MarkupElement[] elements
  +add(element)
  +remove(id)
  +clear(scope)
}

class SuggestionsBoard {
  +SuggestionItem[] items
  +add(item)
  +remove(id)
  +clear(scope)
}

class SymmetrySettings {
  +SymmetryMode mode
  +SymmetryAxis axis
  +applyToPoint(p): Point[]
  +applyToRect(r): Rect[]
}

MapDocument --> MapMeta
MapDocument --> TileGrid : floor/auto/manual
MapDocument --> LogicDocument
MapDocument --> VectorScene
MapDocument --> MarkupScene
MapDocument --> SuggestionsBoard
MapDocument --> SymmetrySettings
```

### 2.2 Vector shapes & effects

```mermaid
classDiagram
class VectorShape {
  +string id
  +string type
  +Transform2D transform
  +Style style
  +BBox bbox
  +getGeometry(): Geometry
}

class LineShape {
  +Point a
  +Point b
}

class RectShape {
  +Point origin
  +Size size
  +float radius
}

class CircleShape {
  +Point center
  +float radius
}

class PointShape {
  +Point p
}

class VectorEffectBinding {
  +string id
  +string effectNamespace
  +EffectParams params
  +EffectRuntimeState state
  +EffectState defaultState
}

class VectorEffect {
  <<interface>>
  +metadata: EffectMetadata
  +defaultState: EffectState
  +onInit(ctx)
  +onAttach(ctx, shapeId)
  +onDetach(ctx, shapeId)
  +onShapeChanged(ctx, shapeId, delta)
  +onParamsChanged(ctx, shapeId, params)
  +onTick(ctx, dt)
  +onBeforeExport(ctx)
  +onAfterExport(ctx)
}

class EffectMetadata {
  +string name
  +string namespace
  +string version
  +string author
  +string homepage
  +string contact
  +string description
  +EditorCompat compat
}

VectorShape <|-- LineShape
VectorShape <|-- RectShape
VectorShape <|-- CircleShape
VectorShape <|-- PointShape
VectorEffectBinding --> VectorEffect
VectorEffectBinding --> VectorShape
```

### 2.2.1 Logic metadata (TagPro .json)

```mermaid
classDiagram
class LogicDocument {
  +Record<PosKey, SwitchLogic> switches
  +Record<PosKey, FieldLogic> fields
  +Record<PosKey, PortalLogic> portals
  +Point[] marsballs
  +SpawnPoints spawnPoints
  +MapInfo info
}

class MapInfo {
  +string name
  +string author
  +string gameMode
  +bool flagsArePotatoes
  +int potatoTime
}

class SwitchLogic {
  +ToggleTarget[] toggle
  +int timer
}

class ToggleTarget {
  +Point pos
}

class FieldLogic {
  +string defaultState
}

class PortalLogic {
  +Point destination
  +int cooldown
}

class SpawnPoints {
  +SpawnLogic[] red
  +SpawnLogic[] blue
}

class SpawnLogic {
  +int x
  +int y
  +int radius
  +int weight
}

LogicDocument --> MapInfo
LogicDocument --> SwitchLogic
LogicDocument --> FieldLogic
LogicDocument --> PortalLogic
LogicDocument --> SpawnPoints
SpawnPoints --> SpawnLogic
```

### 2.3 Tools & plugin system

```mermaid
classDiagram
class ToolManager {
  +ToolRegistry registry
  +Tool active
  +setActive(toolId)
  +handlePointer(e)
  +handleKey(e)
  +setMarkupScope(scope)
}

class ToolRegistry {
  +register(tool)
  +unregister(id)
  +get(id): Tool
  +list(): Tool[]
}

class Tool {
  <<interface>>
  +metadata: ToolMetadata
  +onInit(ctx)
  +onActivate(ctx)
  +onDeactivate(ctx)
  +onPointerDown(ctx, e)
  +onPointerMove(ctx, e)
  +onPointerUp(ctx, e)
  +onKeyDown(ctx, e)
  +onKeyUp(ctx, e)
  +onSelectionChanged(ctx)
  +onTick(ctx, dt)
  +onRemove(ctx)
}

class ToolMetadata {
  +string id
  +string name
  +string namespace
  +string version
  +string author
  +string description
  +string[] inputs
  +EditorCompat compat
}

class ToolContext {
  +MapDocument doc
  +History history
  +Selection selection
  +SymmetrySettings symmetry
  +MarkupScene markup
  +SuggestionsBoard suggestions
  +UIBridge ui
  +CollabBridge collab
  +ToolAPI api
}

class ToolAPI {
  +applyTilePatch(layer, patch)
  +createVectorShape(shape)
  +updateVectorShape(id, delta)
  +removeVectorShape(id)
  +addVectorEffect(shapeId, effectNamespace, params)
  +removeVectorEffect(bindingId)
  +queueEvent(event)
}

ToolManager --> ToolRegistry
ToolManager --> Tool
Tool --> ToolContext
ToolContext --> ToolAPI
```

### 2.4 Undo/Redo & Event system

```mermaid
classDiagram
class History {
  +EventQueue queue
  +Stack<HistoryBatch> undo
  +Stack<HistoryBatch> redo
  +beginBatch(label)
  +commitBatch()
  +undo()
  +redo()
}

class EventQueue {
  +push(Event)
  +replay(batch)
}

class HistoryBatch {
  +string label
  +Event[] events
}

class Event {
  <<interface>>
  +string type
  +apply(doc)
  +revert(doc)
}

class TilePatchEvent {
  +LayerType layer
  +TilePatch before
  +TilePatch after
}

class VectorShapeEvent {
  +string shapeId
  +ShapeDelta before
  +ShapeDelta after
}

class VectorEffectEvent {
  +string bindingId
  +EffectDelta before
  +EffectDelta after
}

class MarkupEvent {
  +MarkupDelta before
  +MarkupDelta after
}

History --> EventQueue
HistoryBatch --> Event
Event <|-- TilePatchEvent
Event <|-- VectorShapeEvent
Event <|-- VectorEffectEvent
Event <|-- MarkupEvent
```

### 2.5 Collaboration

```mermaid
classDiagram
class CollabState {
  +string sessionId
  +UserPresence[] users
  +ConflictPolicy policy
  +bool isHost
  +connect(password)
  +disconnect()
}

class UserPresence {
  +string userId
  +string name
  +Color color
  +Point cursor
  +Selection selection
}

class CollabBridge {
  +broadcastEvent(Event)
  +broadcastCursor(Presence)
  +receive(Event)
}

CollabState --> UserPresence
CollabState --> CollabBridge
```

---

## 3. Data Model Details

### 3.1 Tile layers
- **Floor layer**: only floor-type tile IDs allowed.
- **Automatic layer**: generated by VectorEffects; users do not paint directly.
- **Manual layer**: direct edits and Tile Move.
- **Composition at export**: `final = floor + auto + manual`, with manual overriding auto at conflicts.

### 3.2 Vector shapes & effects
- Shapes are always editable and can be selected and transformed.
- VectorEffects are attached per shape. Each effect produces tiles into auto layer.
- Effects can add internal state; all state changes must be undoable via events.

### 3.3 Markup layer
- Used for analytics overlays and interactive SVG UI (modals, buttons, sliders).
- Markup elements are non-exported; they can be scoped per tool and removed on deactivate.

---

## 4. Plugin Formats

### 4.1 VectorEffect package (.tpmve)
- File extension: `*.tpmve`
- Archive format: ZIP
- Required files:
  - `METADATA.json`
  - `index.js`

Example METADATA.json:
```json
{
  "name": "Wall Line",
  "namespace": "com.herokuapp.fortunatemaps.effects.wallLine",
  "version": "1.0.0",
  "author": "Example Dev",
  "homepage": "https://example.com",
  "contact": "dev@example.com",
  "description": "Draws solid wall tiles along a line.",
  "editorCompat": {
    "minVersion": "1.0.0",
    "maxVersion": "2.0.0"
  }
}
```

index.js interface (conceptual):
```js
export default {
  metadata,
  onInit(ctx) {},
  onAttach(ctx, shapeId) {},
  onDetach(ctx, shapeId) {},
  onShapeChanged(ctx, shapeId, delta) {},
  onParamsChanged(ctx, shapeId, params) {},
  onTick(ctx, dt) {},
  onBeforeExport(ctx) {},
  onAfterExport(ctx) {}
}
```

### 4.2 Tool package (.tpmt)
- File extension: `*.tpmt`
- Archive format: ZIP
- Required files:
  - `METADATA.json`
  - `index.js`
- Same metadata schema as VectorEffects, with tool-specific `inputs` list.

---

## 5. Built-in Tools (as tool files)
- **Select (Box)**
- **Brush** (manual tiles)
- **Tile Move** (manual layer)
- **Draw Vector Line**
- **Draw Vector Rectangle**
- **Draw Vector Circle**
- **Draw Vector Point**
- **Tile Settings** (edit per-tile logic metadata like portal/switch cooldowns)
- **Portal Linking** (link portal pairs / sets)
- **Rotate 90°**
- **Flip Horizontal / Vertical**
- **Resize Map**
- **Analysis Tool(s)** (e.g., find isolated areas, flag routes)

All built-ins live in the same plugin format to keep parity with user tools.

---

## 6. Tool + Effect APIs (behavioral contract)

### 6.1 Tool API surface
- `applyTilePatch(layer, patch)` generates a `TilePatchEvent`.
- `createVectorShape`, `updateVectorShape`, `removeVectorShape` create `VectorShapeEvent`.
- `addVectorEffect`/`removeVectorEffect` create `VectorEffectEvent`.
- `queueEvent(event)` allows custom domain events (must implement `apply`/`revert`).

### 6.2 VectorEffect API surface
- `ctx.tiles.setAutoPatch(patch)` writes to auto layer only.
- `ctx.tiles.sample(layer, region)` reads tiles for analysis.
- `ctx.vector.getShape(shapeId)` provides immutable geometry snapshot.
- `ctx.history.push(event)` enforces undo consistency.
- **Execution model**: Effects run only on vector element changes (no continuous polling by default).
- **State model**: Each effect defines `defaultState`; vector elements store per-effect state instances only.
- **Multiplicity**: Multiple effects can attach to one vector element; one effect can attach to many elements.
- **Purity**: Vector element → VectorEffect → auto layer pipeline is pure; undo/redo tracks shape data + per-effect state only.
- **Lifecycle**: Vector elements emit change/delete events consumed by attached effects.

---

## 7. Selection System

```mermaid
classDiagram
class Selection {
  +SelectionType type
  +Rect bounds
  +string[] shapeIds
  +TilePatch tilePatch
  +clear()
  +setTiles(patch)
  +setShapes(ids)
}
```

Selections work for both manual tiles and vector shapes. Tools receive selection updates via `onSelectionChanged`.

---

## 8. Export / Import

### 8.1 .tpmv (Vector Map)
- MessagePack-encoded, then gzipped, with `.tpmv` extension.
- Stores:
  - metadata
  - floor/auto/manual grids
  - vector shapes + effect bindings + params
  - logic metadata (portal links, cooldowns, spawns, gate colors)
  - symmetry settings

### 8.2 .png (TagPro map)
- Export uses composed layer stack.
- Vector data is not stored in PNG.
- TagPro PNG/JSON map pairs do not have versioning.
### 8.3 TagPro .json (logic)
- Export a separate logic file that pairs with the PNG for TagPro.
- Gate color is stored as tile types in-editor, but exported as standard gate tiles with color data in logic.

Gate tile export mapping (example):
| Editor Tile Type | Exported PNG Tile | Logic JSON |
|---|---|---|
| GateBlue | Gate | gate.color = "blue" |
| GateRed | Gate | gate.color = "red" |
| GateYellow | Gate | gate.color = "yellow" |

Logic tiles & metadata (based on TagPro logic JSON example):
| Tile / Feature | Stored In MapDocument.logic | TagPro JSON shape |
|---|---|---|
| Switch / Button | `switches: Record<PosKey, SwitchLogic>` | `switches["x,y"] = { toggle: [{ pos:{x,y} }...], timer }` |
| Gate / Field | `fields: Record<PosKey, FieldLogic>` | `fields["x,y"] = { defaultState: "red|blue|off" }` |
| Portal | `portals: Record<PosKey, PortalLogic>` | `portals["x,y"] = { destination:{x,y}, cooldown }` |
| Marsball | `marsballs: Point[]` | `marsballs = [{x,y}...]` |
| Spawn | `spawnPoints: { red: SpawnLogic[], blue: SpawnLogic[] }` | `spawnPoints.red|blue = [{x,y,radius,weight}...]` |

Notes:
- `PosKey` uses `"x,y"` string keys in logic JSON.
- Gate color is stored as tile type in-editor, but exported as `fields["x,y"].defaultState`.
- Portal Linking tool edits `portals` pairs (destination + cooldown).

### 8.4 TagPro PNG palette (reference)
- Each pixel is a tile; color values map to tile IDs.
- This palette should be the canonical mapping for PNG import/export.

TagPro PNG hex colors (reference):
| Element | Hex |
|---|---|
| Background | 000000 |
| Wall | 787878 |
| Tile (Floor) | D4D4D4 |
| Red Flag | FF0000 |
| Blue Flag | 0000FF |
| Yellow Flag | 808000 |
| Red End Zone | B90000 |
| Blue End Zone | 190094 |
| Boost | FFFF00 |
| Button | B97A57 |
| Gate | 007500 |
| Bomb | FF8000 |
| Powerup | 00FF00 |
| Spike | 373737 |
| Red Team Tile | DCBABA |
| Blue Team Tile | BBB8DD |
| Red Spawn Tile | 9B0000 |
| Blue Spawn Tile | 00009B |
| Portal | CAC000 |
| Red Boost | FF7373 |
| Blue Boost | 7373FF |
| 45° wall ◣ | 807040 |
| 135° wall ◤ | 408050 |
| 225° wall ◥ | 405080 |
| 315° wall ◢ | 804070 |
| Red Potato | FF8080 |
| Blue Potato | 8080FF |
| Yellow Potato | 656500 |
| Gravity Well | 202020 |
| Yellow Team Tile | DCDCBA |

### 8.5 Logic details (TagPro wiki behavior summary)
- Fields defaultState allowed values: `red`, `blue`, `on`, `off` (omit defaults to `off`).
- Switch `timer`: `> 0` is seconds to turn off after last activation; `0` ignores timer; `< 0` stays on.
- Portal `cooldown`: default `20000` ms; `0` removes cooldown; destination can be one-way.
- Portal `destination` is optional (one-way portals allowed).
- Spawn points: `radius` and `weight` affect weighted random spawn within radius.
- Potatoes: `info.flagsArePotatoes` and `info.potatoTime` or use potato tiles directly.

### 8.6 Unknown tiles
- Unknown tile colors map to Background on import.
- User is notified when unknown tiles are encountered.

---

## 9. Collaboration

- Host creates session with password via **socket.io**.
- Remote users join and see colored cursors + usernames.
- Real-time events broadcast: tool events, history events, selection, cursor.
- Conflict handling: real-time only, no explicit conflict resolution yet.

---

## 10. Symmetry

- UI-driven (not a tool).
- Options: none, horizontal, vertical, rotational. Rotational maps `(x, y) => (MAP_WIDTH - x, MAP_HEIGHT - y)`.
- Implemented as a transform helper in Tool API so all edits are mirrored consistently.

---

## 11. Suggested Implementation Phases

1. **Document + Layer model**
2. **Renderer (tile + vector + markup)**
3. **History + Event system**
4. **Tool framework**
5. **VectorEffects**
6. **Import/export (.tpmv/.png)**
7. **Collaboration + presence**
8. **Polish: symmetry, analytics tools, UI modals**

---

## 12. Open Decisions (for early alignment)
- Tile ID schema + palette configuration.
- SVG vs Canvas hybrid for markup/tool modals.
- Worker message protocol details (event schema, batching, backpressure).

## 13. Worker Execution Model (Tools + Effects)
- **Security boundary**: All tools and VectorEffects run inside a single dedicated Web Worker.
- **Lifecycle**: Worker is created at app start and terminated at app close.
- **Host ↔ Worker**: Communication via structured messages (postMessage), using a defined protocol for events, commands, and data snapshots.
- **Responsibility split**:
  - Host owns DOM, rendering, input capture, and authoritative document state.
  - Worker executes tool/effect logic, produces standardized events/patches for the host to apply/undo.
- **Errors**: Worker errors are forwarded to host and logged to the console (initially).
- **Access**: Tools/effects can call the full tile/vector manipulation APIs exposed by the document.

## 14. Rendering Model
- **Tiles**: Canvas for floor/auto/manual layers; wall tiles should render with bleed blending (see legacy quadrant logic).
- **Vectors/Markup**: SVG DOM overlays.
- Max map size: 3600 tiles total (performance constraints are mild).

## 15. Vector Editing UX
- Shapes are lines/rectangles/circles only, with full vector-editing affordances.
- Grid snapping is always on; snapping targets tile centers.
- Each vector element is wrapped in a group to allow effects to add child visuals cleanly.

## 16. Validation & Suggestions UI
- Right sidebar with expandable cards for errors/suggestions.
- Tools and VectorEffects can push structured items into this UI.
- Export errors (e.g., `exportJSON`) should push a suggestion item and surface a popup.

SuggestionItem schema (example):
```json
{
  "id": "export-json-error-001",
  "title": "Export failed",
  "message": "Portal destination is missing for 15,1.",
  "severity": "error",
  "scope": "export"
}
```

## 17. Storage
- LocalStorage used up to browser limits (no custom cap).

## 18. Plugin Trust
- Plugins may be signed or unsigned.
- Signed plugins are verified using a maintainer public key.
- Unsigned plugins show a warning before install.
