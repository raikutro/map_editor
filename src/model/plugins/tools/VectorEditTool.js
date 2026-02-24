import { Tool } from '@/model/ToolSystem.js';
import { SCALED_TILE_SIZE } from '@/render/tileCanvasCache.js';

const HANDLE_SIZE = 6;

class VectorEditTool extends Tool {
	constructor() {
		super();
		this.metadata.id = 'builtin.vector.edit';
		this.metadata.name = 'Vector Edit';
		this.metadata.namespace = 'builtin.tools.edit';
		this.metadata.version = '0.1.0';
		this.metadata.author = 'builtin';
		this.metadata.description = 'Selects and scales vector shapes.';
		this.drag = null;
	}

	onPointerDown(ctx, e) {
		if (!ctx?.doc) return;
		const point = { x: e.localX, y: e.localY };
		const shapes = ctx.doc.vectorScene?.shapes || [];
		const selectedShapes = getSelectedShapes(ctx, shapes);
		this.drag = {
			mode: 'pending',
			startPoint: point,
			pendingHandles: null,
			pendingShapes: null
		};
		const handles = findHandlesAtPoint(ctx, point, shapes, selectedShapes);
		if (handles.length > 0) {
			const expanded = expandSelectionBySymmetry(ctx, selectedShapes.map(shape => shape.id));
			if (expanded.changed) {
				const selectionBounds = getSelectionBounds(expanded.shapes);
				ctx.selection?.setShapes(expanded.ids, selectionBounds);
				ctx.api?.editor?.notifyChange?.();
			}
			this.drag.pendingHandles = handles;
			this.drag.pendingShapes = expanded.shapes.length ? expanded.shapes : selectedShapes;
			return;
		}
		if (selectedShapes.length > 0) {
			const groups = getSelectionGroups(ctx, selectedShapes);
			const insideSelection = groups.some(group => {
				const bounds = getSelectionBounds(group);
				return bounds && isPointInBounds(point, bounds);
			});
			if (insideSelection) {
				this.drag.pendingHandles = [];
				this.drag.pendingShapes = selectedShapes;
				return;
			}
		}
		const hit = findShapeHandleShape(point, shapes);
		if (hit) {
			const expanded = expandSelectionBySymmetry(ctx, [hit.id]);
			const selectionBounds = getSelectionBounds(expanded.shapes);
			ctx.selection?.setShapes(expanded.ids, selectionBounds || getShapeBounds(hit));
			ctx.api?.editor?.notifyChange?.();
			return;
		}
		if (selectedShapes.length > 0) {
			ctx.selection?.clear?.();
			ctx.api?.editor?.notifyChange?.();
		}
		this.startBoxSelect(ctx, point);
	}

	onPointerMove(ctx, e) {
		if (!this.drag) return;
		const point = { x: e.localX, y: e.localY };
		if (this.drag.mode === 'pending') {
			const dx = point.x - this.drag.startPoint.x;
			const dy = point.y - this.drag.startPoint.y;
			const moved = Math.hypot(dx, dy) > HANDLE_SIZE / 2;
			if (!moved) return;
			const pendingHandles = this.drag.pendingHandles || [];
			const pendingShapes = this.drag.pendingShapes || [];
			if (pendingHandles.length > 0) {
				updateHandleSelection(ctx, pendingHandles, { toggle: false });
				expandHandleSelectionBySymmetry(ctx);
				if (pendingHandles[0].kind === 'bounds') {
					this.startHandleDrag(ctx, this.drag.startPoint, pendingHandles[0], pendingShapes);
				} else if (pendingHandles[0].kind === 'point') {
					this.startHandleDrag(ctx, this.drag.startPoint, pendingHandles[0], pendingShapes);
				} else if (getHandleSelectionCount(ctx) === 1) {
					this.startHandleDrag(ctx, this.drag.startPoint, pendingHandles[0], pendingShapes);
				} else {
					this.startMultiHandleDrag(ctx, this.drag.startPoint, pendingHandles[0]);
				}
			} else if (pendingShapes.length > 0) {
				this.startMoveDrag(ctx, this.drag.startPoint, pendingShapes);
			} else {
				this.startBoxSelect(ctx, this.drag.startPoint);
			}
			if (this.drag) return;
		}
		if (this.drag.mode === 'box') {
			this.drag.end = point;
			ctx.doc.previewVectorSelectRect = { start: this.drag.start, end: this.drag.end };
			const selection = findHandlesInRect(ctx, this.drag.start, this.drag.end);
			const expanded = expandSelectionBySymmetry(ctx, selection.shapeIds);
			const bounds = getSelectionBounds(expanded.shapes);
			ctx.selection?.setShapes(expanded.ids, bounds || selection.bounds);
			ctx.selection?.setHandles(selection.handles);
			expandHandleSelectionBySymmetry(ctx);
			ctx.api?.editor?.notifyChange?.();
			return;
		}
		if (this.drag.mode === 'handle') {
			this.applyHandleDrag(ctx, point);
		}
		if (this.drag.mode === 'move') {
			this.applyMoveDrag(ctx, point);
		}
		if (this.drag.mode === 'multi-handle') {
			this.applyMultiHandleDrag(ctx, point);
		}
	}

