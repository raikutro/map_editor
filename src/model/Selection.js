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
		/** @type {TilePatch} */
		this.tilePatch = null;
	}

	/**
	 * Clear selection.
	 */
	clear() {}

	/**
	 * Set tile selection from a patch.
	 * @param {TilePatch} patch
	 */
	setTiles(patch) {}

	/**
	 * Set selected shapes by id.
	 * @param {string[]} ids
	 */
	setShapes(ids) {}
}

export { Selection };
