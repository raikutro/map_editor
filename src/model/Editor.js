import { TagProMap, Layer } from '@/model/TagproMap.js';

/**
 * Editor is the top-level coordinator for the map editor runtime.
 */
class Editor {
	/**
	 * Create a new editor instance.
	 */
	constructor() {
		/** @type {TagProMap} */
		this.map = new TagProMap();
	}
}

export { Editor };
