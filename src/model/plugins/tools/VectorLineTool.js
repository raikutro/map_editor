import { Tool } from '@/model/ToolSystem.js';
import { SCALED_TILE_SIZE } from '@/render/tileCanvasCache.js';

class VectorLineTool extends Tool {
	constructor() {
		super();
		this.metadata.id = 'builtin.vector.line';
		this.metadata.name = 'Vector Line';
		this.metadata.namespace = 'builtin.tools.vector';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Draws a vector line.';
		this.start = null;
	}

	onPointerDown(ctx, e) {
		this.start = snapToTileCenter(e.localX, e.localY);
		this.setPreview(ctx, this.start, this.start);
		ctx.history?.beginBatch('Vector Line');
	}

	onPointerMove(ctx, e) {
		if (!this.start || e.buttons !== 1) return;
		this.setPreview(ctx, this.start, snapToTileCenter(e.localX, e.localY));
	}

	onPointerUp(ctx, e) {
		if (!this.start) return;
		const end = snapToTileCenter(e.localX, e.localY);
		const shapes = buildSymmetricLineShapes(ctx, this.start, end);
		shapes.forEach(shape => ctx.api.createVectorShape(shape));
		this.start = null;
		this.clearPreview(ctx);
		ctx.history?.commitBatch();
	}

	onDeactivate(ctx) {
		this.start = null;
		this.clearPreview(ctx);
		ctx.history?.commitBatch();
	}

	setPreview(ctx, start, end) {
		if (!ctx?.doc) return;
		ctx.doc.previewVectorLine = { start, end };
		ctx.api?.editor?.notifyChange?.();
	}

	clearPreview(ctx) {
		if (!ctx?.doc) return;
		if (!ctx.doc.previewVectorLine) return;
		ctx.doc.previewVectorLine = null;
		ctx.api?.editor?.notifyChange?.();
	}
}

function snapToTileCenter(x, y) {
	const tileSize = SCALED_TILE_SIZE;
	const cx = Math.floor(x / tileSize) * tileSize + tileSize / 2;
	const cy = Math.floor(y / tileSize) * tileSize + tileSize / 2;
	return { x: cx, y: cy };
}

function buildSymmetricLineShapes(ctx, start, end) {
	const baseId = typeof crypto !== 'undefined' && crypto.randomUUID
		? crypto.randomUUID()
		: `vector-line-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
	const strokeWidth = SCALED_TILE_SIZE / 5;
	const doc = ctx?.doc;
	const width = (doc?.meta?.width || 0) * SCALED_TILE_SIZE;
	const height = (doc?.meta?.height || 0) * SCALED_TILE_SIZE;
	const pointsA = applySymmetryToPixelPoint(start, width, height, doc?.symmetry?.mode);
	const pointsB = applySymmetryToPixelPoint(end, width, height, doc?.symmetry?.mode);
	const shapes = [];
	const seen = new Set();
	for (let i = 0; i < pointsA.length; i++) {
		const a = pointsA[i];
		const b = pointsB[i] || pointsB[0];
		const key = `${a.x},${a.y}|${b.x},${b.y}`;
		if (seen.has(key)) continue;
		seen.add(key);
		shapes.push({
			id: `${baseId}-${i}`,
			type: 'line',
			a: { ...a },
			b: { ...b },
			strokeWidth
		});
	}
	return shapes;
}

function applySymmetryToPixelPoint(point, width, height, mode) {
	if (!point) return [];
	if (mode === 'rotational') {
		return [
			point,
			{ x: width - point.x, y: height - point.y }
		];
	}
	if (mode === 'horizontal') {
		return [
			point,
			{ x: width - point.x, y: point.y }
		];
	}
	return [point];
}

export default VectorLineTool;
