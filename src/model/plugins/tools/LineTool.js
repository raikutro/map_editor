import { Tool } from '@/model/ToolSystem.js';
import { TilePatch } from '@/model/TileGrid.js';
import { TILE_IDS } from '@/model/SETTINGS.js';
import { getSymmetryTile, isFlooringTile } from '@/model/tileRules.js';

class LineTool extends Tool {
	constructor() {
		super();
		this.metadata.id = 'builtin.line';
		this.metadata.name = 'Line';
		this.metadata.namespace = 'builtin.tools.line';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Draws a straight line of tiles.';
		this.paintTile = TILE_IDS.WALL;
		this.brushSize = 1;
		this.start = null;
		this.end = null;
	}

	onPointerDown(ctx, e) {
		this.start = { x: e.tileX, y: e.tileY };
		this.setPreview(ctx, this.start, this.start);
		ctx.history?.beginBatch('Line');
	}

	onPointerMove(ctx, e) {
		if (e.buttons !== 1 || !this.start) return;
		if (this.end && this.end.x === e.tileX && this.end.y === e.tileY) return;
		this.end = { x: e.tileX, y: e.tileY };
		this.setPreview(ctx, this.start, this.end);
	}

	onPointerUp(ctx, e) {
		if (!this.start) return;
		this.drawLine(ctx, this.start.x, this.start.y, e.tileX, e.tileY);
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
		ctx.doc.previewLine = { start, end, tileId };
		ctx.api?.editor?.notifyChange?.();
	}

	clearPreview(ctx) {
		if (!ctx?.doc) return;
		if (!ctx.doc.previewLine) return;
		ctx.doc.previewLine = null;
		ctx.api?.editor?.notifyChange?.();
	}

	drawLine(ctx, x0, y0, x1, y1) {
		const tileId = ctx.doc.currentTileId ?? this.paintTile;
		const layer = isFlooringTile(tileId) ? 'floor' : 'manual';
		const points = getLinePoints(x0, y0, x1, y1);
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

function getLinePoints(x0, y0, x1, y1) {
	const points = [];
	let dx = Math.abs(x1 - x0);
	let dy = Math.abs(y1 - y0);
	let sx = x0 < x1 ? 1 : -1;
	let sy = y0 < y1 ? 1 : -1;
	let err = dx - dy;
	let x = x0;
	let y = y0;
	while (true) {
		points.push({ x, y });
		if (x === x1 && y === y1) break;
		const e2 = 2 * err;
		if (e2 > -dy) {
			err -= dy;
			x += sx;
		}
		if (e2 < dx) {
			err += dx;
			y += sy;
		}
	}
	return points;
}

export default LineTool;
