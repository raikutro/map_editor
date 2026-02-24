/**
 * History manages undo/redo stacks and event batching.
 */
class History {
	constructor() {
		/** @type {EventQueue} */
		this.queue = new EventQueue();
		/** @type {HistoryBatch[]} */
		this.undoStack = [];
		/** @type {HistoryBatch[]} */
		this.redoStack = [];
		/** @type {HistoryBatch|null} */
		this.currentBatch = null;
	}

	/**
	 * Begin a batch of events.
	 * @param {string} label
	 */
	beginBatch(label) {
		if (this.currentBatch) return;
		const batch = new HistoryBatch();
		batch.label = label || 'Change';
		this.currentBatch = batch;
	}

	/**
	 * Commit the current batch.
	 */
	commitBatch() {
		if (!this.currentBatch) return;
		if (this.currentBatch.events.length > 0) {
			this.undoStack.push(this.currentBatch);
			this.redoStack = [];
		}
		this.currentBatch = null;
	}

	/**
	 * Undo the last batch.
	 */
	undo() {
		const batch = this.undoStack.pop();
		if (!batch) return;
		if (!batch.doc) return;
		for (let i = batch.events.length - 1; i >= 0; i--) {
			batch.events[i].revert(batch.doc);
		}
		this.redoStack.push(batch);
	}

	/**
	 * Redo the last undone batch.
	 */
	redo() {
		const batch = this.redoStack.pop();
		if (!batch) return;
		if (!batch.doc) return;
		for (const event of batch.events) {
			event.apply(batch.doc);
		}
		this.undoStack.push(batch);
	}

	/**
	 * Push and apply an event, recording into the active batch.
	 * @param {Event} event
	 * @param {MapDocument} doc
	 */
	push(event, doc) {
		if (!this.currentBatch) {
			this.beginBatch('Change');
		}
		this.currentBatch.doc = doc;
		event.apply(doc);
		this.currentBatch.events.push(event);
	}
}

/**
 * EventQueue stores events to be applied to the document.
 */
class EventQueue {
	constructor() {
		/** @type {Event[]} */
		this.events = [];
	}

	/**
	 * Push a new event.
	 * @param {Event} event
	 */
	push(event) {
		this.events.push(event);
	}

	/**
	 * Replay a batch of events.
	 * @param {HistoryBatch} batch
	 */
	replay(batch) {
		for (const event of batch.events) {
			this.events.push(event);
		}
	}
}

/**
 * HistoryBatch is a labeled group of events.
 */
class HistoryBatch {
	constructor() {
		/** @type {string} */
		this.label = '';
		/** @type {Event[]} */
		this.events = [];
		/** @type {MapDocument|null} */
		this.doc = null;
	}
}

/**
 * Base Event interface for undoable actions.
 */
class Event {
	constructor() {
		/** @type {string} */
		this.type = '';
	}

	/**
	 * Apply the event to a document.
	 * @param {MapDocument} doc
	 */
	apply(doc) { }

	/**
	 * Revert the event from a document.
	 * @param {MapDocument} doc
	 */
	revert(doc) { }
}

/**
 * TilePatchEvent is a tile layer change.
 */
class TilePatchEvent extends Event {
	constructor() {
		super();
		/** @type {string} */
		this.layer = '';
		/** @type {TilePatch} */
		this.before = null;
		/** @type {TilePatch} */
		this.after = null;
	}

	/**
	 * @param {MapDocument} doc
	 */
	apply(doc) {
		const grid = resolveLayer(doc, this.layer);
		if (!grid || !this.after) return;
		grid.applyPatch(this.after);
	}

	/**
	 * @param {MapDocument} doc
	 */
	revert(doc) {
		const grid = resolveLayer(doc, this.layer);
		if (!grid || !this.before) return;
		grid.applyPatch(this.before);
	}
}

/**
 * VectorShapeEvent is a vector geometry change.
 */
class VectorShapeEvent extends Event {
	constructor() {
		super();
		/** @type {string} */
		this.shapeId = '';
		/** @type {ShapeDelta} */
		this.before = null;
		/** @type {ShapeDelta} */
		this.after = null;
	}

	/**
	 * @param {MapDocument} doc
	 */
	apply(doc) {
		if (!doc?.vectorScene) return;
		if (this.after === null) {
			doc.vectorScene.removeShape(this.shapeId);
			return;
		}
		if (this.before === null) {
			doc.vectorScene.addShape({ ...this.after });
			return;
		}
		doc.vectorScene.updateShape(this.shapeId, this.after);
	}

