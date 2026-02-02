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
	addShape(shape) {
		if (!shape) return;
		const existing = this.shapes.find(entry => entry.id === shape.id);
		if (existing) {
			Object.assign(existing, shape);
			return;
		}
		this.shapes.push(shape);
	}

	/**
	 * Remove a shape by id.
	 * @param {string} id
	 */
	removeShape(id) {
		const index = this.shapes.findIndex(shape => shape.id === id);
		if (index < 0) return;
		this.shapes.splice(index, 1);
	}

	/**
	 * Update a shape by id.
	 * @param {string} id
	 * @param {ShapeDelta} delta
	 */
	updateShape(id, delta) {
		const shape = this.shapes.find(s => s.id === id);
		if (!shape || !delta) return;
		const next = delta.after || delta;
		Object.assign(shape, next);
	}

	/**
	 * List effect bindings for a shape.
	 * @param {string} shapeId
	 * @returns {VectorEffectBinding[]}
	 */
	listBindings(shapeId) {
		return this.bindings.filter(b => b.shapeId === shapeId);
	}

	/**
	 * Serialize vector scene to plain data.
	 * @returns {{shapes:VectorShape[], bindings:VectorEffectBinding[]}}
	 */
	toSerializable() {
		return {
			shapes: this.shapes,
			bindings: this.bindings
		};
	}

	/**
	 * Hydrate vector scene from serialized data.
	 * @param {{shapes:any[], bindings:any[]}} data
	 */
	fromSerializable(data) {
		this.shapes = Array.isArray(data?.shapes) ? data.shapes : [];
		this.bindings = Array.isArray(data?.bindings) ? data.bindings : [];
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
