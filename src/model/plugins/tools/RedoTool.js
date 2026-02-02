import { Tool } from '@/model/ToolSystem.js';

class RedoTool extends Tool {
	constructor() {
		super();
		this.metadata.id = 'builtin.redo';
		this.metadata.name = 'Redo';
		this.metadata.namespace = 'builtin.tools.redo';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Redo the last undone change.';
		this.metadata.selectable = false;
	}

	onActivate(ctx) {
		ctx.history?.commitBatch();
		ctx.history?.redo();
		ctx.api.editor?.notifyChange();
	}

	onPointerDown(ctx) {
		this.onActivate(ctx);
	}
}

export default RedoTool;