	/**
	 * @param {MapDocument} doc
	 */
	revert(doc) {
		if (!doc?.vectorScene) return;
		if (this.before === null) {
			doc.vectorScene.removeShape(this.shapeId);
			return;
		}
		if (this.after === null) {
			doc.vectorScene.addShape({ ...this.before });
			return;
		}
		doc.vectorScene.updateShape(this.shapeId, this.before);
	}
}

/**
 * VectorEffectEvent is a vector effect binding change.
 */
class VectorEffectEvent extends Event {
	constructor() {
		super();
		/** @type {string} */
		this.bindingId = '';
		/** @type {EffectDelta} */
		this.before = null;
		/** @type {EffectDelta} */
		this.after = null;
	}

	/**
	 * @param {MapDocument} doc
	 */
	apply(doc) {
		if (!doc?.vectorScene) return;
		updateBinding(doc.vectorScene, this.bindingId, this.after);
	}

	/**
	 * @param {MapDocument} doc
	 */
	revert(doc) {
		if (!doc?.vectorScene) return;
		updateBinding(doc.vectorScene, this.bindingId, this.before);
	}
}

/**
 * MarkupEvent is a markup layer change.
 */
class MarkupEvent extends Event {
	constructor() {
		super();
		/** @type {MarkupDelta} */
		this.before = null;
		/** @type {MarkupDelta} */
		this.after = null;
	}

	/**
	 * @param {MapDocument} doc
	 */
	apply(doc) {
		if (!doc?.markupScene) return;
		applyMarkupDelta(doc.markupScene, this.after);
	}

	/**
	 * @param {MapDocument} doc
	 */
	revert(doc) {
		if (!doc?.markupScene) return;
		applyMarkupDelta(doc.markupScene, this.before);
	}
}

/**
 * Resolve a layer name to a TileGrid.
 * @param {MapDocument} doc
 * @param {string} layer
 * @returns {TileGrid|null}
 */
function resolveLayer(doc, layer) {
	if (!doc) return null;
	if (layer === 'floor') return doc.floorGrid;
	if (layer === 'auto') return doc.autoGrid;
	if (layer === 'manual') return doc.manualGrid;
	return null;
}

/**
 * Apply a delta to a binding by id.
 * @param {VectorScene} vectorScene
 * @param {string} bindingId
 * @param {EffectDelta} delta
 */
function updateBinding(vectorScene, bindingId, delta) {
	if (!delta) return;
	if (delta.after === null) {
		const index = vectorScene.bindings.findIndex(b => b.id === bindingId);
		if (index >= 0) vectorScene.bindings.splice(index, 1);
		return;
	}
	if (delta.before === null) {
		const existing = vectorScene.bindings.find(b => b.id === bindingId);
		if (!existing && delta.after) {
			vectorScene.bindings.push({ ...delta.after });
			return;
		}
	}
	const binding = vectorScene.bindings.find(b => b.id === bindingId);
	if (!binding) return;
	const next = delta.after || delta;
	Object.assign(binding, next);
}

/**
 * Apply a markup delta to the scene.
 * @param {MarkupScene} markupScene
 * @param {MarkupDelta} delta
 */
function applyMarkupDelta(markupScene, delta) {
	if (!delta) return;
	if (delta.after && Array.isArray(delta.after.elements)) {
		markupScene.elements = delta.after.elements;
	}
}

export {
	History,
	EventQueue,
	HistoryBatch,
	Event,
	TilePatchEvent,
	VectorShapeEvent,
	VectorEffectEvent,
	MarkupEvent,
	LogicUpdateEvent
};

/**
 * LogicUpdateEvent is a change to logic data (switches, portals, etc).
 */
class LogicUpdateEvent extends Event {
	constructor() {
		super();
		/** @type {string} */
		this.type = 'logic';
		/** @type {string} */
		this.kind = ''; // 'portal' or 'switch'
		/** @type {string} */
		this.key = ''; // coordinate key "x,y"
		/** @type {object} */
		this.before = null;
		/** @type {object} */
		this.after = null;
	}

	/**
	 * @param {MapDocument} doc
	 */
	apply(doc) {
		this.update(doc, this.after);
	}

	/**
	 * @param {MapDocument} doc
	 */
	revert(doc) {
		this.update(doc, this.before);
	}

	update(doc, data) {
		if (!doc) return;
		// Ensure nested logic object exists
		if (!doc.logic) return;

		if (this.kind === 'portal') {
			if (!data) {
				delete doc.logic.portals[this.key];
			} else {
				// Ensure simple object, not class instance if possible, or simple assignment
				doc.logic.portals[this.key] = { ...data };
			}
		} else if (this.kind === 'switch') {
			if (!data) {
				delete doc.logic.switches[this.key];
			} else {
				doc.logic.switches[this.key] = JSON.parse(JSON.stringify(data));
			}
		}
	}
}
