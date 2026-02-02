import { MapDocument, DocumentEvents } from '@/model/MapDocument.js';
import { WorkerBridge } from '@/model/WorkerBridge.js';
import { ToolManager } from '@/model/ToolSystem.js';
import { History } from '@/model/History.js';
import BrushTool from '@/model/plugins/tools/BrushTool.js';

/**
 * Editor is the top-level coordinator for the map editor runtime.
 */
class Editor {
	/**
	 * Create a new editor instance.
	 */
	constructor() {
		/** @type {MapDocument} */
		this.document = new MapDocument();
		/** @type {History} */
		this.history = new History();
		this.document.history = this.history;
		/** @type {DocumentEvents} */
		this.events = new DocumentEvents();
		/** @type {number} */
		this.version = 0;
		/** @type {{version:number, doc: MapDocument}} */
		this.snapshot = { version: this.version, doc: this.document };
		/** @type {ToolManager} */
		this.toolManager = new ToolManager(this);
		this.toolManager.registry.register(new BrushTool());
		this.toolManager.initTool(this.toolManager.registry.get('builtin.brush'));
		this.toolManager.setActive('builtin.brush');
		/** @type {WorkerBridge} */
		this.worker = new WorkerBridge();
		this.worker.start(new URL('../worker/ToolWorker.js', import.meta.url));
	}

	/**
	 * Subscribe to editor changes for React state sync.
	 * @param {Function} listener
	 * @returns {() => void}
	 */
	subscribe(listener) {
		this.events.on('change', listener);
		return () => this.events.off('change', listener);
	}

	/**
	 * Get the current snapshot for useSyncExternalStore.
	 * @returns {{version:number, doc: MapDocument}}
	 */
	getSnapshot() {
		return this.snapshot;
	}

	/**
	 * Notify React that the document has changed.
	 */
	notifyChange() {
		this.version += 1;
		this.snapshot = { version: this.version, doc: this.document };
		this.events.emit('change');
	}

	/**
	 * Cleanup editor resources.
	 */
	destroy() {
		this.worker.stop();
	}
}

export { Editor };
