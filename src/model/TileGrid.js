/**
 * TileGrid is a 2D tile buffer for a specific layer.
 */
class TileGrid {
	/**
	 * @param {number} width
	 * @param {number} height
	 * @param {string} type
	 */
	constructor(width, height, type) {
		/** @type {number} */
		this.width = width;
		/** @type {number} */
		this.height = height;
		/** @type {string} */
		this.type = type;
		/** @type {Uint16Array} */
		this.data = new Uint16Array(width * height);
	}

	/**
	 * Get tile at coordinates.
	 * @param {number} x
	 * @param {number} y
	 * @returns {number}
	 */
	get(x, y) {
		return 0;
	}

	/**
	 * Set tile at coordinates.
	 * @param {number} x
	 * @param {number} y
	 * @param {number} tile
	 */
	set(x, y, tile) {}

	/**
	 * Fill a rect area with a tile.
	 * @param {Rect} rect
	 * @param {number} tile
	 */
	fill(rect, tile) {}

	/**
	 * Clone a region into a TilePatch.
	 * @param {Rect} rect
	 * @returns {TilePatch}
	 */
	cloneRegion(rect) {
		return null;
	}

	/**
	 * Apply a TilePatch onto this grid.
	 * @param {TilePatch} patch
	 */
	applyPatch(patch) {}
}

/**
 * TilePatch represents a rectangular tile delta.
 */
class TilePatch {
	constructor() {
		/** @type {Rect} */
		this.rect = null;
		/** @type {Uint16Array} */
		this.data = new Uint16Array();
	}
}

export { TileGrid, TilePatch };
