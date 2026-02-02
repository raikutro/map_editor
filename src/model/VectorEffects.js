/**
 * VectorEffectBinding attaches an effect to a shape with params and state.
 */
class VectorEffectBinding {
	constructor() {
		/** @type {string} */
		this.id = '';
		/** @type {string} */
		this.shapeId = '';
		/** @type {string} */
		this.effectNamespace = '';
		/** @type {object} */
		this.params = {};
		/** @type {object} */
		this.state = {};
		/** @type {object} */
		this.defaultState = {};
	}
}

/**
 * VectorEffect interface for built-in effect authors.
 */
class VectorEffect {
	constructor() {
		/** @type {EffectMetadata} */
		this.metadata = new EffectMetadata();
		/** @type {object} */
		this.defaultState = {};
	}

	/**
	 * Called when the effect is loaded.
	 * @param {EffectContext} ctx
	 */
	onInit(ctx) {}

	/**
	 * Called when attached to a shape.
	 * @param {EffectContext} ctx
	 * @param {string} shapeId
	 */
	onAttach(ctx, shapeId) {}

	/**
	 * Called when detached from a shape.
	 * @param {EffectContext} ctx
	 * @param {string} shapeId
	 */
	onDetach(ctx, shapeId) {}

	/**
	 * Called when a shape changes.
	 * @param {EffectContext} ctx
	 * @param {string} shapeId
	 * @param {ShapeDelta} delta
	 */
	onShapeChanged(ctx, shapeId, delta) {}

	/**
	 * Called when effect params change.
	 * @param {EffectContext} ctx
	 * @param {string} shapeId
	 * @param {object} params
	 */
	onParamsChanged(ctx, shapeId, params) {}

	/**
	 * Called on a fixed tick if enabled.
	 * @param {EffectContext} ctx
	 * @param {number} dt
	 */
	onTick(ctx, dt) {}

	/**
	 * Called before export.
	 * @param {EffectContext} ctx
	 */
	onBeforeExport(ctx) {}

	/**
	 * Called after export.
	 * @param {EffectContext} ctx
	 */
	onAfterExport(ctx) {}
}

/**
 * EffectMetadata describes a VectorEffect package.
 */
class EffectMetadata {
	constructor() {
		/** @type {string} */
		this.name = '';
		/** @type {string} */
		this.namespace = '';
		/** @type {string} */
		this.version = '';
		/** @type {string} */
		this.author = '';
		/** @type {string} */
		this.homepage = '';
		/** @type {string} */
		this.contact = '';
		/** @type {string} */
		this.description = '';
		/** @type {EditorCompat} */
		this.compat = null;
	}
}

export { VectorEffectBinding, VectorEffect, EffectMetadata };
