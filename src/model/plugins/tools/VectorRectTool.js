import { Tool } from '@/model/ToolSystem.js';
import { SCALED_TILE_SIZE } from '@/render/tileCanvasCache.js';

class VectorRectTool extends Tool {
	constructor() {
		super();
		this.metadata.id = 'builtin.vector.rect';
		this.metadata.name = 'Vector Rect';
		this.metadata.namespace = 'builtin.tools.vector';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Draws a vector rectangle.';
		this.start = null;
		this.end = null;
	}

	onPointerDown(ctx, e) {
		this.start = { x: e.tileX, y: e.tileY };
		this.end = { ...this.start };
		this.setPreview(ctx, this.start, this.end);
		ctx.history?.beginBatch('Vector Rect');
	}

	onPointerMove(ctx, e) {
		if (!this.start || e.buttons !== 1) return;
		if (this.end && this.end.x === e.tileX && this.end.y === e.tileY) return;
		this.end = { x: e.tileX, y: e.tileY };
		this.setPreview(ctx, this.start, this.end);
	}

	onPointerUp(ctx, e) {
		if (!this.start) return;
		const end = { x: e.tileX, y: e.tileY };
		const shapes = buildSymmetricRectShapes(ctx, this.start, end);
		shapes.forEach(shape => ctx.api.createVectorShape(shape));
		this.start = null;
		this.end = null;
		this.clearPreview(ctx);
		ctx.history?.commitBatch();
	}

	onDeactivate(ctx) {
		this.start = null;
		this.end = null;
		this.clearPreview(ctx);
		ctx.history?.commitBatch();
	}

	setPreview(ctx, start, end) {
		if (!ctx?.doc) return;
		ctx.doc.previewVectorRect = { start, end };
		ctx.api?.editor?.notifyChange?.();
	}

	clearPreview(ctx) {
		if (!ctx?.doc) return;
		if (!ctx.doc.previewVectorRect) return;
		ctx.doc.previewVectorRect = null;
		ctx.api?.editor?.notifyChange?.();
	}
}

function buildSymmetricRectShapes(ctx, start, end) {
	const baseId = typeof crypto !== 'undefined' && crypto.randomUUID
		? crypto.randomUUID()
		: `vector-rect-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
	const tileRect = normalizeTileRect(start, end);
	const strokeWidth = SCALED_TILE_SIZE / 6;
	const doc = ctx?.doc;
	const width = doc?.meta?.width || 0;
	const height = doc?.meta?.height || 0;
	const rects = applySymmetryToTileRect(tileRect, width, height, doc?.symmetry?.mode);
	const shapes = [];
	const seen = new Set();
	rects.forEach((rect, index) => {
		const key = `${rect.x},${rect.y},${rect.width},${rect.height}`;
		if (seen.has(key)) return;
		seen.add(key);
		shapes.push({
			id: `${baseId}-${index}`,
			type: 'rect',
			origin: { x: rect.x * SCALED_TILE_SIZE, y: rect.y * SCALED_TILE_SIZE },
			size: { width: rect.width * SCALED_TILE_SIZE, height: rect.height * SCALED_TILE_SIZE },
			radius: 0,
			strokeWidth,
			fill: '#ffffff',
			fillOpacity: 0.25
		});
	});
	return shapes;
}

function normalizeTileRect(start, end) {
	const minX = Math.min(start.x, end.x);
	const maxX = Math.max(start.x, end.x);
	const minY = Math.min(start.y, end.y);
	const maxY = Math.max(start.y, end.y);
	return {
		x: minX,
		y: minY,
		width: maxX - minX + 1,
		height: maxY - minY + 1
	};
}

function applySymmetryToTileRect(rect, width, height, mode) {
	if (!rect) return [];
	if (mode === 'rotational') {
		return [
			rect,
			{
				x: width - rect.width - rect.x,
				y: height - rect.height - rect.y,
				width: rect.width,
				height: rect.height
			}
		];
	}
	if (mode === 'horizontal') {
		return [
			rect,
			{
				x: width - rect.width - rect.x,
				y: rect.y,
				width: rect.width,
				height: rect.height
			}
		];
	}
	return [rect];
}

export default VectorRectTool;
