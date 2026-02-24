import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import VectorRenderer from '@/vector/VectorRenderer.jsx';
import LogicRenderer from '@/render/LogicRenderer.jsx';
import { TILE_COORDINATES, TILE_IDS } from '@/model/SETTINGS.js';
import { computeQuadrants, isWall } from '@/model/wallRendering.js';
import {
	getTileCanvas,
	getScaledSpriteCanvas,
	subscribeToTileAssetLoads,
	SCALED_TILE_SIZE,
	EDI_SCALE
} from '@/render/tileCanvasCache.js';
import { getSymmetryTile, isFlooringTile } from '@/model/tileRules.js';

const TILE_SIZE = SCALED_TILE_SIZE;
const CURSOR_GROW = 2 * EDI_SCALE;

function getTilesLayerTile(doc, x, y) {
	const manualVisible = doc.layerVisibility?.manual !== false;
	const autoVisible = doc.layerVisibility?.auto !== false;
	const manual = manualVisible ? doc.manualGrid.get(x, y) : TILE_IDS.BACKGROUND;
	const auto = autoVisible ? doc.autoGrid.get(x, y) : TILE_IDS.BACKGROUND;
	if (manual && manual !== TILE_IDS.BACKGROUND) return manual;
	if (auto && auto !== TILE_IDS.BACKGROUND) return auto;
	return TILE_IDS.BACKGROUND;
}

