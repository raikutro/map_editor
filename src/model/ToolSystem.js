/**
 * ToolManager coordinates active tool and input dispatch.
 */
class ToolManager {
	/**
	 * @param {Editor} editor
	 */
	constructor(editor) {
		/** @type {ToolRegistry} */
		this.registry = new ToolRegistry();
		/** @type {Tool|null} */
		this.active = null;
		/** @type {Editor} */
		this.editor = editor;
		/** @type {ToolContext} */
		this.context = new ToolContext();
		this.context.doc = editor.document;
		this.context.history = editor.document.history;
		this.context.selection = editor.document.selection;
		this.context.symmetry = editor.document.symmetry;
		this.context.markup = editor.document.markupScene;
		this.context.suggestions = editor.document.suggestions;
		this.context.api = new ToolAPI(editor);
	}

	/**
	 * Set active tool by id.
	 * @param {string} toolId
	 */
	setActive(toolId) {
		const next = this.registry.get(toolId);
		if (!next) return;
		if (next.metadata?.selectable === false) return;
		if (this.active && this.active.onDeactivate) {
			this.active.onDeactivate(this.context);
		}
		this.active = next;
		if (this.active.onActivate) {
			this.active.onActivate(this.context);
		}
	}

	/**
	 * Run a non-selectable tool action without making it active.
	 * @param {string} toolId
	 */
	runAction(toolId) {
		const tool = this.registry.get(toolId);
		if (!tool) return;
		if (tool.metadata?.selectable !== false) return;
		tool.onActivate?.(this.context);
	}

	/**
	 * Handle pointer input event.
	 * @param {PointerEvent} e
	 */
	handlePointer(e) {
		if (!this.active) return;
		if (e.kind === 'pointerdown') this.active.onPointerDown?.(this.context, e);
		if (e.kind === 'pointermove') this.active.onPointerMove?.(this.context, e);
		if (e.kind === 'pointerup') this.active.onPointerUp?.(this.context, e);
	}

	/**
	 * Handle keyboard input event.
	 * @param {KeyboardEvent} e
	 */
	handleKey(e) {
		if (!this.active) return;
		if (e.kind === 'keydown') this.active.onKeyDown?.(this.context, e);
		if (e.kind === 'keyup') this.active.onKeyUp?.(this.context, e);
	}

	/**
	 * Set markup scope for tool UI overlays.
	 * @param {string} scope
	 */
	setMarkupScope(scope) {
		this.context.markup?.clear(scope);
	}

	/**
	 * Initialize a tool when registered.
	 * @param {Tool} tool
	 */
	initTool(tool) {
		tool.onInit?.(this.context);
	}
}

/**
 * ToolRegistry stores all built-in tools.
 */
class ToolRegistry {
	constructor() {
		/** @type {Map<string, Tool>} */
		this.tools = new Map();
	}

	/**
	 * Register a tool.
	 * @param {Tool} tool
	 */
	register(tool) {
		if (!tool?.metadata?.id) return;
		this.tools.set(tool.metadata.id, tool);
	}

	/**
	 * Unregister a tool by id.
	 * @param {string} id
	 */
	unregister(id) {
		this.tools.delete(id);
	}

	/**
	 * Get tool by id.
	 * @param {string} id
	 * @returns {Tool|null}
	 */
	get(id) {
		return this.tools.get(id) || null;
	}

	/**
	 * List all tools.
	 * @returns {Tool[]}
	 */
	list() {
		return [...this.tools.values()];
	}
}

/**
 * Tool interface for built-in tool authors.
 */
class Tool {
	constructor() {
		/** @type {ToolMetadata} */
		this.metadata = new ToolMetadata();
	}

	/**
	 * Called when the tool is loaded.
	 * @param {ToolContext} ctx
	 */
	onInit(ctx) {}

	/**
	 * Called when the tool becomes active.
	 * @param {ToolContext} ctx
	 */
	onActivate(ctx) {}

	/**
	 * Called when the tool is deactivated.
	 * @param {ToolContext} ctx
	 */
	onDeactivate(ctx) {}

	/**
	 * Pointer down handler.
	 * @param {ToolContext} ctx
	 * @param {PointerEvent} e
	 */
	onPointerDown(ctx, e) {}

	/**
	 * Pointer move handler.
	 * @param {ToolContext} ctx
	 * @param {PointerEvent} e
	 */
	onPointerMove(ctx, e) {}

	/**
	 * Pointer up handler.
	 * @param {ToolContext} ctx
	 * @param {PointerEvent} e
	 */
	onPointerUp(ctx, e) {}

	/**
	 * Key down handler.
	 * @param {ToolContext} ctx
	 * @param {KeyboardEvent} e
	 */
	onKeyDown(ctx, e) {}

	/**
	 * Key up handler.
	 * @param {ToolContext} ctx
	 * @param {KeyboardEvent} e
	 */
	onKeyUp(ctx, e) {}

	/**
	 * Called when selection changes.
	 * @param {ToolContext} ctx
	 */
	onSelectionChanged(ctx) {}

	/**
	 * Called every tick if enabled.
	 * @param {ToolContext} ctx
	 * @param {number} dt
	 */
	onTick(ctx, dt) {}

	/**
	 * Called when tool is removed/unloaded.
	 * @param {ToolContext} ctx
	 */
	onRemove(ctx) {}
}

/**
 * ToolMetadata describes a tool package.
 */