	onPointerUp(ctx) {
		if (!this.drag) return;
		if (this.drag.mode === 'pending') {
			const pendingHandles = this.drag.pendingHandles || [];
			if (pendingHandles.length > 0) {
				const [topHandle] = pendingHandles;
				updateHandleSelection(ctx, [topHandle], { toggle: false });
				expandHandleSelectionBySymmetry(ctx);
				ctx.api?.editor?.notifyChange?.();
			}
			this.drag = null;
			return;
		}
		if (this.drag.mode === 'box') {
			ctx.doc.previewVectorSelectRect = null;
			const selection = findHandlesInRect(ctx, this.drag.start, this.drag.end);
			const expanded = expandSelectionBySymmetry(ctx, selection.shapeIds);
			const bounds = getSelectionBounds(expanded.shapes);
			ctx.selection?.setShapes(expanded.ids, bounds || selection.bounds);
			ctx.selection?.setHandles(selection.handles);
			expandHandleSelectionBySymmetry(ctx);
			ctx.api?.editor?.notifyChange?.();
		}
		if (this.drag.mode === 'handle') {
			ctx.history?.commitBatch();
		}
		if (this.drag.mode === 'move') {
			ctx.history?.commitBatch();
		}
		if (this.drag.mode === 'multi-handle') {
			ctx.history?.commitBatch();
		}
		this.drag = null;
	}

	onDeactivate(ctx) {
		if (ctx?.doc) {
			ctx.doc.previewVectorSelectRect = null;
		}
		this.drag = null;
	}

	startBoxSelect(ctx, point) {
		this.drag = { mode: 'box', start: point, end: point };
		ctx.doc.previewVectorSelectRect = { start: point, end: point };
		ctx.api?.editor?.notifyChange?.();
	}

	startHandleDrag(ctx, point, handle, selectedShapes) {
		const handleShapeIds = handle.groupIds && handle.groupIds.length
			? new Set(handle.groupIds)
			: null;
		const shouldFilter = handle.kind !== 'bounds' && handleShapeIds;
		const startShapes = new Map(
			selectedShapes
				.filter(shape => !shouldFilter || handleShapeIds.has(shape.id))
				.map(shape => [shape.id, cloneShape(shape)])
		);
		const bounds = selectedShapes.length > 1
			? getSelectionBounds(selectedShapes)
			: getShapeBounds(selectedShapes[0]);
		const symmetry = handle.kind === 'line' || handle.kind === 'rect'
			? findSymmetricMatch(ctx, selectedShapes.find(shape => shape.id === handle.shapeId))
			: null;
		if (symmetry && !startShapes.has(symmetry.id)) {
			const symShape = ctx.doc.vectorScene?.shapes.find(shape => shape.id === symmetry.id);
			if (symShape) {
				startShapes.set(symmetry.id, cloneShape(symShape));
			}
		}
		this.drag = {
			mode: 'handle',
			handle,
			startPoint: point,
			startShapes,
			startBounds: bounds,
			symmetry,
			symmetryPairs: buildSymmetryPairs(ctx, selectedShapes)
		};
		ctx.history?.beginBatch('Vector Transform');
	}

	startMoveDrag(ctx, point, selectedShapes, activeHandle = null) {
		const handleShapes = getShapesForHandles(ctx);
		const baseShapes = handleShapes.length > 0 ? handleShapes : selectedShapes;
		const startShapes = new Map(baseShapes.map(shape => [shape.id, cloneShape(shape)]));
		const symmetryPairs = buildSymmetryPairs(ctx, selectedShapes);
		const groupHit = findSelectionGroupHit(ctx, point, selectedShapes);
		const activeShape = activeHandle
			? baseShapes.find(shape => shape.id === activeHandle.shapeId)
			: groupHit || selectedShapes[0];
		const activeSide = activeShape ? getSymmetrySideFromShape(ctx, activeShape) : null;
		this.drag = {
			mode: 'move',
			startPoint: point,
			startShapes,
			symmetryPairs,
			activeSide,
			handleIds: handleShapes.map(shape => shape.id)
		};
		ctx.history?.beginBatch('Vector Move');
	}

	startMultiHandleDrag(ctx, point, activeHandle = null) {
		const handles = Array.isArray(ctx.selection?.handles) ? ctx.selection.handles : [];
		const activeHandles = handles.filter(handle => handle.kind !== 'bounds');
		if (activeHandles.length === 0) return;
		const shapes = ctx.doc.vectorScene?.shapes || [];
		const ids = new Set(activeHandles.map(handle => handle.shapeId));
		const startShapes = new Map(shapes.filter(shape => ids.has(shape.id)).map(shape => [shape.id, cloneShape(shape)]));
		const activeShape = activeHandle
			? shapes.find(shape => shape.id === activeHandle.shapeId)
			: null;
		const activeSide = activeShape ? getSymmetrySideFromShape(ctx, activeShape) : null;
		this.drag = {
			mode: 'multi-handle',
			startPoint: point,
			handles: activeHandles,
			startShapes,
			activeSide,
			symmetryPairs: buildSymmetryPairs(ctx, shapes.filter(shape => ids.has(shape.id))),
			activeHandle
		};
		ctx.history?.beginBatch('Vector Handle Move');
	}

