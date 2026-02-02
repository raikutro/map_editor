import { Tool } from '@/model/ToolSystem.js';
import { TilePatch } from '@/model/TileGrid.js';
import { TILE_IDS } from '@/model/SETTINGS.js';

class ClearMapTool extends Tool {
	constructor() {
		super();
		this.metadata.id = 'builtin.clear';
		this.metadata.name = 'Clear Map';
		this.metadata.namespace = 'builtin.tools.actions';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Clears all tiles on the map.';
		this.metadata.selectable = false;
	}

	onActivate(ctx) {
		if (!ctx?.doc) return;
		if (!confirm('Clear the entire map? This cannot be undone.')) return;
		const { width, height } = ctx.doc.meta;
		if (width <= 0 || height <= 0) return;
		ctx.history?.beginBatch('Clear Map');
		const floorPatch = new TilePatch();
		floorPatch.rect = { x: 0, y: 0, width, height };
		floorPatch.data = new Uint16Array(width * height);
		floorPatch.data.fill(TILE_IDS.FLOOR);
		ctx.api.applyTilePatch('floor', floorPatch);

		const clearPatch = new TilePatch();
		clearPatch.rect = { x: 0, y: 0, width, height };
		clearPatch.data = new Uint16Array(width * height);
		clearPatch.data.fill(TILE_IDS.BACKGROUND);
		ctx.api.applyTilePatch('auto', clearPatch);
		ctx.api.applyTilePatch('manual', clearPatch);
		ctx.history?.commitBatch();
	}
}

export default ClearMapTool;
