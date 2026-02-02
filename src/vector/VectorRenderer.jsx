import { useMemo } from 'react';

const HANDLE_SIZE = 6;

function renderShape(shape) {
	switch (shape.type) {
		case 'line':
			return <line key={shape.id} x1={shape.a.x} y1={shape.a.y} x2={shape.b.x} y2={shape.b.y} />;
		case 'rect':
			return (
				<rect
					key={shape.id}
					x={shape.origin.x}
					y={shape.origin.y}
					width={shape.size.width}
					height={shape.size.height}
					rx={shape.radius || 0}
				/>
			);
		case 'circle':
			return (
				<circle
					key={shape.id}
					cx={shape.center.x}
					cy={shape.center.y}
					r={shape.radius}
				/>
			);
		case 'point':
			return <circle key={shape.id} cx={shape.p.x} cy={shape.p.y} r={3} />;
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

function VectorRenderer({ vectorScene, selection }) {
	const shapes = vectorScene?.shapes || [];
	const selected = new Set(selection?.shapeIds || []);
	const selectedShapes = useMemo(
		() => shapes.filter(shape => selected.has(shape.id)),
		[shapes, selected]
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
				{selectedShapes.flatMap(shape =>
					getHandles(shape).map((point, idx) => (
						<rect
							key={`${shape.id}-handle-${idx}`}
							x={point.x - HANDLE_SIZE / 2}
							y={point.y - HANDLE_SIZE / 2}
							width={HANDLE_SIZE}
							height={HANDLE_SIZE}
							rx={2}
							className="vector-handle"
						/>
					))
				)}
			</g>
		</>
	);
}

export default VectorRenderer;