	applyHandleDrag(ctx, point) {
		const drag = this.drag;
		if (!drag || drag.mode !== 'handle') return;
		const shapes = ctx.doc.vectorScene?.shapes || [];
		if (drag.handle.kind === 'line') {
			const shape = shapes.find(s => s.id === drag.handle.shapeId);
			if (!shape) return;
			const start = drag.startShapes.get(shape.id);
			if (!start) return;
			const snapped = snapToTileCenter(point);
			const next = drag.handle.index === 0
				? { a: { x: snapped.x, y: snapped.y }, b: { ...start.b } }
				: { a: { ...start.a }, b: { x: snapped.x, y: snapped.y } };
			ctx.api.updateVectorShape(shape.id, next);
			if (drag.symmetry?.id) {
				const mirrored = mirrorLine(next, ctx);
				if (mirrored) ctx.api.updateVectorShape(drag.symmetry.id, mirrored);
			}
			return;
		}
		if (drag.handle.kind === 'rect') {
			const shape = shapes.find(s => s.id === drag.handle.shapeId);
			if (!shape) return;
			const start = drag.startShapes.get(shape.id);
			if (!start) return;
			const p1 = { x: start.origin.x, y: start.origin.y };
			const p2 = { x: start.origin.x + start.size.width, y: start.origin.y + start.size.height };
			const anchor = getOppositeCorner(p1, p2, drag.handle.index);
			const corner = snapToTileCorner(point);
			const nextRect = normalizeRectFromCorners(anchor, corner);
			ctx.api.updateVectorShape(shape.id, {
				origin: { x: nextRect.x, y: nextRect.y },
				size: { width: nextRect.width, height: nextRect.height }
			});
			if (drag.symmetry?.id) {
				const mirrored = mirrorRect(
					{ origin: { x: nextRect.x, y: nextRect.y }, size: { width: nextRect.width, height: nextRect.height } },
					ctx
				);
				if (mirrored) ctx.api.updateVectorShape(drag.symmetry.id, mirrored);
			}
			return;
		}
		if (drag.handle.kind === 'point') {
			const shape = shapes.find(s => s.id === drag.handle.shapeId);
			if (!shape) return;
			const snapped = snapToTileCenter(point);
			ctx.api.updateVectorShape(shape.id, { p: { x: snapped.x, y: snapped.y } });
			const mirror = findSymmetricMatch(ctx, shape);
			if (mirror) {
				const mirrored = mirrorShape({ p: { x: snapped.x, y: snapped.y }, type: 'point' }, ctx, 'point');
				if (mirrored) ctx.api.updateVectorShape(mirror.id, mirrored);
			}
			return;
		}
		if (drag.handle.kind === 'bounds') {
			const bounds = drag.handle.bounds || drag.startBounds;
			if (!bounds) return;
			const anchor = getOppositeBoundsCorner(bounds, drag.handle.index);
			const startCorner = getBoundsCorner(bounds, drag.handle.index);
			const snapped = snapToTileCorner(point);
			const scaleX = startCorner.x !== anchor.x ? (snapped.x - anchor.x) / (startCorner.x - anchor.x) : 1;
			const scaleY = startCorner.y !== anchor.y ? (snapped.y - anchor.y) / (startCorner.y - anchor.y) : 1;
			const groupIds = drag.handle.groupIds ? new Set(drag.handle.groupIds) : null;
			const processed = new Set();
			drag.startShapes.forEach((startShape, shapeId) => {
				if (processed.has(shapeId)) return;
				if (groupIds && !groupIds.has(shapeId)) return;
				if (startShape.type === 'point') return;
				const next = snapShapeToGrid(
					scaleShapeFromAnchor(startShape, anchor, scaleX, scaleY),
					startShape.type
				);
				if (next) ctx.api.updateVectorShape(shapeId, next);
				processed.add(shapeId);
				const pairId = drag.symmetryPairs?.get(shapeId);
				if (pairId && drag.startShapes.has(pairId)) {
					const mirrored = snapShapeToGrid(mirrorShape(next, ctx, startShape.type), startShape.type);
					if (mirrored) ctx.api.updateVectorShape(pairId, mirrored);
					processed.add(pairId);
				}
			});
		}
	}

	applyMoveDrag(ctx, point) {
		const drag = this.drag;
		if (!drag || drag.mode !== 'move') return;
		const dx = point.x - drag.startPoint.x;
		const dy = point.y - drag.startPoint.y;
		const processed = new Set();
		drag.startShapes.forEach((startShape, shapeId) => {
			if (processed.has(shapeId)) return;
			const pairId = drag.symmetryPairs?.get(shapeId);
			const activeSide = drag.activeSide;
			const side = activeSide ? getSymmetrySideFromShape(ctx, startShape) : null;
			if (!pairId || !activeSide || side === activeSide) {
				const moved = snapShapeToGrid(translateShape(startShape, dx, dy), startShape.type);
				if (moved) ctx.api.updateVectorShape(shapeId, moved);
				processed.add(shapeId);
				if (pairId && drag.startShapes.has(pairId)) {
					const mirrored = snapShapeToGrid(mirrorShape(moved, ctx, startShape.type), startShape.type);
					if (mirrored) ctx.api.updateVectorShape(pairId, mirrored);
					processed.add(pairId);
				}
			}
		});
	}