class ToolMetadata {
	constructor() {
		/** @type {string} */
		this.id = '';
		/** @type {string} */
		this.name = '';
		/** @type {string} */
		this.namespace = '';
		/** @type {string} */
		this.version = '';
		/** @type {string} */
		this.author = '';
		/** @type {string} */
		this.description = '';
		/** @type {string[]} */
		this.inputs = [];
		/** @type {boolean} */
		this.selectable = true;
		/** @type {EditorCompat} */
		this.compat = null;
	}
}

/**
 * ToolContext provides controlled access to editor services.
 */
class ToolContext {
	constructor() {
		/** @type {MapDocument} */
		this.doc = null;
		/** @type {History} */
		this.history = null;
		/** @type {Selection} */
		this.selection = null;
		/** @type {SymmetrySettings} */
		this.symmetry = null;
		/** @type {MarkupScene} */
		this.markup = null;
		/** @type {SuggestionsBoard} */
		this.suggestions = null;
		/** @type {UIBridge} */
		this.ui = null;
		/** @type {CollabBridge} */
		this.collab = null;
		/** @type {ToolAPI} */
		this.api = new ToolAPI();
	}
}

/**
 * ToolAPI is the restricted interface for tool actions.
 */
class ToolAPI {
	/**
	 * @param {Editor} editor
	 */
	constructor(editor) {
		this.editor = editor;
	}

	/**
	 * Apply a tile patch to a layer.
	 * @param {string} layer
	 * @param {TilePatch} patch
	 */
	applyTilePatch(layer, patch) {
		if (!this.editor?.document?.history) return;
		const doc = this.editor.document;
		const grid = layer === 'floor' ? doc.floorGrid : layer === 'auto' ? doc.autoGrid : doc.manualGrid;
		const before = grid.cloneRegion(patch.rect);
		const event = new TilePatchEvent();
		event.layer = layer;
		event.before = before;
		event.after = patch;
		doc.history.push(event, doc);
		if (layer === 'manual') {
			const { rect } = patch;
			for (let y = 0; y < rect.height; y++) {
				for (let x = 0; x < rect.width; x++) {
					const idx = y * rect.width + x;
					const nextTile = patch.data[idx];
					const prevTile = before.data[idx];
					if (nextTile !== prevTile) {
						doc.updateLogicForTile(rect.x + x, rect.y + y, nextTile, prevTile);
					}
				}
			}
		}
		this.editor.notifyChange();
	}

	/**
	 * Create a new vector shape.
	 * @param {VectorShape} shape
	 */
	createVectorShape(shape) {
		const doc = this.editor.document;
		doc.vectorScene.shapes.push(shape);
		const event = new VectorShapeEvent();
		event.shapeId = shape.id;
		event.before = null;
		event.after = { ...shape };
		doc.history.push(event, doc);
		this.editor.notifyChange();
	}

	/**
	 * Update a vector shape.
	 * @param {string} id
	 * @param {ShapeDelta} delta
	 */
	updateVectorShape(id, delta) {
		const doc = this.editor.document;
		const shape = doc.vectorScene.shapes.find(s => s.id === id);
		if (!shape) return;
		const before = { ...shape };
		Object.assign(shape, delta);
		const event = new VectorShapeEvent();
		event.shapeId = id;
		event.before = before;
		event.after = delta;
		doc.history.push(event, doc);
		this.editor.notifyChange();
	}

	/**
	 * Remove a vector shape.
	 * @param {string} id
	 */
	removeVectorShape(id) {
		const doc = this.editor.document;
		const index = doc.vectorScene.shapes.findIndex(s => s.id === id);
		if (index < 0) return;
		const shape = doc.vectorScene.shapes[index];
		doc.vectorScene.shapes.splice(index, 1);
		const event = new VectorShapeEvent();
		event.shapeId = id;
		event.before = { ...shape };
		event.after = null;
		doc.history.push(event, doc);
		this.editor.notifyChange();
	}

	/**
	 * Attach an effect to a shape.
	 * @param {string} shapeId
	 * @param {string} effectNamespace
	 * @param {object} params
	 */
	addVectorEffect(shapeId, effectNamespace, params) {
		const doc = this.editor.document;
		const binding = new VectorEffectBinding();
		binding.id = `${shapeId}:${effectNamespace}:${crypto.randomUUID()}`;
		binding.shapeId = shapeId;
		binding.effectNamespace = effectNamespace;
		binding.params = params || {};
		doc.vectorScene.bindings.push(binding);
		const event = new VectorEffectEvent();
		event.bindingId = binding.id;
		event.before = null;
		event.after = { ...binding };
		doc.history.push(event, doc);
		this.editor.notifyChange();
	}

	/**
	 * Remove an effect binding by id.
	 * @param {string} bindingId
	 */
	removeVectorEffect(bindingId) {
		const doc = this.editor.document;
		const index = doc.vectorScene.bindings.findIndex(b => b.id === bindingId);
		if (index < 0) return;
		const binding = doc.vectorScene.bindings[index];
		doc.vectorScene.bindings.splice(index, 1);
		const event = new VectorEffectEvent();
		event.bindingId = bindingId;
		event.before = { ...binding };
		event.after = null;
		doc.history.push(event, doc);
		this.editor.notifyChange();
	}

	/**
	 * Queue a history event.
	 * @param {Event} event
	 */
	queueEvent(event) {
		const doc = this.editor.document;
		doc.history.push(event, doc);
		this.editor.notifyChange();
	}
}

export { ToolManager, ToolRegistry, Tool, ToolMetadata, ToolContext, ToolAPI };
import { TilePatchEvent, VectorEffectEvent, VectorShapeEvent } from '@/model/History.js';
import { VectorEffectBinding } from '@/model/VectorEffects.js';
