import { useEffect, useMemo, useRef, useState } from 'react';
import VectorRenderer from '@/vector/VectorRenderer.jsx';
import { TILE_COLORS, TILE_IDS } from '@/model/SETTINGS.js';

const TILE_SIZE = 20;

function drawGrid(ctx, width, height) {
	ctx.strokeStyle = 'rgba(255,255,255,0.05)';
	ctx.lineWidth = 1;
	for (let x = 0; x <= width; x++) {
		ctx.beginPath();
		ctx.moveTo(x * TILE_SIZE + 0.5, 0);
		ctx.lineTo(x * TILE_SIZE + 0.5, height * TILE_SIZE);
		ctx.stroke();
	}
	for (let y = 0; y <= height; y++) {
		ctx.beginPath();
		ctx.moveTo(0, y * TILE_SIZE + 0.5);
		ctx.lineTo(width * TILE_SIZE, y * TILE_SIZE + 0.5);
		ctx.stroke();
	}
}

function composeTile(doc, x, y) {
	const manual = doc.manualGrid.get(x, y);
	const auto = doc.autoGrid.get(x, y);
	const floor = doc.floorGrid.get(x, y);
	if (manual && manual !== TILE_IDS.BACKGROUND) return manual;
	if (auto && auto !== TILE_IDS.BACKGROUND) return auto;
	if (floor && floor !== TILE_IDS.BACKGROUND) return floor;
	return TILE_IDS.BACKGROUND;
}

function MapView({ doc, version, onToolPointer }) {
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
	const size = useMemo(() => ({
		width: doc.meta.width * TILE_SIZE,
		height: doc.meta.height * TILE_SIZE
	}), [doc.meta.width, doc.meta.height]);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		canvas.width = size.width;
		canvas.height = size.height;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		ctx.clearRect(0, 0, size.width, size.height);
		for (let y = 0; y < doc.meta.height; y++) {
			for (let x = 0; x < doc.meta.width; x++) {
				const tileId = composeTile(doc, x, y);
				const color = TILE_COLORS[tileId] || TILE_COLORS[TILE_IDS.BACKGROUND];
				ctx.fillStyle = `rgba(${color.red}, ${color.green}, ${color.blue}, ${(color.alpha ?? 255) / 255})`;
				ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
			}
		}
		drawGrid(ctx, doc.meta.width, doc.meta.height);
	}, [doc, size, version]);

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
					emitToolPointer('pointerup', event);
				}
			}}
		>
			<div
				className="map-transform"
				style={{
					transform: `translate(${view.offsetX}px, ${view.offsetY}px) scale(${view.zoom})`
				}}
			>
				<canvas ref={canvasRef} className="map-canvas" />
				<svg className="map-svg" width={size.width} height={size.height}>
					<VectorRenderer vectorScene={doc.vectorScene} selection={doc.selection} />
				</svg>
			</div>
		</div>
	);
}

export default MapView;
