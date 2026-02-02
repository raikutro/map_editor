import { useEffect, useRef, useState } from 'react';
import { TILE_IDS } from '@/model/SETTINGS.js';
import { getTileCanvas, subscribeToTileAssetLoads } from '@/render/tileCanvasCache.js';

const PALETTE_ROWS = [
	[
		TILE_IDS.WALL,
		TILE_IDS.TLWALL,
		TILE_IDS.TRWALL,
		TILE_IDS.BLWALL,
		TILE_IDS.BRWALL,
		TILE_IDS.FLOOR,
		TILE_IDS.BACKGROUND
	],
	[
		TILE_IDS.YELLOWFLAG,
		TILE_IDS.REDFLAG,
		TILE_IDS.BLUEFLAG,
		TILE_IDS.REDSPAWN,
		TILE_IDS.BLUESPAWN,
		TILE_IDS.SPIKE,
		TILE_IDS.GRAVITYWELL
	],
	[
		TILE_IDS.YELLOWPOTATO,
		TILE_IDS.REDPOTATO,
		TILE_IDS.BLUEPOTATO,
		TILE_IDS.REDENDZONE,
		TILE_IDS.BLUEENDZONE,
		TILE_IDS.PORTAL,
		TILE_IDS.EXIT_PORTAL
	],
	[
		TILE_IDS.BOOST,
		TILE_IDS.REDBOOST,
		TILE_IDS.BLUEBOOST,
		TILE_IDS.REDTEAMTILE,
		TILE_IDS.BLUETEAMTILE,
		TILE_IDS.YELLOWTEAMTILE,
		TILE_IDS.POWERUP
	],
	[
		TILE_IDS.GATE_ON,
		TILE_IDS.GATE_RED,
		TILE_IDS.GATE_BLUE,
		TILE_IDS.GATE_OFF,
		TILE_IDS.BUTTON,
		TILE_IDS.BOMB,
		TILE_IDS.MARSBALL
	],
	[
		TILE_IDS.PORTAL,
		TILE_IDS.REDPORTAL,
		TILE_IDS.BLUEPORTAL,
		TILE_IDS.EXIT_PORTAL
	]
];

function PaletteTile({ tileId, renderTileId, active, onSelect }) {
	const canvasRef = useRef(null);
	const [size, setSize] = useState(0);
	const [renderKey, setRenderKey] = useState(0);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const resizeObserver = new ResizeObserver(entries => {
			for (const entry of entries) {
				const next = Math.floor(entry.contentRect.width);
				if (next > 0) setSize(next);
			}
		});
		resizeObserver.observe(canvas.parentElement);
		return () => resizeObserver.disconnect();
	}, []);

	useEffect(() => {
		const handleLoad = () => setRenderKey(value => value + 1);
		const unsubscribe = subscribeToTileAssetLoads(handleLoad);
		return () => unsubscribe();
	}, []);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas || size === 0) return;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		const dpr = window.devicePixelRatio || 1;
		canvas.width = size * dpr;
		canvas.height = size * dpr;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, size, size);
		ctx.imageSmoothingEnabled = true;

		if (renderTileId === TILE_IDS.BACKGROUND) {
			return;
		}
		const tileCanvas = getTileCanvas(renderTileId, size);
		if (!tileCanvas) return;
		ctx.drawImage(tileCanvas, 0, 0, size, size);
	}, [tileId, size, renderKey, renderTileId]);

	return (
		<button
			type="button"
			className={`tile-btn palette-btn ${active ? 'active' : ''}`}
			onClick={onSelect}
			aria-label={`Tile ${tileId}`}
		>
			<canvas ref={canvasRef} className="palette-canvas" />
		</button>
	);
}

function TilePalette({ currentTileId, onSelect }) {
	const tiles = [];
	PALETTE_ROWS.forEach((row, rowIndex) => {
		row.forEach((tileId, colIndex) => {
			const renderTileId = tileId;
			const selectTileId = tileId;
			tiles.push(
				<PaletteTile
					key={`tile-${rowIndex}-${colIndex}`}
					tileId={tileId}
					renderTileId={renderTileId}
					active={currentTileId === tileId}
					onSelect={() => onSelect(selectTileId)}
				/>
			);
		});
		if (rowIndex < PALETTE_ROWS.length - 1) {
			tiles.push(<div key={`break-${rowIndex}`} className="palette-break" />);
		}
	});
	return (
		<div className="map-tile-selector tile-container">
			{tiles}
		</div>
	);
}

export default TilePalette;
