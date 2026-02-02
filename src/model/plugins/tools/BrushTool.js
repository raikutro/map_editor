import { Tool } from '@/model/ToolSystem.js';
import { TilePatch } from '@/model/TileGrid.js';
import { TILE_IDS } from '@/model/SETTINGS.js';
import { getSymmetryTile, isFlooringTile } from '@/model/tileRules.js';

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
		this.brushSize = 1;
	}

	onPointerDown(ctx, e) {
		ctx.history?.beginBatch('Brush');
		this.paintAt(ctx, e.tileX, e.tileY);
	}

	onPointerMove(ctx, e) {
		if (e.buttons !== 1) return;
		this.paintAt(ctx, e.tileX, e.tileY);
	}

	onPointerUp(ctx) {
		ctx.history?.commitBatch();
	}

	paintAt(ctx, tileX, tileY) {
		this.applyPatchAt(ctx, tileX, tileY, this.brushSize);
	}

	applyPatchAt(ctx, tileX, tileY, size) {
		if (size <= 0) return;
		const tileId = ctx.doc.currentTileId ?? this.paintTile;
		const layer = isFlooringTile(tileId) ? 'floor' : 'manual';
		const offset = size === 3 ? 1 : 0;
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
			const rect = {
				x: point.x - offset,
				y: point.y - offset,
				width: size,
				height: size
			};
			const clipped = {
				x: Math.max(0, rect.x),
				y: Math.max(0, rect.y)
			};
			clipped.width = Math.min(ctx.doc.meta.width, rect.x + rect.width) - clipped.x;
			clipped.height = Math.min(ctx.doc.meta.height, rect.y + rect.height) - clipped.y;
			if (clipped.width <= 0 || clipped.height <= 0) return;
			const patch = new TilePatch();
			patch.rect = clipped;
			const fillTile = point.x === tileX && point.y === tileY
				? tileId
				: getSymmetryTile(tileId, ctx.doc.symmetry?.mode);
			const data = new Uint16Array(clipped.width * clipped.height);
			data.fill(fillTile);
			patch.data = data;
			ctx.api.applyTilePatch(layer, patch);
		});
	}
}

export default BrushTool;