	applyMultiHandleDrag(ctx, point) {
		const drag = this.drag;
		if (!drag || drag.mode !== 'multi-handle') return;
		const dx = point.x - drag.startPoint.x;
		const dy = point.y - drag.startPoint.y;
		const handlesByShape = new Map();
		drag.handles.forEach((handle) => {
			if (!handlesByShape.has(handle.shapeId)) handlesByShape.set(handle.shapeId, []);
			handlesByShape.get(handle.shapeId).push(handle);
		});
		const processed = new Set();
		handlesByShape.forEach((handles, shapeId) => {
			if (processed.has(shapeId)) return;
			const startShape = drag.startShapes.get(shapeId);
			if (!startShape) return;
			const side = drag.activeSide ? getSymmetrySideFromShape(ctx, startShape) : null;
			if (drag.activeSide && side && side !== drag.activeSide) return;
			const next = applyMultiHandleDeltaToShape(startShape, handles, dx, dy, drag.activeHandle);
			const snapped = snapShapeToGrid(next, startShape.type);
			if (snapped) ctx.api.updateVectorShape(shapeId, snapped);
			processed.add(shapeId);
			const pairId = drag.symmetryPairs?.get(shapeId);
			if (pairId && drag.startShapes.has(pairId)) {
				const mirrored = snapShapeToGrid(mirrorShape(snapped, ctx, startShape.type), startShape.type);
				if (mirrored) ctx.api.updateVectorShape(pairId, mirrored);
				processed.add(pairId);
			}
		});
	}
}

function getSelectedShapes(ctx, shapes) {
	const ids = new Set(ctx.selection?.shapeIds || []);
	return shapes.filter(shape => ids.has(shape.id));
}

function expandSelectionBySymmetry(ctx, ids) {
	const shapes = ctx.doc.vectorScene?.shapes || [];
	const idSet = new Set(ids);
	let changed = false;
	ids.forEach((id) => {
		const shape = shapes.find(entry => entry.id === id);
		if (!shape) return;
		const match = findSymmetricMatch(ctx, shape);
		if (!match || idSet.has(match.id)) return;
		idSet.add(match.id);
		changed = true;
	});
	return {
		changed,
		ids: Array.from(idSet),
		shapes: shapes.filter(shape => idSet.has(shape.id))
	};
}

function findShapeHandleShape(point, shapes) {
	// Pass 1: Points (Highest priority)
	for (let i = shapes.length - 1; i >= 0; i -= 1) {
		const shape = shapes[i];
		if (shape.type === 'point') {
			if (isPointOnPointCross(point, shape)) return shape;
		}
	}
	// Pass 2: Lines & Circles
	for (let i = shapes.length - 1; i >= 0; i -= 1) {
		const shape = shapes[i];
		if (shape.type === 'line') {
			if (isPointOnHandle(point, shape.a) || isPointOnHandle(point, shape.b)) return shape;
			if (isPointNearLine(point, shape)) return shape;
		}
		if (shape.type === 'circle') {
			const handle = { x: shape.center.x + shape.radius, y: shape.center.y };
			if (isPointOnHandle(point, handle)) return shape;
		}
	}
	// Pass 3: Rectangles
	for (let i = shapes.length - 1; i >= 0; i -= 1) {
		const shape = shapes[i];
		if (shape.type === 'rect') {
			const handles = getRectHandles(shape);
			if (handles.some(handle => isPointOnHandle(point, handle))) return shape;
			const bounds = getShapeBounds(shape);
			if (bounds && isPointInBounds(point, bounds)) return shape;
		}
	}
	return null;
}

function findHandlesAtPoint(ctx, point, shapes, selectedShapes) {
	if (!shapes.length) return [];
	const hits = [];
	for (const shape of shapes) {
		if (shape.type === 'line') {
			const handles = [shape.a, shape.b];
			for (let i = 0; i < handles.length; i += 1) {
				if (isPointOnHandle(point, handles[i])) {
					hits.push({ kind: 'line', index: i, shapeId: shape.id, type: shape.type });
				}
			}
		}
		if (shape.type === 'rect') {
			const handles = getRectHandles(shape);
			for (let i = 0; i < handles.length; i += 1) {
				if (isPointOnHandle(point, handles[i])) {
					hits.push({ kind: 'rect', index: i, shapeId: shape.id, type: shape.type });
				}
			}
		}
		if (shape.type === 'point') {
			if (isPointOnPointCross(point, shape)) {
				hits.push({ kind: 'point', index: 0, shapeId: shape.id, type: shape.type });
			}
		}
	}
	const groups = selectedShapes && selectedShapes.length
		? getSelectionGroups(ctx, selectedShapes)
		: [];
	if (groups.length > 1 || (selectedShapes && selectedShapes.length > 1)) {
		for (const group of groups) {
			if (group.length === 1 && group[0].type === 'point') continue;
			const bounds = getSelectionBounds(group);
			if (!bounds) continue;
			const corners = getBoundsHandles(bounds);
			for (let i = 0; i < corners.length; i += 1) {
				if (isPointOnHandle(point, corners[i])) {
					hits.push({ kind: 'bounds', index: i, bounds, groupIds: group.map(shape => shape.id) });
				}
			}
		}
	}
	return hits;
}