const MapView = forwardRef(function MapView({ doc, version, onToolPointer, brushSize = 1, activeToolId }, ref) {
	const canvasRef = useRef(null);
	const previewCanvasRef = useRef(null);
	const stageRef = useRef(null);
	const [view, setView] = useState({
		zoom: 1,
		offsetX: 0,
		offsetY: 0,
		panning: false,
		panStart: { x: 0, y: 0 },
		panOrigin: { x: 0, y: 0 }
	});
	const cursorLayerRef = useRef(null);
	const lastHoverRef = useRef(null);
	const rafScheduledRef = useRef(false);
	const viewRef = useRef(view);
	const cursorNodesRef = useRef([]);
	const [renderKey, setRenderKey] = useState(0);
	const size = useMemo(() => ({
		width: doc.meta.width * TILE_SIZE,
		height: doc.meta.height * TILE_SIZE
	}), [doc.meta.width, doc.meta.height]);

	useImperativeHandle(ref, () => ({
		zoomToFit() {
			const stage = stageRef.current;
			if (!stage) return;
			const rect = stage.getBoundingClientRect();
			if (!rect.width || !rect.height) return;
			const fitScale = Math.min(rect.width / size.width, rect.height / size.height);
			const nextZoom = clampZoom(fitScale * EDI_SCALE);
			const appliedScale = nextZoom / EDI_SCALE;
			const offsetX = (rect.width - size.width * appliedScale) / 2;
			const offsetY = (rect.height - size.height * appliedScale) / 2;
			setView(prev => ({
				...prev,
				zoom: nextZoom,
				offsetX,
				offsetY
			}));
		}
	}), [size]);

	useEffect(() => {
		const handleLoad = () => setRenderKey(value => value + 1);
		const unsubscribe = subscribeToTileAssetLoads(handleLoad);
		return () => unsubscribe();
	}, []);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		canvas.width = size.width;
		canvas.height = size.height;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		const drawFloorLayer = () => {
			for (let y = 0; y < doc.meta.height; y++) {
				for (let x = 0; x < doc.meta.width; x++) {
					const tileId = doc.floorGrid.get(x, y) ?? TILE_IDS.BACKGROUND;
					const tileCanvas = getTileCanvas(tileId, TILE_SIZE);
					if (!tileCanvas) continue;
					ctx.drawImage(tileCanvas, x * TILE_SIZE, y * TILE_SIZE);
				}
			}
		};

		const drawTilesLayer = () => {
			const spriteCanvas = getScaledSpriteCanvas();
			const spriteReady = !!spriteCanvas;
			for (let y = 0; y < doc.meta.height; y++) {
				for (let x = 0; x < doc.meta.width; x++) {
					const tileId = getTilesLayerTile(doc, x, y);
					if (tileId === TILE_IDS.BACKGROUND) continue;
					if (isWall(tileId) && spriteReady) {
						const floorCoord = TILE_COORDINATES[TILE_IDS.FLOOR];
						if (floorCoord) {
							ctx.drawImage(
								spriteCanvas,
								floorCoord.x * TILE_SIZE,
								floorCoord.y * TILE_SIZE,
								TILE_SIZE,
								TILE_SIZE,
								x * TILE_SIZE,
								y * TILE_SIZE,
								TILE_SIZE,
								TILE_SIZE
							);
						}
						const grid = { get: (gx, gy) => getTilesLayerTile(doc, gx, gy) };
						const quadrants = computeQuadrants(grid, x, y, tileId, false);
						quadrants.forEach((quad, idx) => {
							if (!quad) return;
							const qx = x * TILE_SIZE + (idx === 0 || idx === 1 ? TILE_SIZE / 2 : 0);
							const qy = y * TILE_SIZE + (idx === 1 || idx === 2 ? TILE_SIZE / 2 : 0);
							ctx.drawImage(
								spriteCanvas,
								quad.coords[0] * TILE_SIZE,
								quad.coords[1] * TILE_SIZE,
								TILE_SIZE / 2,
								TILE_SIZE / 2,
								qx,
								qy,
								TILE_SIZE / 2,
								TILE_SIZE / 2
							);
						});
						continue;
					}
					if (!spriteReady) continue;
					const tileCanvas = getTileCanvas(tileId, TILE_SIZE);
					if (!tileCanvas) continue;
					ctx.drawImage(tileCanvas, x * TILE_SIZE, y * TILE_SIZE);
				}
			}
		};

		const draw = () => {
			ctx.clearRect(0, 0, size.width, size.height);
			const floorVisible = doc.layerVisibility?.floor !== false;
			const tilesVisible = doc.layerVisibility?.manual !== false || doc.layerVisibility?.auto !== false;
			if (floorVisible) {
				drawFloorLayer();
			}
			if (tilesVisible) {
				const tilesAlpha = isFlooringTile(doc.currentTileId) ? 0.45 : 1;
				ctx.save();
				ctx.globalAlpha = tilesAlpha;
				drawTilesLayer();
				ctx.restore();
			}
			// grid overlay removed
		};
		draw();
	}, [doc, size, version, renderKey]);


	useEffect(() => {
		const canvas = previewCanvasRef.current;
		if (!canvas) return;
		canvas.width = size.width;
		canvas.height = size.height;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		ctx.clearRect(0, 0, size.width, size.height);
		const spriteReady = !!getScaledSpriteCanvas();
		const previewLine = doc.previewLine;
		const previewRect = doc.previewRect;
		const previewFill = doc.previewFill;
		if (!previewLine && !previewRect && !previewFill) return;
		const hasFillPreview = Boolean(previewFill?.points?.length);
		const points = hasFillPreview
			? []
			: (previewLine
				? getLinePoints(previewLine.start.x, previewLine.start.y, previewLine.end.x, previewLine.end.y)
				: (previewRect?.filled
					? getRectFillPoints(previewRect.start.x, previewRect.start.y, previewRect.end.x, previewRect.end.y)
					: getRectOutlinePoints(previewRect.start.x, previewRect.start.y, previewRect.end.x, previewRect.end.y)));
		const tileId = previewLine ? previewLine.tileId : previewRect?.tileId;
		const visited = new Set();
		ctx.save();
		ctx.globalAlpha = 0.55;
		if (hasFillPreview) {
			previewFill.points.forEach((point) => {
				const key = `${point.x},${point.y}`;
				if (visited.has(key)) return;
				visited.add(key);
				if (point.x < 0 || point.y < 0 || point.x >= doc.meta.width || point.y >= doc.meta.height) return;
				if (!spriteReady) return;
				const tileCanvas = getTileCanvas(point.tileId, TILE_SIZE);
				if (!tileCanvas) return;
				ctx.drawImage(tileCanvas, point.x * TILE_SIZE, point.y * TILE_SIZE);
			});
		} else {
			points.forEach((point) => {
				const symPoints = doc.symmetry.applyToPoint(point, doc.meta.width, doc.meta.height);
				symPoints.forEach((symPoint) => {
					const key = `${symPoint.x},${symPoint.y}`;
					if (visited.has(key)) return;
					visited.add(key);
					if (symPoint.x < 0 || symPoint.y < 0 || symPoint.x >= doc.meta.width || symPoint.y >= doc.meta.height) return;
					const fillTile = symPoint.x === point.x && symPoint.y === point.y
						? tileId
						: getSymmetryTile(tileId, doc.symmetry?.mode);
					if (!spriteReady) return;
					const tileCanvas = getTileCanvas(fillTile, TILE_SIZE);
					if (!tileCanvas) return;
					ctx.drawImage(tileCanvas, symPoint.x * TILE_SIZE, symPoint.y * TILE_SIZE);
				});
			});
		}
		ctx.restore();
	}, [doc, size, version, renderKey]);

	function clampZoom(next) {
		return Math.min(4, Math.max(0.25, next));
	}

	function handleWheel(event) {
		const delta = Math.sign(event.deltaY);
		const zoomFactor = delta > 0 ? 0.9 : 1.1;
		const rect = stageRef.current.getBoundingClientRect();
		const cursorX = event.clientX - rect.left;
		const cursorY = event.clientY - rect.top;
		setView(prev => {
			const nextZoom = clampZoom(prev.zoom * zoomFactor);
			const scale = nextZoom / prev.zoom;
			const nextOffsetX = cursorX - (cursorX - prev.offsetX) * scale;
			const nextOffsetY = cursorY - (cursorY - prev.offsetY) * scale;
			return { ...prev, zoom: nextZoom, offsetX: nextOffsetX, offsetY: nextOffsetY };
		});
	}

	function handlePointerDown(event) {
		if (event.button !== 1) return;
		event.preventDefault();
		setView(prev => ({
			...prev,
			panning: true,
			panStart: { x: event.clientX, y: event.clientY },
			panOrigin: { x: prev.offsetX, y: prev.offsetY }
		}));
	}

	function emitToolPointer(kind, event) {
		if (!onToolPointer || event.button === 1) return;
		const canvas = canvasRef.current;
		if (!canvas) return;
		const pointer = computePointer(event);
		if (!pointer) return;
		scheduleCursor(pointer.inBounds ? { x: pointer.edgeTileX, y: pointer.edgeTileY } : null);
		onToolPointer({
			kind,
			clientX: event.clientX,
			clientY: event.clientY,
			localX: pointer.localX,
			localY: pointer.localY,
			tileX: pointer.tileX,
			tileY: pointer.tileY,
			button: event.button,
			buttons: event.buttons
		});
		updateVectorCursor(event);
	}

	function updateCursorFromEvent(event) {
		const pointer = computePointer(event);
		if (!pointer) return;
		scheduleCursor(pointer.inBounds ? { x: pointer.edgeTileX, y: pointer.edgeTileY } : null);
		updateVectorCursor(event);
	}

	function computePointer(event) {
		const canvas = canvasRef.current;
		if (!canvas) return null;
		const rect = canvas.getBoundingClientRect();
		const scaleX = rect.width / size.width;
		const scaleY = rect.height / size.height;
		const localX = (event.clientX - rect.left) / scaleX;
		const localY = (event.clientY - rect.top) / scaleY;
		const tileX = Math.floor(localX / TILE_SIZE);
		const tileY = Math.floor(localY / TILE_SIZE);
		const edgeTileX = localX < 0 ? -1 : tileX;
		const edgeTileY = localY < 0 ? -1 : tileY;
		const offset = brushSize === 3 ? 1 : 0;
		const brushRect = {
			x: edgeTileX - offset,
			y: edgeTileY - offset,
			width: brushSize,
			height: brushSize
		};
		const clippedX = Math.max(0, brushRect.x);
		const clippedY = Math.max(0, brushRect.y);
		const clippedW = Math.min(doc.meta.width, brushRect.x + brushRect.width) - clippedX;
		const clippedH = Math.min(doc.meta.height, brushRect.y + brushRect.height) - clippedY;
		const inBounds = clippedW > 0 && clippedH > 0;
		return {
			localX,
			localY,
			tileX,
			tileY,
			edgeTileX,
			edgeTileY,
			inBounds
		};
	}

	function scheduleCursor(next) {
		const current = lastHoverRef.current;
		if (current?.x === next?.x && current?.y === next?.y) return;
		lastHoverRef.current = next;
		if (rafScheduledRef.current) return;
		rafScheduledRef.current = true;
		requestAnimationFrame(() => {
			rafScheduledRef.current = false;
			updateCursor(lastHoverRef.current);
		});
	}

	function updateCursor(point) {
		const layer = cursorLayerRef.current;
		if (!layer) return;
		if (!point) {
			cursorNodesRef.current.forEach((node) => {
				node.style.display = 'none';
			});
			return;
		}
		const points = getSymmetryPoints(point, brushSize);
		const nodes = cursorNodesRef.current;
		while (nodes.length < points.length) {
			const el = document.createElement('div');
			el.className = 'tile-cursor';
			layer.appendChild(el);
			nodes.push(el);
		}
		nodes.forEach((node, index) => {
			if (index >= points.length) {
				node.style.display = 'none';
				return;
			}
			const entry = points[index];
			node.style.display = '';
			node.style.left = `${entry.x * TILE_SIZE}px`;
			node.style.top = `${entry.y * TILE_SIZE}px`;
			node.style.width = `${TILE_SIZE * brushSize + CURSOR_GROW}px`;
			node.style.height = `${TILE_SIZE * brushSize + CURSOR_GROW}px`;
			node.style.borderWidth = `${2 * EDI_SCALE}px`;
		});
	}

	function updateVectorCursor(event) {
		const stage = stageRef.current;
		if (!stage) return;
		if (activeToolId !== 'builtin.vector.edit') {
			stage.style.cursor = '';
			return;
		}
		const pointer = computePointer(event);
		if (!pointer) return;
		const localPoint = { x: pointer.localX, y: pointer.localY };
		const selection = doc.selection;
		const selectedIds = new Set(selection?.shapeIds || []);
		const shapes = doc.vectorScene?.shapes || [];
		const selectedShapes = shapes.filter(shape => selectedIds.has(shape.id));
		const hover = getVectorHoverKind(localPoint, selectedShapes, doc.symmetry?.mode, size);
		if (event.buttons === 1) {
			stage.style.cursor = hover === 'move' ? 'grabbing' : hover;
			return;
		}
		stage.style.cursor = hover;
	}

	function getSymmetryPoints(point, size) {
		if (!point) return [];
		const offset = size === 3 ? 1 : 0;
		const points = doc.symmetry.applyToPoint(point, doc.meta.width, doc.meta.height)
			.map((entry) => ({ x: entry.x - offset, y: entry.y - offset }));
		const seen = new Set();
		return points.filter((entry) => {
			const clippedX = Math.max(0, entry.x);
			const clippedY = Math.max(0, entry.y);
			const clippedW = Math.min(doc.meta.width, entry.x + size) - clippedX;
			const clippedH = Math.min(doc.meta.height, entry.y + size) - clippedY;
			if (clippedW <= 0 || clippedH <= 0) return false;
			const key = `${entry.x},${entry.y}`;
			if (seen.has(key)) return false;
			seen.add(key);
			return true;
		});
	}

	function handlePointerMove(event) {
		if (!view.panning) return;
		event.preventDefault();
		const dx = event.clientX - view.panStart.x;
		const dy = event.clientY - view.panStart.y;
		setView(prev => ({
			...prev,
			offsetX: prev.panOrigin.x + dx,
			offsetY: prev.panOrigin.y + dy
		}));
	}

	function handlePointerUp() {
		if (!view.panning) return;
		setView(prev => ({ ...prev, panning: false }));
	}

	useEffect(() => {
		viewRef.current = view;
	}, [view]);

	useEffect(() => {
		const stage = stageRef.current;
		if (!stage) return;
		const onWheel = (event) => {
			event.preventDefault();
			handleWheel(event);
		};
		stage.addEventListener('wheel', onWheel, { passive: false });
		const onRaw = (event) => {
			const currentView = viewRef.current;
			if (currentView?.panning) return;
			if (event.buttons) return;
			updateCursorFromEvent(event);
		};
		stage.addEventListener('pointerrawupdate', onRaw);
		return () => {
			stage.removeEventListener('wheel', onWheel);
			stage.removeEventListener('pointerrawupdate', onRaw);
		};
	}, [brushSize, doc.meta.height, doc.meta.width, doc.symmetry?.mode, size.height, size.width, activeToolId]);

	useEffect(() => {
		if (!lastHoverRef.current) return;
		updateCursor(lastHoverRef.current);
	}, [brushSize, doc.symmetry?.mode, doc.meta.height, doc.meta.width]);

	return (
		<div
			ref={stageRef}
			className="map-stage"
			onPointerDown={(event) => {
				if (event.button === 1) {
					handlePointerDown(event);
				} else {
					emitToolPointer('pointerdown', event);
				}
			}}
			onPointerMove={(event) => {
				if (view.panning) {
					handlePointerMove(event);
				} else {
					emitToolPointer('pointermove', event);
				}
			}}
			onPointerUp={(event) => {
				if (view.panning) {
					handlePointerUp(event);
				} else {
					emitToolPointer('pointerup', event);
				}
			}}
			onPointerLeave={(event) => {
				if (view.panning) {
					handlePointerUp(event);
				} else {
					scheduleCursor(null);
					emitToolPointer('pointerup', event);
				}
			}}
		>
			<div
				className="map-transform"
				style={{
					transform: `translate(${view.offsetX}px, ${view.offsetY}px) scale(${view.zoom / EDI_SCALE})`,
					width: `${size.width}px`,
					height: `${size.height}px`
				}}
			>
				<canvas ref={canvasRef} className="map-canvas" />
				<canvas ref={previewCanvasRef} className="map-preview" />
				<svg
					className="map-svg"
					width={size.width}
					height={size.height}
					style={{ display: doc.layerVisibility?.vector === false ? 'none' : 'block' }}
				>
					<VectorRenderer
						vectorScene={doc.vectorScene}
						selection={doc.selection}
						symmetryMode={doc.symmetry?.mode}
						mapSize={size}
					/>
					<LogicRenderer doc={doc} activeToolId={activeToolId} />
					{getVectorSelectPreviewRect(doc.previewVectorSelectRect).map((rect, idx) => (
						<rect
							key={`vector-select-preview-${idx}`}
							x={rect.x}
							y={rect.y}
							width={rect.width}
							height={rect.height}
							fill="rgba(80,160,255,0.1)"
							stroke="rgba(80,160,255,0.6)"
							strokeWidth={1}
							strokeDasharray="4 3"
						/>
					))}
					{doc.selection?.type === 'tiles' && doc.selection?.bounds && (
						doc.symmetry.applyToRect(doc.selection.bounds, doc.meta.width, doc.meta.height).map((rect, idx) => (
							<rect
								key={`tile-selection-rect-${idx}`}
								x={rect.x * TILE_SIZE}
								y={rect.y * TILE_SIZE}
								width={rect.width * TILE_SIZE}
								height={rect.height * TILE_SIZE}
								fill="rgba(255,255,255,0.1)"
								stroke="rgba(255,255,255,0.9)"
								strokeWidth={2}
								strokeDasharray="6 4"
							/>
						))
					)}
					{(() => {
						const hoveredId = doc.suggestions.hoveredId;
						if (!hoveredId) return null;
						const item = doc.suggestions.items.find(it => it.id === hoveredId);
						const rect = item?.tileRect;
						if (!rect) return null;
						return (
							<rect
								key="suggestion-highlight"
								x={rect.x * TILE_SIZE}
								y={rect.y * TILE_SIZE}
								width={rect.width * TILE_SIZE}
								height={rect.height * TILE_SIZE}
								fill="rgba(50, 255, 50, 0.15)"
								stroke="rgba(50, 255, 50, 0.8)"
								strokeWidth={3 * EDI_SCALE}
								strokeDasharray={`${6 * EDI_SCALE} ${4 * EDI_SCALE}`}
								style={{ pointerEvents: 'none' }}
							/>
						);
					})()}
					{getVectorRectPreviewRects(doc.previewVectorRect, doc.symmetry?.mode, doc.meta, TILE_SIZE).map(
						(rect, idx) => (
							<rect
								key={`vector-rect-preview-${idx}`}
								x={rect.origin.x + rect.strokeInset}
								y={rect.origin.y + rect.strokeInset}
								width={rect.size.width - rect.strokeInset * 2}
								height={rect.size.height - rect.strokeInset * 2}
								fill="rgba(255,255,255,0.25)"
								stroke="rgba(255,255,255,0.6)"
								strokeWidth={rect.strokeWidth}
								strokeDasharray="6 4"
							/>
						)
					)}
					{getVectorLinePreviewSegments(doc.previewVectorLine, doc.symmetry?.mode, size).map(
						(segment, idx) => (
							<line
								key={`vector-preview-${idx}`}
								x1={segment.start.x}
								y1={segment.start.y}
								x2={segment.end.x}
								y2={segment.end.y}
								stroke="rgba(255,255,255,0.6)"
								strokeWidth={TILE_SIZE / 5}
								strokeDasharray="6 4"
							/>
						)
					)}
				</svg>
				<div ref={cursorLayerRef} className="map-cursor-layer" />
			</div>
		</div>
	);
});

