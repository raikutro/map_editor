import { useMemo } from 'react';

const HANDLE_SIZE = 6;

function renderShape(shape) {
	const strokeStyle = shape.strokeWidth || shape.strokeOpacity
		? {
			...(shape.strokeWidth ? { strokeWidth: shape.strokeWidth } : {}),
			...(typeof shape.strokeOpacity === 'number' ? { strokeOpacity: shape.strokeOpacity } : {})
		}
		: undefined;
	const fillStyle = shape.fill || typeof shape.fillOpacity === 'number'
		? {
			...(shape.fill ? { fill: shape.fill } : {}),
			...(typeof shape.fillOpacity === 'number' ? { fillOpacity: shape.fillOpacity } : {})
		}
		: undefined;
	const shapeStyle = strokeStyle || fillStyle ? { ...(strokeStyle || {}), ...(fillStyle || {}) } : undefined;
	switch (shape.type) {
		case 'line':
			return (
				<line
					key={shape.id}
					x1={shape.a.x}
					y1={shape.a.y}
					x2={shape.b.x}
					y2={shape.b.y}
					style={shapeStyle}
					strokeLinecap="round"
				/>
			);
		case 'rect':
			{
				const inset = shape.strokeWidth ? shape.strokeWidth / 2 : 0;
				const width = Math.max(0, shape.size.width - inset * 2);
				const height = Math.max(0, shape.size.height - inset * 2);
				return (
					<rect
						key={shape.id}
						x={shape.origin.x + inset}
						y={shape.origin.y + inset}
						width={width}
						height={height}
						rx={shape.radius || 0}
						style={shapeStyle}
					/>
				);
			}
		case 'circle':
			return (
				<circle
					key={shape.id}
					cx={shape.center.x}
					cy={shape.center.y}
					r={shape.radius}
					style={shapeStyle}
				/>
			);
		case 'point':
			return (
				<g key={shape.id} style={{ ...shapeStyle, strokeWidth: Math.max(4, shape.strokeWidth || 4) }}>
					<line
						x1={shape.p.x - 6}
						y1={shape.p.y}
						x2={shape.p.x + 6}
						y2={shape.p.y}
					/>
					<line
						x1={shape.p.x}
						y1={shape.p.y - 6}
						x2={shape.p.x}
						y2={shape.p.y + 6}
					/>
				</g>
			);
		default:
			return null;
	}
}

function getHandles(shape) {
	if (shape.type === 'line') {
		return [shape.a, shape.b];
	}
	if (shape.type === 'rect') {
		const { x, y } = shape.origin;
		const { width, height } = shape.size;
		return [
			{ x, y },
			{ x: x + width, y },
			{ x, y: y + height },
			{ x: x + width, y: y + height }
		];
	}
	if (shape.type === 'circle') {
		return [{ x: shape.center.x + shape.radius, y: shape.center.y }];
	}
	return [];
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
		return {
			minX: shape.p.x,
			minY: shape.p.y,
			maxX: shape.p.x,
			maxY: shape.p.y
		};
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

function VectorRenderer({ vectorScene, selection, symmetryMode, mapSize }) {
	const shapes = vectorScene?.shapes || [];
	const selected = new Set(selection?.shapeIds || []);
	const selectedHandles = useMemo(() => {
		const map = new Set();
		(selection?.handles || []).forEach((handle) => {
			if (!handle?.shapeId) return;
			map.add(`${handle.shapeId}:${handle.type || handle.kind}:${handle.index ?? -1}`);
		});
		return map;
	}, [selection?.handles]);
	const selectedShapes = useMemo(
		() => shapes.filter(shape => selected.has(shape.id)),
		[shapes, selected]
	);
	const selectionGroups = useMemo(
		() => getSelectionGroups(selectedShapes, symmetryMode, mapSize),
		[selectedShapes, symmetryMode, mapSize]
	);

	return (
		<>
			<g className="vector-shapes">
				{shapes.map(shape => (
					<g
						key={shape.id}
						className={selected.has(shape.id) ? 'vector-shape selected' : 'vector-shape'}
					>
						{renderShape(shape)}
					</g>
				))}
			</g>
			<g className="vector-selection">
				{selectionGroups.map((group, idx) => {
					const bounds = getSelectionBounds(group);
					if (!bounds) return null;
					return (
						<rect
							key={`vector-selection-bbox-${idx}`}
							x={bounds.minX}
							y={bounds.minY}
							width={bounds.maxX - bounds.minX}
							height={bounds.maxY - bounds.minY}
							className="vector-selection-bbox"
						/>
					);
				})}
				{selectionGroups.flatMap((group, groupIndex) => {
					if (group.length === 1 && group[0].type === 'point') return [];
					const bounds = getSelectionBounds(group);
					if (!bounds) return [];
					return getBoundsHandles(bounds).map((point, idx) => (
						<rect
							key={`selection-bounds-handle-${groupIndex}-${idx}`}
							x={point.x - HANDLE_SIZE / 2}
							y={point.y - HANDLE_SIZE / 2}
							width={HANDLE_SIZE}
							height={HANDLE_SIZE}
							rx={2}
							className="vector-handle"
						/>
					));
				})}
				{selectedShapes.flatMap(shape =>
					getHandles(shape).map((point, idx) => (
						<rect
							key={`${shape.id}-handle-${idx}`}
							x={point.x - HANDLE_SIZE / 2}
							y={point.y - HANDLE_SIZE / 2}
							width={HANDLE_SIZE}
							height={HANDLE_SIZE}
							rx={2}
							className={selectedHandles.has(`${shape.id}:${shape.type}:${idx}`)
								? 'vector-handle is-selected'
								: 'vector-handle'}
						/>
					))
				)}
			</g>
		</>
	);
}

export default VectorRenderer;
