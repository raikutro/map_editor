/**
 * VectorScene holds vector shapes and effect bindings.
 */
class VectorScene {
	constructor() {
		/** @type {VectorShape[]} */
		this.shapes = [];
		/** @type {VectorEffectBinding[]} */
		this.bindings = [];
	}

	/**
	 * Add a shape to the scene.
	 * @param {VectorShape} shape
	 */
	addShape(shape) {}

	/**
	 * Remove a shape by id.
	 * @param {string} id
	 */
	removeShape(id) {}

	/**
	 * Update a shape by id.
	 * @param {string} id
	 * @param {ShapeDelta} delta
	 */
	updateShape(id, delta) {}

	/**
	 * List effect bindings for a shape.
	 * @param {string} shapeId
	 * @returns {VectorEffectBinding[]}
	 */
	listBindings(shapeId) {
		return [];
	}
}

/**
 * MarkupScene holds non-exported SVG overlays and tool UI.
 */
class MarkupScene {
	constructor() {
		/** @type {MarkupElement[]} */
		this.elements = [];
	}

	/**
	 * Add a markup element.
	 * @param {MarkupElement} element
	 */
	add(element) {}

	/**
	 * Remove a markup element by id.
	 * @param {string} id
	 */
	remove(id) {}

	/**
	 * Clear elements by scope key.
	 * @param {string} scope
	 */
	clear(scope) {}
}

export { VectorScene, MarkupScene };
