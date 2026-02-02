/**
 * Selection stores current tile/shape selection state.
 */
class Selection {
	constructor() {
		/** @type {string} */
		this.type = 'none';
		/** @type {Rect} */
		this.bounds = null;
		/** @type {string[]} */
		this.shapeIds = [];
		/** @type {{shapeId:string, kind:string, index?:number}[]} */
		this.handles = [];
		/** @type {TilePatch} */
		this.tilePatch = null;
	}

	/**
	 * Clear selection.
	 */
	clear() {
		this.type = 'none';
		this.bounds = null;
		this.shapeIds = [];
		this.handles = [];
		this.tilePatch = null;
	}

	/**
	 * Set tile selection from a patch.
	 * @param {TilePatch} patch
	 */
	setTiles(patch) {
		this.type = 'tiles';
		this.tilePatch = patch;
		this.shapeIds = [];
		this.handles = [];
		this.bounds = null;
	}

	/**
	 * Set selected shapes by id.
	 * @param {string[]} ids
	 */
	setShapes(ids, bounds = null) {
		this.type = 'vector';
		this.shapeIds = Array.isArray(ids) ? ids : [];
		this.bounds = bounds;
		this.handles = [];
		this.tilePatch = null;
	}

	/**
	 * Set selected handles.
	 * @param {{shapeId:string, kind:string, index?:number}[]} handles
	 */
	setHandles(handles) {
		this.type = 'vector';
		this.handles = Array.isArray(handles) ? handles : [];
	}
}

export { Selection };
