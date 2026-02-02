import { Tool } from '@/model/ToolSystem.js';
import { SCALED_TILE_SIZE } from '@/render/tileCanvasCache.js';

class VectorSelectAllHandlesTool extends Tool {
	constructor() {
		super();
		this.metadata.id = 'builtin.vector.select_all_handles';
		this.metadata.name = 'Select Handles';
		this.metadata.namespace = 'builtin.tools.edit';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Selects all handles for shapes that already have selected handles.';
		this.metadata.selectable = false;
	}

	onActivate(ctx) {
		const handles = Array.isArray(ctx.selection?.handles) ? ctx.selection.handles : [];
		if (handles.length === 0) return;
		const shapes = ctx.doc.vectorScene?.shapes || [];
		const ids = new Set(handles.map(handle => handle.shapeId));
		const next = [];
		shapes.forEach((shape) => {
			if (!ids.has(shape.id)) return;
			next.push(...getShapeHandles(shape));
		});
		ctx.selection?.setHandles(next);
		ctx.selection.shapeIds = Array.from(ids);
		ctx.selection.bounds = null;
		expandHandleSelectionBySymmetry(ctx);
		ctx.api?.editor?.notifyChange?.();
	}
}

function getShapeHandles(shape) {
	const handles = [];
	if (!shape) return handles;
	if (shape.type === 'line') {
		handles.push({ shapeId: shape.id, kind: 'line', index: 0, type: 'line' });
		handles.push({ shapeId: shape.id, kind: 'line', index: 1, type: 'line' });
	}
	if (shape.type === 'rect') {
		handles.push({ shapeId: shape.id, kind: 'rect', index: 0, type: 'rect' });
		handles.push({ shapeId: shape.id, kind: 'rect', index: 1, type: 'rect' });
		handles.push({ shapeId: shape.id, kind: 'rect', index: 2, type: 'rect' });
		handles.push({ shapeId: shape.id, kind: 'rect', index: 3, type: 'rect' });
	}
	if (shape.type === 'circle') {
		handles.push({ shapeId: shape.id, kind: 'circle', index: 0, type: 'circle' });
	}
	if (shape.type === 'point') {
		handles.push({ shapeId: shape.id, kind: 'point', index: 0, type: 'point' });
	}
	return handles;
}

export default VectorSelectAllHandlesTool;

function expandHandleSelectionBySymmetry(ctx) {
	if (!ctx?.doc?.symmetry || ctx.doc.symmetry.mode === 'none') return;
	const handles = Array.isArray(ctx.selection?.handles) ? ctx.selection.handles : [];
	if (handles.length === 0) return;
	const shapes = ctx.doc.vectorScene?.shapes || [];
	const next = [...handles];
	handles.forEach((handle) => {
		const shape = shapes.find(entry => entry.id === handle.shapeId);
		if (!shape) return;
		const match = findSymmetricMatch(ctx, shape);
		if (!match) return;
		const symHandle = getSymmetricHandle(handle, shape, match, ctx);
		if (!symHandle) return;
		const exists = next.some(item =>
			item.shapeId === symHandle.shapeId &&
			item.kind === symHandle.kind &&
			item.index === symHandle.index
		);
		if (!exists) next.push(symHandle);
	});
	ctx.selection.setHandles(next);
	ctx.selection.shapeIds = Array.from(new Set(next.map(handle => handle.shapeId)));
}

function findSymmetricMatch(ctx, shape) {
	if (!shape || !ctx?.doc?.symmetry || ctx.doc.symmetry.mode === 'none') return null;
	const shapes = ctx.doc.vectorScene?.shapes || [];
	const width = (ctx.doc.meta?.width || 0) * SCALED_TILE_SIZE;
	const height = (ctx.doc.meta?.height || 0) * SCALED_TILE_SIZE;
	const mode = ctx.doc.symmetry.mode;
	if (shape.type === 'line') {
		const a = mirrorPoint(shape.a, width, height, mode);
		const b = mirrorPoint(shape.b, width, height, mode);
		return shapes.find((entry) => entry.id !== shape.id && entry.type === 'line' && lineEquals(entry, a, b)) || null;
	}
	if (shape.type === 'rect') {
		const rect = mirrorRectShape(shape, width, height, mode);
		if (!rect) return null;
		return shapes.find((entry) => entry.id !== shape.id && entry.type === 'rect' && rectEquals(entry, rect)) || null;
	}
	if (shape.type === 'circle') {
		const center = mirrorPoint(shape.center, width, height, mode);
		return shapes.find((entry) => entry.id !== shape.id && entry.type === 'circle' && pointEquals(entry.center, center) && nearEqual(entry.radius, shape.radius)) || null;
	}
	if (shape.type === 'point') {
		const p = mirrorPoint(shape.p, width, height, mode);
		return shapes.find((entry) => entry.id !== shape.id && entry.type === 'point' && pointEquals(entry.p, p)) || null;
	}
	return null;
}

