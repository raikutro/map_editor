import EraseTool from '@/model/plugins/tools/EraseTool.js';

class Erase3xTool extends EraseTool {
	constructor() {
		super();
		this.metadata.id = 'builtin.erase3x';
		this.metadata.name = 'Erase 3x';
		this.metadata.namespace = 'builtin.tools.erase';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Erases 3x3 tiles per stroke.';
		this.brushSize = 3;
	}
}

export default Erase3xTool;
