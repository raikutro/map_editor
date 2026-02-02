import { Vector } from 'sat';
import ndarray from 'ndarray';
import { DEFAULTS } from '@/model/SETTINGS.js';

/**
 * TagProMap is a legacy-facing in-memory map representation.
 */
class TagProMap {
	/**
	 * Create a TagProMap with default dimensions and layers.
	 */
	constructor() {
		/** @type {Vector} */
		this.dimensions = new Vector(DEFAULTS.MAP_DIMENSIONS.x, DEFAULTS.MAP_DIMENSIONS.y);
		/** @type {HTMLDivElement} */
		this.node = document.createElement('div');
		/** @type {Layer[]} */
		this.layers = [
			new Layer('Elements', this.dimensions),
			new Layer('Walls', this.dimensions),
			new Layer('Flooring', this.dimensions)
		];

		this.layers.forEach(layer => this.node.appendChild(layer.node));

		console.log(this.node);
	}
}

/**
 * Layer stores tiles for a single visual layer.
 */
class Layer {
	/**
	 * @param {string} label
	 * @param {Vector} dimensions
	 */
	constructor(label, dimensions) {
		/** @type {import('ndarray').NdArray} */
		this.tiles = ndarray(new Uint8Array(dimensions.x * dimensions.y), [dimensions.x, dimensions.y]);
		/** @type {HTMLDivElement} */
		this.node = document.createElement('div');
		this.node.id = label;
	}

	/**
	 * Set tile at coordinates.
	 * @param {number} x
	 * @param {number} y
	 * @param {number} value
	 */
	setTile(x, y, value) {
		this.tiles.set(x, y, value);
	}

	/**
	 * Get tile at coordinates.
	 * @param {number} x
	 * @param {number} y
	 * @returns {number}
	 */
	getTile(x, y) {
		return this.tiles.get(x, y);
	}
}

export { TagProMap, Layer };