export default MapView;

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

function getVectorHoverKind(point, selectedShapes, symmetryMode, mapSize) {
	if (!selectedShapes.length) return 'crosshair';
	const handle = findVectorHandle(point, selectedShapes, symmetryMode, mapSize);
	if (handle) return handle;
	const groups = getSelectionGroups(selectedShapes, symmetryMode, mapSize);
	for (const group of groups) {
		if (group.length === 1 && group[0].type === 'point') continue;
		const bounds = getSelectionBounds(group);
		if (bounds && isPointInBounds(point, bounds)) return 'move';
	}
	if (selectedShapes.some(shape => hitTestShape(point, shape))) return 'move';
	return 'crosshair';
}

function findVectorHandle(point, selectedShapes, symmetryMode, mapSize) {
	for (const shape of selectedShapes) {
		if (shape.type === 'line') {
			const handles = [shape.a, shape.b];
			for (const handle of handles) {
				if (isPointOnHandle(point, handle)) return 'crosshair';
			}
		}
		if (shape.type === 'point') {
			if (isPointOnPointCross(point, shape)) return 'move';
		}
		if (shape.type === 'rect') {
			const handles = getRectHandles(shape);
			for (const handle of handles) {
				if (isPointOnHandle(point, handle)) {
					return getHandleCursor(handle, getShapeBounds(shape));
				}
			}
		}
	}
	const groups = getSelectionGroups(selectedShapes, symmetryMode, mapSize);
	for (const group of groups) {
		const bounds = getSelectionBounds(group);
		if (!bounds) continue;
		const handles = getBoundsHandles(bounds);
		for (const handle of handles) {
			if (isPointOnHandle(point, handle)) {
				return getHandleCursor(handle, bounds);
			}
		}
	}
	return null;
}

