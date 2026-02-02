import { Tool } from '@/model/ToolSystem.js';

class VectorDeleteTool extends Tool {
	constructor() {
		super();
		this.metadata.id = 'builtin.vector.delete';
		this.metadata.name = 'Vector Delete';
		this.metadata.namespace = 'builtin.tools.edit';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Deletes selected vector shapes.';
		this.metadata.selectable = false;
	}

	onActivate(ctx) {
		const ids = ctx.selection?.shapeIds || [];
		if (!ids.length) return;
		ctx.history?.beginBatch('Delete Vectors');
		ids.forEach((id) => ctx.api.removeVectorShape(id));
		ctx.selection?.clear?.();
		ctx.history?.commitBatch();
		ctx.api?.editor?.notifyChange?.();
	}

	onPointerDown(ctx) {
		this.onActivate(ctx);
	}
}

export default VectorDeleteTool;
