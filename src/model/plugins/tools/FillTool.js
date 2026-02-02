import { Tool } from '@/model/ToolSystem.js';
import { TilePatch } from '@/model/TileGrid.js';
import { TILE_IDS } from '@/model/SETTINGS.js';
import { getSymmetryTile, isFlooringTile } from '@/model/tileRules.js';

class FillTool extends Tool {
	constructor() {
		super();
		this.metadata.id = 'builtin.fill';
		this.metadata.name = 'Fill';
		this.metadata.namespace = 'builtin.tools.fill';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Flood fills a connected region.';
		this.paintTile = TILE_IDS.WALL;
		this.previewKey = null;
		this.previewRaf = null;
		this.previewPending = null;
	}

	onPointerDown(ctx, e) {
		this.fillAt(ctx, e.tileX, e.tileY);
		this.clearPreview(ctx);
	}

	onPointerMove(ctx, e) {
		if (e.buttons === 1) return;
		this.schedulePreview(ctx, e.tileX, e.tileY);
	}

	onPointerUp(ctx, e) {
		if (e.buttons === 0) {
			this.clearPreview(ctx);
		}
	}

	onDeactivate(ctx) {
		this.clearPreview(ctx);
	}

	fillAt(ctx, tileX, tileY) {
		if (!ctx?.doc) return;
		const { width, height } = ctx.doc.meta;
		if (tileX < 0 || tileY < 0 || tileX >= width || tileY >= height) return;
		const tileId = ctx.doc.currentTileId ?? this.paintTile;
		const layer = isFlooringTile(tileId) ? 'floor' : 'manual';
		const grid = layer === 'floor' ? ctx.doc.floorGrid : ctx.doc.manualGrid;
		const points = ctx.doc.symmetry.applyToPoint({ x: tileX, y: tileY }, width, height);
		const visited = new Set();
		ctx.history?.beginBatch('Fill');
		points.forEach((point) => {
			const key = `${point.x},${point.y}`;
			if (visited.has(key)) return;
			visited.add(key);
			if (point.x < 0 || point.y < 0 || point.x >= width || point.y >= height) return;
			const fillTile = point.x === tileX && point.y === tileY
				? tileId
				: getSymmetryTile(tileId, ctx.doc.symmetry?.mode);
			this.applyFill(grid, ctx, point.x, point.y, fillTile, layer);
		});
		ctx.history?.commitBatch();
	}

	schedulePreview(ctx, tileX, tileY) {
		const key = `${tileX},${tileY}`;
		if (this.previewKey === key) return;
		this.previewKey = key;
		this.previewPending = { ctx, tileX, tileY };
		if (this.previewRaf) return;
		this.previewRaf = requestAnimationFrame(() => {
			const pending = this.previewPending;
			this.previewPending = null;
			this.previewRaf = null;
			if (!pending) return;
			this.previewAt(pending.ctx, pending.tileX, pending.tileY);
		});
	}

	previewAt(ctx, tileX, tileY) {
		if (!ctx?.doc) return;
		const { width, height } = ctx.doc.meta;
		if (tileX < 0 || tileY < 0 || tileX >= width || tileY >= height) {
			this.clearPreview(ctx);
			return;
		}
		const tileId = ctx.doc.currentTileId ?? this.paintTile;
		const layer = isFlooringTile(tileId) ? 'floor' : 'manual';
		const grid = layer === 'floor' ? ctx.doc.floorGrid : ctx.doc.manualGrid;
		const points = [];
		const symPoints = ctx.doc.symmetry.applyToPoint({ x: tileX, y: tileY }, width, height);
		const seen = new Set();
		symPoints.forEach((point) => {
			const key = `${point.x},${point.y}`;
			if (seen.has(key)) return;
			seen.add(key);
			if (point.x < 0 || point.y < 0 || point.x >= width || point.y >= height) return;
			const fillTile = point.x === tileX && point.y === tileY
				? tileId
				: getSymmetryTile(tileId, ctx.doc.symmetry?.mode);
			const region = this.computeFillRegion(grid, ctx, point.x, point.y, fillTile);
			region.forEach((entry) => {
				points.push({ x: entry.x, y: entry.y, tileId: fillTile });
			});
		});
		ctx.doc.previewFill = points.length ? { points } : null;
		ctx.api?.editor?.notifyChange?.();
	}

	clearPreview(ctx) {
		if (!ctx?.doc) return;
		if (this.previewRaf) {
			cancelAnimationFrame(this.previewRaf);
			this.previewRaf = null;
		}
		this.previewPending = null;
		if (!ctx.doc.previewFill) return;
		ctx.doc.previewFill = null;
		ctx.api?.editor?.notifyChange?.();
	}

	applyFill(grid, ctx, startX, startY, fillTile, layer) {
		const { width, height } = ctx.doc.meta;
		const targetTile = grid.get(startX, startY);
		if (targetTile === fillTile) return;

		const queueX = [startX];
		const queueY = [startY];
		const seen = new Set([`${startX},${startY}`]);
		let minX = startX;
		let maxX = startX;
		let minY = startY;
		let maxY = startY;
		const fillPoints = [];

		while (queueX.length) {
			const x = queueX.shift();
			const y = queueY.shift();
			if (grid.get(x, y) !== targetTile) continue;
			fillPoints.push({ x, y });
			if (x < minX) minX = x;
			if (x > maxX) maxX = x;
			if (y < minY) minY = y;
			if (y > maxY) maxY = y;
			const neighbors = [
				[x + 1, y],
				[x - 1, y],
				[x, y + 1],
				[x, y - 1]
			];
			for (const [nx, ny] of neighbors) {
				if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
				const key = `${nx},${ny}`;
				if (seen.has(key)) continue;
				seen.add(key);
				if (grid.get(nx, ny) !== targetTile) continue;
				queueX.push(nx);
				queueY.push(ny);
			}
		}

		if (fillPoints.length === 0) return;
		const rectWidth = maxX - minX + 1;
		const rectHeight = maxY - minY + 1;
		const patch = new TilePatch();
		patch.rect = { x: minX, y: minY, width: rectWidth, height: rectHeight };
		const data = new Uint16Array(rectWidth * rectHeight);
		for (let y = 0; y < rectHeight; y += 1) {
			for (let x = 0; x < rectWidth; x += 1) {
				data[y * rectWidth + x] = grid.get(minX + x, minY + y);
			}
		}
		fillPoints.forEach((point) => {
			const idx = (point.y - minY) * rectWidth + (point.x - minX);
			data[idx] = fillTile;
		});
		patch.data = data;
		ctx.api.applyTilePatch(layer, patch);
	}

	computeFillRegion(grid, ctx, startX, startY, fillTile) {
		const { width, height } = ctx.doc.meta;
		const targetTile = grid.get(startX, startY);
		if (targetTile === fillTile) return [];
		const queueX = [startX];
		const queueY = [startY];
		const seen = new Set([`${startX},${startY}`]);
		const fillPoints = [];
		while (queueX.length) {
			const x = queueX.shift();
			const y = queueY.shift();
			if (grid.get(x, y) !== targetTile) continue;
			fillPoints.push({ x, y });
			const neighbors = [
				[x + 1, y],
				[x - 1, y],
				[x, y + 1],
				[x, y - 1]
			];
			for (const [nx, ny] of neighbors) {
				if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
				const key = `${nx},${ny}`;
				if (seen.has(key)) continue;
				seen.add(key);
				if (grid.get(nx, ny) !== targetTile) continue;
				queueX.push(nx);
				queueY.push(ny);
			}
		}
		return fillPoints;
	}
}

export default FillTool;