function isPointOnHandle(point, handle) {
	const half = HANDLE_SIZE / 2;
	return (
		point.x >= handle.x - half &&
		point.x <= handle.x + half &&
		point.y >= handle.y - half &&
		point.y <= handle.y + half
	);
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

function isPointOnRectEdge(point, shape) {
	const x0 = shape.origin.x;
	const y0 = shape.origin.y;
	const x1 = shape.origin.x + shape.size.width;
	const y1 = shape.origin.y + shape.size.height;
	const strokeWidth = typeof shape.strokeWidth === 'number' ? shape.strokeWidth : 2;
	const threshold = Math.max(1, strokeWidth / 2);
	const onLeft = Math.abs(point.x - x0) <= threshold && point.y >= y0 - threshold && point.y <= y1 + threshold;
	const onRight = Math.abs(point.x - x1) <= threshold && point.y >= y0 - threshold && point.y <= y1 + threshold;
	const onTop = Math.abs(point.y - y0) <= threshold && point.x >= x0 - threshold && point.x <= x1 + threshold;
	const onBottom = Math.abs(point.y - y1) <= threshold && point.x >= x0 - threshold && point.x <= x1 + threshold;
	return onLeft || onRight || onTop || onBottom;
}

function isPointOnPointCross(point, shape) {
	const arm = 6;
	const strokeWidth = typeof shape.strokeWidth === 'number' ? shape.strokeWidth : 4;
	const threshold = Math.max(2, strokeWidth);
	const dx = Math.abs(point.x - shape.p.x);
	const dy = Math.abs(point.y - shape.p.y);
	const onHorizontal = dy <= threshold && dx <= arm + threshold;
	const onVertical = dx <= threshold && dy <= arm + threshold;
	return onHorizontal || onVertical;
}

function updateHandleSelection(ctx, handles, options = {}) {
	const selection = ctx?.selection;
	if (!selection || !Array.isArray(handles) || handles.length === 0) return;
	const next = Array.isArray(selection.handles) ? [...selection.handles] : [];
	const shouldToggle = options.toggle === true;
	handles.forEach((handle) => {
		if (!handle || handle.kind === 'bounds') return;
		const exists = next.findIndex(item =>
			item.shapeId === handle.shapeId &&
			item.kind === handle.kind &&
			item.index === handle.index
		);
		if (exists >= 0) {
			if (shouldToggle) next.splice(exists, 1);
		} else {
			next.push({ shapeId: handle.shapeId, kind: handle.kind, index: handle.index, type: handle.kind });
		}
	});
	selection.setHandles(next);
	const shapes = ctx.doc.vectorScene?.shapes || [];
	const ids = new Set(next.map(handle => handle.shapeId));
	const selectedShapes = shapes.filter(shape => ids.has(shape.id));
	selection.shapeIds = Array.from(ids);
	const hasOnlyPoints = selectedShapes.length > 0 && selectedShapes.every(shape => shape.type === 'point');
	selection.bounds = hasOnlyPoints ? null : getSelectionBounds(selectedShapes);
}

function expandHandleSelectionBySymmetry(ctx) {
	if (!ctx?.doc?.symmetry || ctx.doc.symmetry.mode === 'none') return;
	const handles = Array.isArray(ctx.selection?.handles) ? ctx.selection.handles : [];
	if (handles.length === 0) return;
	const shapes = ctx.doc.vectorScene?.shapes || [];
	const next = [...handles];
	handles.forEach((handle) => {
		if (!handle || handle.kind === 'bounds') return;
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
	const ids = new Set(next.map(handle => handle.shapeId));
	ctx.selection.shapeIds = Array.from(ids);
}

function getHandleSelectionCount(ctx) {
	const handles = Array.isArray(ctx?.selection?.handles) ? ctx.selection.handles : [];
	return handles.filter(handle => handle.kind !== 'bounds').length;
}

function isPointNearLine(point, shape) {
	const strokeWidth = typeof shape.strokeWidth === 'number' ? shape.strokeWidth : 2;
	const threshold = Math.max(1, strokeWidth / 2);
	return distanceToSegment(point, shape.a, shape.b) <= threshold;
}

function distanceToSegment(p, a, b) {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	if (dx === 0 && dy === 0) {
		const px = p.x - a.x;
		const py = p.y - a.y;
		return Math.sqrt(px * px + py * py);
	}
	const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
	const clamped = Math.max(0, Math.min(1, t));
	const proj = { x: a.x + clamped * dx, y: a.y + clamped * dy };
	const px = p.x - proj.x;
	const py = p.y - proj.y;
	return Math.sqrt(px * px + py * py);
}

function isPointInBounds(point, bounds) {
	return (
		point.x >= bounds.minX &&
		point.y >= bounds.minY &&
		point.x <= bounds.maxX &&
		point.y <= bounds.maxY
	);
}

function getSelectionGroups(ctx, shapes) {
	if (!shapes.length) return [];
	if (!ctx?.doc?.symmetry || ctx.doc.symmetry.mode === 'none' || shapes.length <= 1) {
		return [shapes];
	}
	const width = (ctx.doc.meta?.width || 0) * SCALED_TILE_SIZE;
	const height = (ctx.doc.meta?.height || 0) * SCALED_TILE_SIZE;
	const mode = ctx.doc.symmetry.mode;
	const groups = new Map();
	shapes.forEach((shape) => {
		const bounds = getShapeBounds(shape);
		if (!bounds) return;
		const center = {
			x: (bounds.minX + bounds.maxX) / 2,
			y: (bounds.minY + bounds.maxY) / 2
		};
		const side = getSymmetrySide(center, mode, width, height);
		if (!groups.has(side)) groups.set(side, []);
		groups.get(side).push(shape);
	});
	return Array.from(groups.values());
}

function getShapesForHandles(ctx) {
	const handles = Array.isArray(ctx.selection?.handles) ? ctx.selection.handles : [];
	if (handles.length === 0) return [];
	const shapes = ctx.doc.vectorScene?.shapes || [];
	const ids = new Set(handles.map(handle => handle.shapeId));
	return shapes.filter(shape => ids.has(shape.id));
}

function findSelectionGroupHit(ctx, point, shapes) {
	const groups = getSelectionGroups(ctx, shapes);
	for (const group of groups) {
		const bounds = getSelectionBounds(group);
		if (!bounds) continue;
		if (isPointInBounds(point, bounds)) return group[0];
	}
	return null;
}

function getSymmetrySideFromShape(ctx, shape) {
	if (!ctx?.doc?.symmetry || ctx.doc.symmetry.mode === 'none') return null;
	const bounds = getShapeBounds(shape);
	if (!bounds) return null;
	const center = {
		x: (bounds.minX + bounds.maxX) / 2,
		y: (bounds.minY + bounds.maxY) / 2
	};
	const width = (ctx.doc.meta?.width || 0) * SCALED_TILE_SIZE;
	const height = (ctx.doc.meta?.height || 0) * SCALED_TILE_SIZE;
	return getSymmetrySide(center, ctx.doc.symmetry.mode, width, height);
}

function getSymmetrySide(center, mode, width, height) {
	if (mode === 'horizontal') {
		return center.x < width / 2 ? 'a' : 'b';
	}
	if (mode === 'rotational') {
		if (center.y < height / 2) return 'a';
		if (center.y > height / 2) return 'b';
		return center.x <= width / 2 ? 'a' : 'b';
	}
	return 'a';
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

function getShapeBounds(shape) {
	if (!shape) return null;
	if (shape.type === 'line') {
		const minX = Math.min(shape.a.x, shape.b.x);
		const maxX = Math.max(shape.a.x, shape.b.x);
		const minY = Math.min(shape.a.y, shape.b.y);
		const maxY = Math.max(shape.a.y, shape.b.y);
		return { minX, minY, maxX, maxY };
	}
	if (shape.type === 'rect') {
		const minX = shape.origin.x;
		const minY = shape.origin.y;
		const maxX = shape.origin.x + shape.size.width;
		const maxY = shape.origin.y + shape.size.height;
		return { minX, minY, maxX, maxY };
	}
	if (shape.type === 'circle') {
		const minX = shape.center.x - shape.radius;
		const maxX = shape.center.x + shape.radius;
		const minY = shape.center.y - shape.radius;
		const maxY = shape.center.y + shape.radius;
		return { minX, minY, maxX, maxY };
	}
	if (shape.type === 'point') {
		return { minX: shape.p.x, minY: shape.p.y, maxX: shape.p.x, maxY: shape.p.y };
	}
	return null;
}

function getSelectionBounds(shapes) {
	if (!shapes.length) return null;
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	shapes.forEach((shape) => {
		const bounds = getShapeBounds(shape);
		if (!bounds) return;
		minX = Math.min(minX, bounds.minX);
		minY = Math.min(minY, bounds.minY);
		maxX = Math.max(maxX, bounds.maxX);
		maxY = Math.max(maxY, bounds.maxY);
	});
	if (!Number.isFinite(minX)) return null;
	return { minX, minY, maxX, maxY };
}

function getBoundsHandles(bounds) {
	if (!bounds) return [];
	return [
		{ x: bounds.minX, y: bounds.minY },
		{ x: bounds.maxX, y: bounds.minY },
		{ x: bounds.minX, y: bounds.maxY },
		{ x: bounds.maxX, y: bounds.maxY }
	];
}

function getBoundsCorner(bounds, index) {
	const corners = getBoundsHandles(bounds);
	return corners[index] || corners[0];
}

function getOppositeBoundsCorner(bounds, index) {
	if (!bounds) return { x: 0, y: 0 };
	const corners = getBoundsHandles(bounds);
	const opposite = index === 0 ? 3 : index === 1 ? 2 : index === 2 ? 1 : 0;
	return corners[opposite];
}

function getOppositeCorner(p1, p2, index) {
	const corners = [
		{ x: p1.x, y: p1.y },
		{ x: p2.x, y: p1.y },
		{ x: p1.x, y: p2.y },
		{ x: p2.x, y: p2.y }
	];
	const opposite = index === 0 ? 3 : index === 1 ? 2 : index === 2 ? 1 : 0;
	return corners[opposite];
}

function normalizeRectFromCorners(a, b) {
	const minX = Math.min(a.x, b.x);
	const maxX = Math.max(a.x, b.x);
	const minY = Math.min(a.y, b.y);
	const maxY = Math.max(a.y, b.y);
	return {
		x: minX,
		y: minY,
		width: Math.max(1, maxX - minX),
		height: Math.max(1, maxY - minY)
	};
}

function findShapesInRect(ctx, start, end) {
	const shapes = ctx.doc.vectorScene?.shapes || [];
	const minX = Math.min(start.x, end.x);
	const minY = Math.min(start.y, end.y);
	const maxX = Math.max(start.x, end.x);
	const maxY = Math.max(start.y, end.y);
	const ids = [];
	let bounds = null;
	shapes.forEach((shape) => {
		const b = getShapeBounds(shape);
		if (!b) return;
		const intersects = b.maxX >= minX && b.minX <= maxX && b.maxY >= minY && b.minY <= maxY;
		if (!intersects) return;
		ids.push(shape.id);
		bounds = mergeBounds(bounds, b);
	});
	return { ids, bounds };
}

function findHandlesInRect(ctx, start, end) {
	const shapes = ctx.doc.vectorScene?.shapes || [];
	const minX = Math.min(start.x, end.x);
	const minY = Math.min(start.y, end.y);
	const maxX = Math.max(start.x, end.x);
	const maxY = Math.max(start.y, end.y);
	const handles = [];
	const shapeIds = new Set();
	let bounds = null;
	shapes.forEach((shape) => {
		const shapeHandles = getShapeHandles(shape);
		shapeHandles.forEach((handle) => {
			if (!isPointInRect(handle.point, minX, minY, maxX, maxY)) return;
			handles.push(handle.meta);
			shapeIds.add(handle.meta.shapeId);
			const shapeBounds = getShapeBounds(shape);
			if (shapeBounds) bounds = mergeBounds(bounds, shapeBounds);
		});
	});
	return { handles, shapeIds: Array.from(shapeIds), bounds };
}

function mergeBounds(a, b) {
	if (!a) return { ...b };
	return {
		minX: Math.min(a.minX, b.minX),
		minY: Math.min(a.minY, b.minY),
		maxX: Math.max(a.maxX, b.maxX),
		maxY: Math.max(a.maxY, b.maxY)
	};
}

function scaleShapeFromAnchor(shape, anchor, scaleX, scaleY) {
	if (!shape) return null;
	if (shape.type === 'line') {
		return {
			a: scalePoint(shape.a, anchor, scaleX, scaleY),
			b: scalePoint(shape.b, anchor, scaleX, scaleY)
		};
	}
	if (shape.type === 'rect') {
		const p1 = { x: shape.origin.x, y: shape.origin.y };
		const p2 = { x: shape.origin.x + shape.size.width, y: shape.origin.y + shape.size.height };
		const s1 = scalePoint(p1, anchor, scaleX, scaleY);
		const s2 = scalePoint(p2, anchor, scaleX, scaleY);
		const next = normalizeRectFromCorners(s1, s2);
		return {
			origin: { x: next.x, y: next.y },
			size: { width: next.width, height: next.height }
		};
	}
	if (shape.type === 'circle') {
		const center = scalePoint(shape.center, anchor, scaleX, scaleY);
		const scale = (Math.abs(scaleX) + Math.abs(scaleY)) / 2 || 1;
		return { center, radius: Math.max(1, shape.radius * scale) };
	}
	if (shape.type === 'point') {
		return { p: scalePoint(shape.p, anchor, scaleX, scaleY) };
	}
	return null;
}

function scalePoint(point, anchor, scaleX, scaleY) {
	return {
		x: anchor.x + (point.x - anchor.x) * scaleX,
		y: anchor.y + (point.y - anchor.y) * scaleY
	};
}

function snapShapeToGrid(shape, shapeType) {
	if (!shape) return shape;
	const type = shapeType || shape.type;
	if (type === 'line') {
		return {
			a: snapToTileCenter(shape.a),
			b: snapToTileCenter(shape.b)
		};
	}
	if (type === 'rect') {
		const p1 = snapToTileCorner(shape.origin);
		const p2 = snapToTileCorner({
			x: shape.origin.x + shape.size.width,
			y: shape.origin.y + shape.size.height
		});
		const next = normalizeRectFromCorners(p1, p2);
		return {
			origin: { x: next.x, y: next.y },
			size: { width: next.width, height: next.height }
		};
	}
	if (type === 'circle') {
		return { center: snapToTileCenter(shape.center), radius: shape.radius };
	}
	if (type === 'point') {
		return { p: snapToTileCenter(shape.p) };
	}
	return shape;
}

function applyMultiHandleDeltaToShape(shape, handles, dx, dy, activeHandle) {
	if (!shape) return shape;
	const type = shape.type;
	if (type === 'line') {
		const moveA = handles.some(handle => handle.index === 0);
		const moveB = handles.some(handle => handle.index === 1);
		return {
			a: moveA ? { x: shape.a.x + dx, y: shape.a.y + dy } : { ...shape.a },
			b: moveB ? { x: shape.b.x + dx, y: shape.b.y + dy } : { ...shape.b }
		};
	}
	if (type === 'rect') {
		const primaryHandle = activeHandle && activeHandle.shapeId === shape.id
			? activeHandle
			: handles[0];
		const p1 = { x: shape.origin.x, y: shape.origin.y };
		const p2 = { x: shape.origin.x + shape.size.width, y: shape.origin.y + shape.size.height };
		const anchor = getOppositeCorner(p1, p2, primaryHandle.index);
		const corners = getRectHandles(shape);
		const startCorner = corners[primaryHandle.index] || corners[0];
		const movedCorner = snapToTileCorner({ x: startCorner.x + dx, y: startCorner.y + dy });
		const next = normalizeRectFromCorners(anchor, movedCorner);
		return {
			origin: { x: next.x, y: next.y },
			size: { width: next.width, height: next.height }
		};
	}
	if (type === 'circle') {
		const handle = handles[0];
		const center = { ...shape.center };
		const handlePoint = { x: center.x + shape.radius + dx, y: center.y + dy };
		const radius = Math.max(1, Math.hypot(handlePoint.x - center.x, handlePoint.y - center.y));
		return { center, radius };
	}
	if (type === 'point') {
		return { p: { x: shape.p.x + dx, y: shape.p.y + dy } };
	}
	return shape;
}

function translateShape(shape, dx, dy) {
	if (!shape) return shape;
	if (shape.type === 'line') {
		return {
			a: { x: shape.a.x + dx, y: shape.a.y + dy },
			b: { x: shape.b.x + dx, y: shape.b.y + dy }
		};
	}
	if (shape.type === 'rect') {
		return {
			origin: { x: shape.origin.x + dx, y: shape.origin.y + dy },
			size: { width: shape.size.width, height: shape.size.height }
		};
	}
	if (shape.type === 'circle') {
		return {
			center: { x: shape.center.x + dx, y: shape.center.y + dy },
			radius: shape.radius
		};
	}
	if (shape.type === 'point') {
		return { p: { x: shape.p.x + dx, y: shape.p.y + dy } };
	}
	return shape;
}

function buildSymmetryPairs(ctx, shapes) {
	const pairs = new Map();
	const seen = new Set();
	shapes.forEach((shape) => {
		if (!shape || seen.has(shape.id)) return;
		const match = findSymmetricMatch(ctx, shape);
		if (!match) return;
		pairs.set(shape.id, match.id);
		pairs.set(match.id, shape.id);
		seen.add(shape.id);
		seen.add(match.id);
	});
	return pairs;
}

function mirrorShape(shape, ctx, shapeType) {
	if (!shape) return null;
	const type = shapeType || shape.type;
	if (type === 'line') return mirrorLine(shape, ctx);
	if (type === 'rect') return mirrorRect(shape, ctx);
	if (type === 'circle') {
		const width = (ctx.doc.meta?.width || 0) * SCALED_TILE_SIZE;
		const height = (ctx.doc.meta?.height || 0) * SCALED_TILE_SIZE;
		const mode = ctx.doc.symmetry?.mode;
		if (!mode || mode === 'none') return shape;
		return { center: mirrorPoint(shape.center, width, height, mode), radius: shape.radius };
	}
	if (type === 'point') {
		const width = (ctx.doc.meta?.width || 0) * SCALED_TILE_SIZE;
		const height = (ctx.doc.meta?.height || 0) * SCALED_TILE_SIZE;
		const mode = ctx.doc.symmetry?.mode;
		if (!mode || mode === 'none') return shape;
		return { p: mirrorPoint(shape.p, width, height, mode) };
	}
	return shape;
}

function mirrorLine(line, ctx) {
	const width = (ctx.doc.meta?.width || 0) * SCALED_TILE_SIZE;
	const height = (ctx.doc.meta?.height || 0) * SCALED_TILE_SIZE;
	const mode = ctx.doc.symmetry?.mode;
	if (!mode || mode === 'none') return null;
	return {
		a: mirrorPoint(line.a, width, height, mode),
		b: mirrorPoint(line.b, width, height, mode)
	};
}

function mirrorRect(rect, ctx) {
	const width = (ctx.doc.meta?.width || 0) * SCALED_TILE_SIZE;
	const height = (ctx.doc.meta?.height || 0) * SCALED_TILE_SIZE;
	const mode = ctx.doc.symmetry?.mode;
	if (!mode || mode === 'none') return null;
	const mirrored = mirrorRectShape(rect, width, height, mode);
	if (!mirrored) return null;
	return {
		origin: { ...mirrored.origin },
		size: { ...mirrored.size }
	};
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

function snapToTileCenter(point) {
	const size = SCALED_TILE_SIZE;
	return {
		x: Math.floor(point.x / size) * size + size / 2,
		y: Math.floor(point.y / size) * size + size / 2
	};
}

function snapToTileCorner(point) {
	const size = SCALED_TILE_SIZE;
	return {
		x: Math.round(point.x / size) * size,
		y: Math.round(point.y / size) * size
	};
}

function cloneShape(shape) {
	return JSON.parse(JSON.stringify(shape));
}

function isPointInRect(point, minX, minY, maxX, maxY) {
	return point.x >= minX && point.x <= maxX && point.y >= minY && point.y <= maxY;
}

function getShapeHandles(shape) {
	const handles = [];
	if (!shape) return handles;
	if (shape.type === 'line') {
		handles.push({ point: shape.a, meta: { shapeId: shape.id, kind: 'line', index: 0, type: 'line' } });
		handles.push({ point: shape.b, meta: { shapeId: shape.id, kind: 'line', index: 1, type: 'line' } });
	}
	if (shape.type === 'rect') {
		const corners = getRectHandles(shape);
		corners.forEach((point, index) => {
			handles.push({ point, meta: { shapeId: shape.id, kind: 'rect', index, type: 'rect' } });
		});
	}
	if (shape.type === 'circle') {
		const point = { x: shape.center.x + shape.radius, y: shape.center.y };
		handles.push({ point, meta: { shapeId: shape.id, kind: 'circle', index: 0, type: 'circle' } });
	}
	if (shape.type === 'point') {
		handles.push({ point: shape.p, meta: { shapeId: shape.id, kind: 'point', index: 0, type: 'point' } });
	}
	return handles;
}

function getSymmetricHandle(handle, shape, matchShape, ctx) {
	if (!handle || !shape || !matchShape) return null;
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

export default VectorEditTool;
