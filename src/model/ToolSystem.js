/**
 * ToolManager coordinates active tool and input dispatch.
 */
class ToolManager {
	constructor() {
		/** @type {ToolRegistry} */
		this.registry = new ToolRegistry();
		/** @type {Tool|null} */
		this.active = null;
	}

	/**
	 * Set active tool by id.
	 * @param {string} toolId
	 */
	setActive(toolId) {}

	/**
	 * Handle pointer input event.
	 * @param {PointerEvent} e
	 */
	handlePointer(e) {}

	/**
	 * Handle keyboard input event.
	 * @param {KeyboardEvent} e
	 */
	handleKey(e) {}

	/**
	 * Set markup scope for tool UI overlays.
	 * @param {string} scope
	 */
	setMarkupScope(scope) {}
}

/**
 * ToolRegistry stores all tools (built-in and plugins).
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
	register(tool) {}

	/**
	 * Unregister a tool by id.
	 * @param {string} id
	 */
	unregister(id) {}

	/**
	 * Get tool by id.
	 * @param {string} id
	 * @returns {Tool|null}
	 */
	get(id) {
		return null;
	}

	/**
	 * List all tools.
	 * @returns {Tool[]}
	 */
	list() {
		return [];
	}
}

/**
 * Tool interface for plugin authors.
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
	constructor() {}

	/**
	 * Apply a tile patch to a layer.
	 * @param {string} layer
	 * @param {TilePatch} patch
	 */
	applyTilePatch(layer, patch) {}

	/**
	 * Create a new vector shape.
	 * @param {VectorShape} shape
	 */
	createVectorShape(shape) {}

	/**
	 * Update a vector shape.
	 * @param {string} id
	 * @param {ShapeDelta} delta
	 */
	updateVectorShape(id, delta) {}

	/**
	 * Remove a vector shape.
	 * @param {string} id
	 */
	removeVectorShape(id) {}

	/**
	 * Attach an effect to a shape.
	 * @param {string} shapeId
	 * @param {string} effectNamespace
	 * @param {object} params
	 */
	addVectorEffect(shapeId, effectNamespace, params) {}

	/**
	 * Remove an effect binding by id.
	 * @param {string} bindingId
	 */
	removeVectorEffect(bindingId) {}

	/**
	 * Queue a history event.
	 * @param {Event} event
	 */
	queueEvent(event) {}
}

export { ToolManager, ToolRegistry, Tool, ToolMetadata, ToolContext, ToolAPI };
