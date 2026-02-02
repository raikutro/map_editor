import EraseTool from '@/model/plugins/tools/EraseTool.js';

class Erase2xTool extends EraseTool {
	constructor() {
		super();
		this.metadata.id = 'builtin.erase2x';
		this.metadata.name = 'Erase 2x';
		this.metadata.namespace = 'builtin.tools.erase';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Erases 2x2 tiles per stroke.';
		this.brushSize = 2;
	}
}

export default Erase2xTool;