function getHandleCursor(handle, bounds) {
	if (!bounds) return 'nwse-resize';
	const left = Math.abs(handle.x - bounds.minX) < 0.001;
	const right = Math.abs(handle.x - bounds.maxX) < 0.001;
	const top = Math.abs(handle.y - bounds.minY) < 0.001;
	const bottom = Math.abs(handle.y - bounds.maxY) < 0.001;
	if ((left && top) || (right && bottom)) return 'nwse-resize';
	if ((right && top) || (left && bottom)) return 'nesw-resize';
	return 'nwse-resize';
}

function isPointOnHandle(point, handle) {
	const half = 6 / 2;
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

function getSelectionGroups(shapes, symmetryMode, mapSize) {
	if (!shapes.length) return [];
	if (!symmetryMode || symmetryMode === 'none' || shapes.length <= 1) {
		return [shapes];
	}
	const width = mapSize?.width || 0;
	const height = mapSize?.height || 0;
	const groups = new Map();
	shapes.forEach((shape) => {
		const bounds = getShapeBounds(shape);
		if (!bounds) return;
		const center = {
			x: (bounds.minX + bounds.maxX) / 2,
			y: (bounds.minY + bounds.maxY) / 2
		};
		const side = getSymmetrySide(center, symmetryMode, width, height);
		if (!groups.has(side)) groups.set(side, []);
		groups.get(side).push(shape);
	});
	return Array.from(groups.values());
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

function getBoundsHandles(bounds) {
	if (!bounds) return [];
	return [
		{ x: bounds.minX, y: bounds.minY },
		{ x: bounds.maxX, y: bounds.minY },
		{ x: bounds.minX, y: bounds.maxY },
		{ x: bounds.maxX, y: bounds.maxY }
	];
}

function isPointInBounds(point, bounds) {
	return (
		point.x >= bounds.minX &&
		point.y >= bounds.minY &&
		point.x <= bounds.maxX &&
		point.y <= bounds.maxY
	);
}

function hitTestShape(point, shape) {
	if (!shape || !point) return false;
	if (shape.type === 'line') {
		return distanceToSegment(point, shape.a, shape.b) <= 6;
	}
	if (shape.type === 'rect') {
		return (
			point.x >= shape.origin.x &&
			point.y >= shape.origin.y &&
			point.x <= shape.origin.x + shape.size.width &&
			point.y <= shape.origin.y + shape.size.height
		);
	}
	if (shape.type === 'circle') {
		const dx = point.x - shape.center.x;
		const dy = point.y - shape.center.y;
		return Math.sqrt(dx * dx + dy * dy) <= shape.radius + 6;
	}
	if (shape.type === 'point') {
		return isPointOnPointCross(point, shape);
	}
	return false;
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

function isPointOnPointCross(point, shape) {
	const arm = 6;
	const threshold = 4;
	const dx = Math.abs(point.x - shape.p.x);
	const dy = Math.abs(point.y - shape.p.y);
	const onHorizontal = dy <= threshold && dx <= arm + threshold;
	const onVertical = dx <= threshold && dy <= arm + threshold;
	return onHorizontal || onVertical;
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

function getVectorLinePreviewSegments(preview, symmetryMode, size) {
	if (!preview) return [];
	const width = size?.width || 0;
	const height = size?.height || 0;
	const pointsA = applySymmetryToPixelPoint(preview.start, width, height, symmetryMode);
	const pointsB = applySymmetryToPixelPoint(preview.end, width, height, symmetryMode);
	const segments = [];
	const seen = new Set();
	for (let i = 0; i < pointsA.length; i++) {
		const start = pointsA[i];
		const end = pointsB[i] || pointsB[0];
		const key = `${start.x},${start.y}|${end.x},${end.y}`;
		if (seen.has(key)) continue;
		seen.add(key);
		segments.push({ start, end });
	}
	return segments;
}

function getVectorSelectPreviewRect(preview) {
	if (!preview) return [];
	const x = Math.min(preview.start.x, preview.end.x);
	const y = Math.min(preview.start.y, preview.end.y);
	const width = Math.abs(preview.end.x - preview.start.x);
	const height = Math.abs(preview.end.y - preview.start.y);
	return [{ x, y, width, height }];
}

function getVectorRectPreviewRects(preview, symmetryMode, meta, tileSize) {
	if (!preview) return [];
	const width = meta?.width || 0;
	const height = meta?.height || 0;
	const rect = normalizeTileRect(preview.start, preview.end);
	const rects = applySymmetryToTileRect(rect, width, height, symmetryMode);
	const strokeWidth = tileSize / 6;
	const strokeInset = strokeWidth / 2;
	const seen = new Set();
	return rects.filter((entry) => {
		const key = `${entry.x},${entry.y},${entry.width},${entry.height}`;
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	}).map((entry) => ({
		origin: { x: entry.x * tileSize, y: entry.y * tileSize },
		size: { width: entry.width * tileSize, height: entry.height * tileSize },
		strokeWidth,
		strokeInset
	}));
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

function getRectFillPoints(x0, y0, x1, y1) {
	const minX = Math.min(x0, x1);
	const maxX = Math.max(x0, x1);
	const minY = Math.min(y0, y1);
	const maxY = Math.max(y0, y1);
	const points = [];
	for (let y = minY; y <= maxY; y += 1) {
		for (let x = minX; x <= maxX; x += 1) {
			points.push({ x, y });
		}
	}
	return points;
}
