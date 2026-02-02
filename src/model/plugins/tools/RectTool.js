import { Tool } from '@/model/ToolSystem.js';
import { TilePatch } from '@/model/TileGrid.js';
import { TILE_IDS } from '@/model/SETTINGS.js';
import { getSymmetryTile, isFlooringTile } from '@/model/tileRules.js';

class RectTool extends Tool {
	constructor() {
		super();
		this.metadata.id = 'builtin.rect';
		this.metadata.name = 'Rect';
		this.metadata.namespace = 'builtin.tools.rect';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Draws an unfilled rectangle of tiles.';
		this.paintTile = TILE_IDS.WALL;
		this.start = null;
		this.end = null;
	}

	onPointerDown(ctx, e) {
		this.start = { x: e.tileX, y: e.tileY };
		this.setPreview(ctx, this.start, this.start);
		ctx.history?.beginBatch('Rect');
	}

	onPointerMove(ctx, e) {
		if (e.buttons !== 1 || !this.start) return;
		if (this.end && this.end.x === e.tileX && this.end.y === e.tileY) return;
		this.end = { x: e.tileX, y: e.tileY };
		this.setPreview(ctx, this.start, this.end);
	}

	onPointerUp(ctx, e) {
		if (!this.start) return;
		this.drawRect(ctx, this.start.x, this.start.y, e.tileX, e.tileY);
		this.start = null;
		this.end = null;
		this.clearPreview(ctx);
		ctx.history?.commitBatch();
	}

	onDeactivate(ctx) {
		this.start = null;
		this.end = null;
		this.clearPreview(ctx);
	}

	setPreview(ctx, start, end) {
		if (!ctx?.doc) return;
		const tileId = ctx.doc.currentTileId ?? this.paintTile;
		ctx.doc.previewRect = { start, end, tileId, filled: false };
		ctx.api?.editor?.notifyChange?.();
	}

	clearPreview(ctx) {
		if (!ctx?.doc) return;
		if (!ctx.doc.previewRect) return;
		ctx.doc.previewRect = null;
		ctx.api?.editor?.notifyChange?.();
	}

	drawRect(ctx, x0, y0, x1, y1) {
		const tileId = ctx.doc.currentTileId ?? this.paintTile;
		const layer = isFlooringTile(tileId) ? 'floor' : 'manual';
		const points = getRectOutlinePoints(x0, y0, x1, y1);
		const visited = new Set();
		const width = ctx.doc.meta.width;
		const height = ctx.doc.meta.height;
		points.forEach((point) => {
			const symPoints = ctx.doc.symmetry.applyToPoint(point, width, height);
			symPoints.forEach((symPoint) => {
				const key = `${symPoint.x},${symPoint.y}`;
				if (visited.has(key)) return;
				visited.add(key);
				if (symPoint.x < 0 || symPoint.y < 0 || symPoint.x >= width || symPoint.y >= height) return;
				const patch = new TilePatch();
				patch.rect = { x: symPoint.x, y: symPoint.y, width: 1, height: 1 };
				const fillTile = symPoint.x === point.x && symPoint.y === point.y
					? tileId
					: getSymmetryTile(tileId, ctx.doc.symmetry?.mode);
				patch.data = new Uint16Array([fillTile]);
				ctx.api.applyTilePatch(layer, patch);
			});
		});
	}
}

function getRectOutlinePoints(x0, y0, x1, y1) {
	const minX = Math.min(x0, x1);
	const maxX = Math.max(x0, x1);
	const minY = Math.min(y0, y1);
	const maxY = Math.max(y0, y1);
	const points = [];
	for (let x = minX; x <= maxX; x += 1) {
		points.push({ x, y: minY });
		if (maxY !== minY) points.push({ x, y: maxY });
	}
	for (let y = minY + 1; y <= maxY - 1; y += 1) {
		points.push({ x: minX, y });
		if (maxX !== minX) points.push({ x: maxX, y });
	}
	return points;
}

export default RectTool;
