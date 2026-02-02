import BrushTool from '@/model/plugins/tools/BrushTool.js';

class Brush2xTool extends BrushTool {
	constructor() {
		super();
		this.metadata.id = 'builtin.brush2x';
		this.metadata.name = 'Brush 2x';
		this.metadata.namespace = 'builtin.tools.brush';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Paints 2x2 tiles per stroke.';
		this.brushSize = 2;
	}
}

export default Brush2xTool;
