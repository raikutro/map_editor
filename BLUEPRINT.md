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
  +SymmetrySettings symmetry
  +History history
  +CollabState collab
  +DocumentEvents events
  +validate(): ValidationReport
  +exportTPMV(): TPMVFile
  +exportPNG(): PNGBlob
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
}

class VectorEffect {
  <<interface>>
  +metadata: EffectMetadata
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
  +PortalLogic[] portals
  +GateLogic[] gates
  +SpawnLogic[] spawns
  +SwitchLogic[] switches
  +Map<string, TileLogic> tileLogic
}

class TileLogic {
  +string tileId
  +Map<string, any> props
}

class PortalLogic {
  +string id
  +Point[] tiles
  +string linkId
  +float cooldown
}

class GateLogic {
  +string id
  +GateColor color
}

class SpawnLogic {
  +Point center
  +float radius
  +Team team
}

class SwitchLogic {
  +string id
  +string gateId
  +float cooldown
}

LogicDocument --> TileLogic
LogicDocument --> PortalLogic
LogicDocument --> GateLogic
LogicDocument --> SpawnLogic
LogicDocument --> SwitchLogic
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
- Spawn points: `radius` and `weight` affect weighted random spawn within radius.
- Potatoes: `info.flagsArePotatoes` and `info.potatoTime` or use potato tiles directly.

---

## 9. Collaboration

- Host creates session with password via **socket.io**.
- Remote users join and see colored cursors + usernames.
- Real-time events broadcast: tool events, history events, selection, cursor.
- Conflict policy: last-write-wins for tiles, deterministic ordering for shape edits.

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
- Effect execution cadence: on change vs incremental streaming.
- Worker message protocol details (event schema, batching, backpressure).

## 13. Worker Execution Model (Tools + Effects)
- **Security boundary**: All tools and VectorEffects run inside a single dedicated Web Worker.
- **Host ↔ Worker**: Communication via structured messages (postMessage), using a defined protocol for events, commands, and data snapshots.
- **Responsibility split**:
  - Host owns DOM, rendering, input capture, and authoritative document state.
  - Worker executes tool/effect logic, produces standardized events/patches for the host to apply/undo.
