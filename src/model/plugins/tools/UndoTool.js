import { Tool } from '@/model/ToolSystem.js';

class UndoTool extends Tool {
	constructor() {
		super();
		this.metadata.id = 'builtin.undo';
		this.metadata.name = 'Undo';
		this.metadata.namespace = 'builtin.tools.undo';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Undo the last change.';
		this.metadata.selectable = false;
	}

	onActivate(ctx) {
		ctx.history?.commitBatch();
		ctx.history?.undo();
		ctx.api.editor?.notifyChange();
	}

	onPointerDown(ctx) {
		this.onActivate(ctx);
	}
}

export default UndoTool;
