import { Tool } from '@/model/ToolSystem.js';
import { SCALED_TILE_SIZE } from '@/render/tileCanvasCache.js';

class VectorPointTool extends Tool {
	constructor() {
		super();
		this.metadata.id = 'builtin.vector.point';
		this.metadata.name = 'Vector Point';
		this.metadata.namespace = 'builtin.tools.vector';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Places a vector point.';
	}

	onPointerDown(ctx, e) {
		const p = snapToTileCenter(e.localX, e.localY);
		const shapes = buildSymmetricPointShapes(ctx, p);
		ctx.history?.beginBatch('Vector Point');
		shapes.forEach(shape => ctx.api.createVectorShape(shape));
		ctx.history?.commitBatch();
	}
}

function buildSymmetricPointShapes(ctx, point) {
	const baseId = typeof crypto !== 'undefined' && crypto.randomUUID
		? crypto.randomUUID()
		: `vector-point-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
	const doc = ctx?.doc;
	const width = (doc?.meta?.width || 0) * SCALED_TILE_SIZE;
	const height = (doc?.meta?.height || 0) * SCALED_TILE_SIZE;
	const points = applySymmetryToPixelPoint(point, width, height, doc?.symmetry?.mode);
	const shapes = [];
	const seen = new Set();
	points.forEach((p, index) => {
		const key = `${p.x},${p.y}`;
		if (seen.has(key)) return;
		seen.add(key);
		shapes.push({
			id: `${baseId}-${index}`,
			type: 'point',
			p: { ...p }
		});
	});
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

function snapToTileCenter(x, y) {
	const size = SCALED_TILE_SIZE;
	return {
		x: Math.floor(x / size) * size + size / 2,
		y: Math.floor(y / size) * size + size / 2
	};
}

export default VectorPointTool;
