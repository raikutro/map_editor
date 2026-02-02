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
		if (x < 0 || y < 0 || x >= this.width || y >= this.height) return 0;
		return this.data[y * this.width + x];
	}

	/**
	 * Set tile at coordinates.
	 * @param {number} x
	 * @param {number} y
	 * @param {number} tile
	 */
	set(x, y, tile) {
		if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
		this.data[y * this.width + x] = tile;
	}

	/**
	 * Fill a rect area with a tile.
	 * @param {Rect} rect
	 * @param {number} tile
	 */
	fill(rect, tile) {
		for (let y = 0; y < rect.height; y++) {
			for (let x = 0; x < rect.width; x++) {
				this.set(rect.x + x, rect.y + y, tile);
			}
		}
	}

	/**
	 * Clone a region into a TilePatch.
	 * @param {Rect} rect
	 * @returns {TilePatch}
	 */
	cloneRegion(rect) {
		const patch = new TilePatch();
		patch.rect = rect;
		const { width, height } = rect;
		const data = new Uint16Array(width * height);
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				data[y * width + x] = this.get(rect.x + x, rect.y + y);
			}
		}
		patch.data = data;
		return patch;
	}

	/**
	 * Apply a TilePatch onto this grid.
	 * @param {TilePatch} patch
	 */
	applyPatch(patch) {
		const { rect, data } = patch;
		const { width, height } = rect;
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				this.set(rect.x + x, rect.y + y, data[y * width + x]);
			}
		}
	}

	/**
	 * Serialize the grid for TPMV storage.
	 * @returns {{width:number,height:number,type:string,data:Uint16Array}}
	 */
	toSerializable() {
		return {
			width: this.width,
			height: this.height,
			type: this.type,
			data: this.data
		};
	}

	/**
	 * Hydrate a TileGrid from serialized data.
	 * @param {{width:number,height:number,type:string,data:Uint16Array}} data
	 * @returns {TileGrid}
	 */
	static fromSerializable(data) {
		const grid = new TileGrid(data.width, data.height, data.type);
		grid.data = data.data instanceof Uint16Array ? data.data : new Uint16Array(data.data);
		return grid;
	}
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
