/**
 * Base class for all vector shapes.
 */
class VectorShape {
	constructor() {
		/** @type {string} */
		this.id = '';
		/** @type {string} */
		this.type = '';
		/** @type {Transform2D} */
		this.transform = null;
		/** @type {Style} */
		this.style = null;
		/** @type {BBox} */
		this.bbox = null;
	}

	/**
	 * Return immutable geometry for rendering/effects.
	 * @returns {Geometry}
	 */
	getGeometry() {
		return null;
	}
}

/**
 * Line shape.
 */
class LineShape extends VectorShape {
	constructor() {
		super();
		/** @type {Point} */
		this.a = null;
		/** @type {Point} */
		this.b = null;
	}
}

/**
 * Rectangle shape.
 */
class RectShape extends VectorShape {
	constructor() {
		super();
		/** @type {Point} */
		this.origin = null;
		/** @type {Size} */
		this.size = null;
		/** @type {number} */
		this.radius = 0;
	}
}

/**
 * Circle shape.
 */
class CircleShape extends VectorShape {
	constructor() {
		super();
		/** @type {Point} */
		this.center = null;
		/** @type {number} */
		this.radius = 0;
	}
}

/**
 * Point shape.
 */
class PointShape extends VectorShape {
	constructor() {
		super();
		/** @type {Point} */
		this.p = null;
	}
}

export { VectorShape, LineShape, RectShape, CircleShape, PointShape };
