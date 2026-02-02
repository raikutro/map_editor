import { Tool } from '@/model/ToolSystem.js';
import { TilePatch } from '@/model/TileGrid.js';
import { TILE_IDS } from '@/model/SETTINGS.js';

class BrushTool extends Tool {
	constructor() {
		super();
		this.metadata.id = 'builtin.brush';
		this.metadata.name = 'Brush';
		this.metadata.namespace = 'builtin.tools.brush';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Paints manual tiles one at a time.';
		this.paintTile = TILE_IDS.WALL;
	}

	onPointerDown(ctx, e) {
		this.paintAt(ctx, e.tileX, e.tileY);
	}

	onPointerMove(ctx, e) {
		if (e.buttons !== 1) return;
		this.paintAt(ctx, e.tileX, e.tileY);
	}

	paintAt(ctx, tileX, tileY) {
		if (tileX < 0 || tileY < 0 || tileX >= ctx.doc.meta.width || tileY >= ctx.doc.meta.height) return;
		const patch = new TilePatch();
		patch.rect = { x: tileX, y: tileY, width: 1, height: 1 };
		patch.data = new Uint16Array([this.paintTile]);
		ctx.api.applyTilePatch('manual', patch);
	}
}

export default BrushTool;
