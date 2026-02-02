/**
 * MapDocument is the authoritative in-memory representation of a map.
 * It owns layers, vector data, logic metadata, history, and collaboration state.
 */
class MapDocument {
	constructor() {
		/** @type {string} */
		this.id = '';
		/** @type {MapMeta} */
		this.meta = new MapMeta();
		/** @type {TileGrid} */
		this.floorGrid = null;
		/** @type {TileGrid} */
		this.autoGrid = null;
		/** @type {TileGrid} */
		this.manualGrid = null;
		/** @type {LogicDocument} */
		this.logic = null;
		/** @type {VectorScene} */
		this.vectorScene = null;
		/** @type {MarkupScene} */
		this.markupScene = null;
		/** @type {SymmetrySettings} */
		this.symmetry = new SymmetrySettings();
		/** @type {History} */
		this.history = null;
		/** @type {CollabState} */
		this.collab = null;
		/** @type {DocumentEvents} */
		this.events = null;
	}

	/**
	 * Validate current document state.
	 * @returns {ValidationReport}
	 */
	validate() {
		return null;
	}

	/**
	 * Export to a TPMV binary (MessagePack + gzip).
	 * @returns {Uint8Array}
	 */
	exportTPMV() {
		return new Uint8Array();
	}

	/**
	 * Export to a TagPro-compatible PNG tilemap.
	 * @returns {Blob}
	 */
	exportPNG() {
		return null;
	}
}

/**
 * Basic metadata for a map.
 */
class MapMeta {
	constructor() {
		/** @type {string} */
		this.name = '';
		/** @type {number} */
		this.width = 0;
		/** @type {number} */
		this.height = 0;
		/** @type {string} */
		this.author = '';
		/** @type {string} */
		this.description = '';
		/** @type {Date} */
		this.createdAt = new Date(0);
		/** @type {Date} */
		this.updatedAt = new Date(0);
	}
}

/**
 * SymmetrySettings defines the active symmetry mode.
 */
class SymmetrySettings {
	constructor() {
		/** @type {string} */
		this.mode = 'none';
	}

	/**
	 * Apply symmetry to a point.
	 * @param {Point} p
	 * @returns {Point[]}
	 */
	applyToPoint(p) {
		return [p];
	}

	/**
	 * Apply symmetry to a rect.
	 * @param {Rect} r
	 * @returns {Rect[]}
	 */
	applyToRect(r) {
		return [r];
	}
}

/**
 * DocumentEvents provides a lightweight event emitter for document changes.
 */
class DocumentEvents {
	constructor() {
		/** @type {Map<string, Set<Function>>} */
		this.listeners = new Map();
	}

	/**
	 * Subscribe to an event name.
	 * @param {string} name
	 * @param {Function} handler
	 */
	on(name, handler) {}

	/**
	 * Unsubscribe from an event name.
	 * @param {string} name
	 * @param {Function} handler
	 */
	off(name, handler) {}

	/**
	 * Emit an event to listeners.
	 * @param {string} name
	 * @param {any} payload
	 */
	emit(name, payload) {}
}

export { MapDocument, MapMeta, SymmetrySettings, DocumentEvents };
