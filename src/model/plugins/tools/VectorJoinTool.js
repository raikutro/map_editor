import { Tool } from '@/model/ToolSystem.js';
import { SCALED_TILE_SIZE } from '@/render/tileCanvasCache.js';

class VectorJoinTool extends Tool {
	constructor() {
		super();
		this.metadata.id = 'builtin.vector.join';
		this.metadata.name = 'Join Lines';
		this.metadata.namespace = 'builtin.tools.edit';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Joins two line endpoints.';
		this.metadata.selectable = false;
	}

	onActivate(ctx) {
		const handles = Array.isArray(ctx.selection?.handles) ? ctx.selection.handles : [];
		const lineHandles = handles.filter(handle => handle.kind === 'line');
		if (lineHandles.length < 2) return;
		const second = lineHandles[lineHandles.length - 1];
		const first = lineHandles[lineHandles.length - 2];
		if (first.shapeId === second.shapeId && first.index === second.index) return;
		const pointA = getLineHandlePoint(ctx, first);
		const pointB = getLineHandlePoint(ctx, second);
		if (!pointA || !pointB) return;
		const joinPoint = snapToTileCenter({
			x: (pointA.x + pointB.x) / 2,
			y: (pointA.y + pointB.y) / 2
		});
		ctx.history?.beginBatch('Join Lines');
		applyLineHandleUpdate(ctx, first, joinPoint);
		applyLineHandleUpdate(ctx, second, joinPoint);
		ctx.history?.commitBatch();
		ctx.selection?.setHandles([]);
		ctx.api?.editor?.notifyChange?.();
	}
}

function getLineHandlePoint(ctx, handle) {
	const shape = ctx.doc.vectorScene?.shapes.find(entry => entry.id === handle.shapeId);
	if (!shape || shape.type !== 'line') return null;
	return handle.index === 0 ? shape.a : shape.b;
}

function applyLineHandleUpdate(ctx, handle, point) {
	const shape = ctx.doc.vectorScene?.shapes.find(entry => entry.id === handle.shapeId);
	if (!shape) return;
	const next = handle.index === 0
		? { a: { x: point.x, y: point.y } }
		: { b: { x: point.x, y: point.y } };
	ctx.api.updateVectorShape(shape.id, next);
}

function snapToTileCenter(point) {
	const size = SCALED_TILE_SIZE;
	return {
		x: Math.floor(point.x / size) * size + size / 2,
		y: Math.floor(point.y / size) * size + size / 2
	};
}

export default VectorJoinTool;
