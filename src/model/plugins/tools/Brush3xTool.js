import BrushTool from '@/model/plugins/tools/BrushTool.js';

class Brush3xTool extends BrushTool {
	constructor() {
		super();
		this.metadata.id = 'builtin.brush3x';
		this.metadata.name = 'Brush 3x';
		this.metadata.namespace = 'builtin.tools.brush';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Paints 3x3 tiles per stroke.';
		this.brushSize = 3;
	}
}

export default Brush3xTool;
