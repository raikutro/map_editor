import { Tool } from '@/model/ToolSystem.js';

class ZoomToFitTool extends Tool {
	constructor() {
		super();
		this.metadata.id = 'builtin.zoomToFit';
		this.metadata.name = 'Zoom to fit';
		this.metadata.namespace = 'builtin.tools.zoomToFit';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Zoom the map to fit the viewport.';
		this.metadata.selectable = false;
	}

	onActivate(ctx) {
		ctx.api.editor?.ui?.zoomToFit?.();
		ctx.api.editor?.notifyChange();
	}

	onPointerDown(ctx) {
		this.onActivate(ctx);
	}
}

export default ZoomToFitTool;