function getSymmetricHandle(handle, shape, matchShape, ctx) {
	const width = (ctx.doc.meta?.width || 0) * SCALED_TILE_SIZE;
	const height = (ctx.doc.meta?.height || 0) * SCALED_TILE_SIZE;
	const mode = ctx.doc.symmetry?.mode;
	if (!mode || mode === 'none') return null;
	if (shape.type === 'line') {
		const point = handle.index === 0 ? shape.a : shape.b;
		const mirrored = mirrorPoint(point, width, height, mode);
		const candidates = [matchShape.a, matchShape.b];
		const index = closestPointIndex(mirrored, candidates);
		return { shapeId: matchShape.id, kind: 'line', index, type: 'line' };
	}
	if (shape.type === 'rect') {
		const corners = getRectHandles(shape);
		const target = corners[handle.index] || corners[0];
		const mirrored = mirrorPoint(target, width, height, mode);
		const matchCorners = getRectHandles(matchShape);
		const index = closestPointIndex(mirrored, matchCorners);
		return { shapeId: matchShape.id, kind: 'rect', index, type: 'rect' };
	}
	if (shape.type === 'circle') {
		return { shapeId: matchShape.id, kind: 'circle', index: 0, type: 'circle' };
	}
	if (shape.type === 'point') {
		return { shapeId: matchShape.id, kind: 'point', index: 0, type: 'point' };
	}
	return null;
}

function mirrorRectShape(rect, width, height, mode) {
	if (!rect) return null;
	if (mode === 'rotational') {
		return {
			origin: {
				x: width - rect.size.width - rect.origin.x,
				y: height - rect.size.height - rect.origin.y
			},
			size: { ...rect.size }
		};
	}
	if (mode === 'horizontal') {
		return {
			origin: {
				x: width - rect.size.width - rect.origin.x,
				y: rect.origin.y
			},
			size: { ...rect.size }
		};
	}
	return rect;
}

function mirrorPoint(point, width, height, mode) {
	if (!point) return point;
	if (mode === 'rotational') {
		return { x: width - point.x, y: height - point.y };
	}
	if (mode === 'horizontal') {
		return { x: width - point.x, y: point.y };
	}
	return { ...point };
}

function lineEquals(line, a, b) {
	return (
		(pointEquals(line.a, a) && pointEquals(line.b, b)) ||
		(pointEquals(line.a, b) && pointEquals(line.b, a))
	);
}

function rectEquals(rectShape, rect) {
	return (
		pointEquals(rectShape.origin, rect.origin) &&
		nearEqual(rectShape.size.width, rect.size.width) &&
		nearEqual(rectShape.size.height, rect.size.height)
	);
}

function pointEquals(a, b) {
	return nearEqual(a.x, b.x) && nearEqual(a.y, b.y);
}

function nearEqual(a, b) {
	return Math.abs(a - b) <= 0.001;
}

function closestPointIndex(point, candidates) {
	let best = 0;
	let bestDist = Infinity;
	candidates.forEach((candidate, index) => {
		const dx = point.x - candidate.x;
		const dy = point.y - candidate.y;
		const dist = dx * dx + dy * dy;
		if (dist < bestDist) {
			bestDist = dist;
			best = index;
		}
	});
	return best;
}

function getRectHandles(shape) {
	const { x, y } = shape.origin;
	const { width, height } = shape.size;
	return [
		{ x, y },
		{ x: x + width, y },
		{ x, y: y + height },
		{ x: x + width, y: y + height }
	];
}
