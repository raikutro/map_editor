import { MapDocument, DocumentEvents } from '@/model/MapDocument.js';
import { ToolManager } from '@/model/ToolSystem.js';
import { History } from '@/model/History.js';
import BrushTool from '@/model/plugins/tools/BrushTool.js';
import Brush2xTool from '@/model/plugins/tools/Brush2xTool.js';
import Brush3xTool from '@/model/plugins/tools/Brush3xTool.js';
import EraseTool from '@/model/plugins/tools/EraseTool.js';
import Erase2xTool from '@/model/plugins/tools/Erase2xTool.js';
import Erase3xTool from '@/model/plugins/tools/Erase3xTool.js';
import LineTool from '@/model/plugins/tools/LineTool.js';
import RectTool from '@/model/plugins/tools/RectTool.js';
import FilledRectTool from '@/model/plugins/tools/FilledRectTool.js';
import ClearMapTool from '@/model/plugins/tools/ClearMapTool.js';
import FillTool from '@/model/plugins/tools/FillTool.js';
import VectorLineTool from '@/model/plugins/tools/VectorLineTool.js';
import VectorRectTool from '@/model/plugins/tools/VectorRectTool.js';
import VectorPointTool from '@/model/plugins/tools/VectorPointTool.js';
import VectorEditTool from '@/model/plugins/tools/VectorEditTool.js';
import VectorDeleteTool from '@/model/plugins/tools/VectorDeleteTool.js';
import VectorJoinTool from '@/model/plugins/tools/VectorJoinTool.js';
import VectorSelectAllHandlesTool from '@/model/plugins/tools/VectorSelectAllHandlesTool.js';
import UndoTool from '@/model/plugins/tools/UndoTool.js';
import RedoTool from '@/model/plugins/tools/RedoTool.js';
import ZoomToFitTool from '@/model/plugins/tools/ZoomToFitTool.js';
import LinkingTool from '@/model/plugins/tools/LinkingTool.js';

import SelectBoxTool from '@/model/plugins/tools/SelectBoxTool.js';
import SelectLassoTool from '@/model/plugins/tools/SelectLassoTool.js';
import CopyTool from '@/model/plugins/tools/CopyTool.js';
import CutTool from '@/model/plugins/tools/CutTool.js';
import PasteTool from '@/model/plugins/tools/PasteTool.js';
import DeselectTool from '@/model/plugins/tools/DeselectTool.js';
import EditTileTool from '@/model/plugins/tools/EditTileTool.js';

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
		this.toolManager.registry.register(new Brush2xTool());
		this.toolManager.registry.register(new Brush3xTool());
		this.toolManager.registry.register(new EraseTool());
		this.toolManager.registry.register(new Erase2xTool());
		this.toolManager.registry.register(new Erase3xTool());
		this.toolManager.registry.register(new LineTool());
		this.toolManager.registry.register(new RectTool());
		this.toolManager.registry.register(new FilledRectTool());
		this.toolManager.registry.register(new FillTool());
		this.toolManager.registry.register(new SelectBoxTool());
		this.toolManager.registry.register(new SelectLassoTool());
		this.toolManager.registry.register(new CopyTool());
		this.toolManager.registry.register(new CutTool());
		this.toolManager.registry.register(new PasteTool());
		this.toolManager.registry.register(new DeselectTool());
		this.toolManager.registry.register(new EditTileTool());
		this.toolManager.registry.register(new VectorLineTool());
		this.toolManager.registry.register(new VectorRectTool());
		this.toolManager.registry.register(new VectorPointTool());
		this.toolManager.registry.register(new VectorEditTool());
		this.toolManager.registry.register(new VectorDeleteTool());
		this.toolManager.registry.register(new VectorJoinTool());
		this.toolManager.registry.register(new VectorSelectAllHandlesTool());
		this.toolManager.registry.register(new UndoTool());
		this.toolManager.registry.register(new RedoTool());
		this.toolManager.registry.register(new ZoomToFitTool());
		this.toolManager.registry.register(new LinkingTool());
		this.toolManager.registry.register(new ClearMapTool());
		/** @type {Record<string, string>} */
		this.toolHotkeys = Editor.loadToolHotkeys();
		/** @type {Record<string, boolean>} */
		this.toolVisibility = Editor.loadToolVisibility();
		this.toolManager.initTool(this.toolManager.registry.get('builtin.brush'));
		this.toolManager.setActive('builtin.brush');
	}

	/**
	 * Replace the current document with a new one.
	 * @param {MapDocument} doc
	 */
	loadDocument(doc) {
		this.document = doc;
		this.history = new History();
		this.document.history = this.history;
		this.toolManager.context.doc = this.document;
		this.toolManager.context.history = this.history;
		this.toolManager.context.selection = this.document.selection;
		this.toolManager.context.symmetry = this.document.symmetry;
		this.toolManager.context.markup = this.document.markupScene;
		this.toolManager.context.suggestions = this.document.suggestions;
		this.notifyChange();
	}

	/**
	 * Load a document from serialized data.
	 * @param {object} data
	 */
	loadSerializable(data) {
		const doc = MapDocument.fromSerializable(data);
		this.loadDocument(doc);
	}

	static loadToolHotkeys() {
		const defaultHotkeys = {
			'builtin.brush': 'b',
			'builtin.erase': 'e',
			'builtin.line': 'l',
			'builtin.rect': 'u',
			'builtin.filled_rect': 'r',
			'builtin.fill': 'f',
			'builtin.select_box': 'm',
			'builtin.select_lasso': 'n',
			'builtin.copy': 'Control+c',
			'builtin.cut': 'Control+x',
			'builtin.paste': 'Control+v',
			'builtin.deselect': 'Control+d',
			'builtin.edit_tile': 'i',
			'builtin.vector.edit': 'v',
			'builtin.vector.delete': 'Backspace',
			'builtin.vector.join': 'j',
			'builtin.vector.selectall': 'Control+a',
			'builtin.history.undo': 'Control+z',
			'builtin.history.redo': 'Control+y',
			'builtin.view.zoomfit': '0',
			'builtin.linking': 'k'
		};

		if (typeof window === 'undefined' || !window.localStorage) return defaultHotkeys;
		const raw = window.localStorage.getItem('map_editor_tool_hotkeys');
		if (!raw) return defaultHotkeys;
		try {
			const parsed = JSON.parse(raw);
			return parsed && typeof parsed === 'object' ? { ...defaultHotkeys, ...parsed } : defaultHotkeys;
		} catch {
			return defaultHotkeys;
		}
	}

	saveToolHotkeys() {
		if (typeof window === 'undefined' || !window.localStorage) return;
		window.localStorage.setItem('map_editor_tool_hotkeys', JSON.stringify(this.toolHotkeys || {}));
	}

	static loadToolVisibility() {
		if (typeof window === 'undefined' || !window.localStorage) return {};
		const raw = window.localStorage.getItem('map_editor_tool_visibility');
		if (!raw) return {};
		try {
			const parsed = JSON.parse(raw);
			return parsed && typeof parsed === 'object' ? parsed : {};
		} catch {
			return {};
		}
	}

	saveToolVisibility() {
		if (typeof window === 'undefined' || !window.localStorage) return;
		window.localStorage.setItem('map_editor_tool_visibility', JSON.stringify(this.toolVisibility || {}));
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
		this.document.validate();
		this.version += 1;
		this.snapshot = { version: this.version, doc: this.document };
		this.events.emit('change');
	}

	/**
	 * Cleanup editor resources.
	 */
	destroy() {
	}
}

export { Editor };
