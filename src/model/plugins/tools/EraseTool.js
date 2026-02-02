import { Tool } from '@/model/ToolSystem.js';
import { TilePatch } from '@/model/TileGrid.js';
import { TILE_IDS } from '@/model/SETTINGS.js';

class EraseTool extends Tool {
	constructor() {
		super();
		this.metadata.id = 'builtin.erase';
		this.metadata.name = 'Erase';
		this.metadata.namespace = 'builtin.tools.erase';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Erases tiles on the active layer.';
		this.brushSize = 1;
	}

	onPointerDown(ctx, e) {
		ctx.history?.beginBatch('Erase');
		this.eraseAt(ctx, e.tileX, e.tileY);
	}

	onPointerMove(ctx, e) {
		if (e.buttons !== 1) return;
		this.eraseAt(ctx, e.tileX, e.tileY);
	}

	onPointerUp(ctx) {
		ctx.history?.commitBatch();
	}

	eraseAt(ctx, tileX, tileY) {
		if (tileX < 0 || tileY < 0 || tileX >= ctx.doc.meta.width || tileY >= ctx.doc.meta.height) return;
		const offset = this.brushSize === 3 ? 1 : 0;
		const points = ctx.doc.symmetry.applyToPoint(
			{ x: tileX, y: tileY },
			ctx.doc.meta.width,
			ctx.doc.meta.height
		);
		const visited = new Set();
		points.forEach((point) => {
			const key = `${point.x},${point.y}`;
			if (visited.has(key)) return;
			visited.add(key);
			if (point.x < 0 || point.y < 0 || point.x >= ctx.doc.meta.width || point.y >= ctx.doc.meta.height) return;
			const patch = new TilePatch();
			const rect = {
				x: point.x - offset,
				y: point.y - offset,
				width: this.brushSize,
				height: this.brushSize
			};
			const clipped = {
				x: Math.max(0, rect.x),
				y: Math.max(0, rect.y)
			};
			clipped.width = Math.min(ctx.doc.meta.width, rect.x + rect.width) - clipped.x;
			clipped.height = Math.min(ctx.doc.meta.height, rect.y + rect.height) - clipped.y;
			if (clipped.width <= 0 || clipped.height <= 0) return;
			patch.rect = clipped;
			const data = new Uint16Array(clipped.width * clipped.height);
			data.fill(TILE_IDS.BACKGROUND);
			patch.data = data;
			ctx.api.applyTilePatch('manual', patch);
		});
	}
}

export default EraseTool;
