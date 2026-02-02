import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import VectorRenderer from '@/vector/VectorRenderer.jsx';
import { TILE_COORDINATES, TILE_IDS } from '@/model/SETTINGS.js';
import { computeQuadrants, isWall } from '@/model/wallRendering.js';
import {
	getTileCanvas,
	getScaledSpriteCanvas,
	subscribeToTileAssetLoads,
	SCALED_TILE_SIZE,
	EDI_SCALE
} from '@/render/tileCanvasCache.js';
import { isFlooringTile } from '@/model/tileRules.js';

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

const MapView = forwardRef(function MapView({ doc, version, onToolPointer, brushSize = 1 }, ref) {
	const canvasRef = useRef(null);
	const stageRef = useRef(null);
	const [view, setView] = useState({
		zoom: 1,
		offsetX: 0,
		offsetY: 0,
		panning: false,
		panStart: { x: 0, y: 0 },
		panOrigin: { x: 0, y: 0 }
	});
	const [hoverTile, setHoverTile] = useState(null);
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
		if (inBounds) {
			setHoverTile({ x: edgeTileX, y: edgeTileY });
		} else {
			setHoverTile(null);
		}
		onToolPointer({
			kind,
			clientX: event.clientX,
			clientY: event.clientY,
			localX,
			localY,
			tileX,
			tileY,
			button: event.button,
			buttons: event.buttons
		});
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
		const stage = stageRef.current;
		if (!stage) return;
		const onWheel = (event) => {
			event.preventDefault();
			handleWheel(event);
		};
		stage.addEventListener('wheel', onWheel, { passive: false });
		return () => stage.removeEventListener('wheel', onWheel);
	}, []);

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
					setHoverTile(null);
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
				<svg className="map-svg" width={size.width} height={size.height}>
					<VectorRenderer vectorScene={doc.vectorScene} selection={doc.selection} />
				</svg>
				{getSymmetryPoints(hoverTile, brushSize).map((point, index) => {
					const offset = 0;
					return (
					<div
						key={`cursor-${index}-${point.x}-${point.y}`}
						className="tile-cursor"
						style={{
							left: `${point.x * TILE_SIZE}px`,
							top: `${point.y * TILE_SIZE}px`,
							width: `${TILE_SIZE * brushSize + CURSOR_GROW}px`,
							height: `${TILE_SIZE * brushSize + CURSOR_GROW}px`,
							borderWidth: `${2 * EDI_SCALE}px`
						}}
					/>
				)})}
			</div>
		</div>
	);
});

export default MapView;
