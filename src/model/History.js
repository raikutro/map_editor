/**
 * History manages undo/redo stacks and event batching.
 */
class History {
	constructor() {
		/** @type {EventQueue} */
		this.queue = new EventQueue();
		/** @type {HistoryBatch[]} */
		this.undo = [];
		/** @type {HistoryBatch[]} */
		this.redo = [];
	}

	/**
	 * Begin a batch of events.
	 * @param {string} label
	 */
	beginBatch(label) {}

	/**
	 * Commit the current batch.
	 */
	commitBatch() {}

	/**
	 * Undo the last batch.
	 */
	undo() {}

	/**
	 * Redo the last undone batch.
	 */
	redo() {}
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
	push(event) {}

	/**
	 * Replay a batch of events.
	 * @param {HistoryBatch} batch
	 */
	replay(batch) {}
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
	apply(doc) {}

	/**
	 * Revert the event from a document.
	 * @param {MapDocument} doc
	 */
	revert(doc) {}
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
}

export {
	History,
	EventQueue,
	HistoryBatch,
	Event,
	TilePatchEvent,
	VectorShapeEvent,
	VectorEffectEvent,
	MarkupEvent
};
