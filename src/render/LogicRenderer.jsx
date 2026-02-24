import { SCALED_TILE_SIZE } from '@/render/tileCanvasCache.js';

const TILE_SIZE = SCALED_TILE_SIZE;

export default function LogicRenderer({ doc, activeToolId }) {
    if (!doc) return null;
    if (activeToolId !== 'builtin.linking') return null;

    const links = [];

    const ARROW_BLUE = 'rgba(0, 200, 255, 0.8)';
    const ARROW_YELLOW = 'rgba(255, 255, 0, 0.6)';

    // Render Switches (Buttons)
    if (doc.logic?.switches) {
        Object.entries(doc.logic.switches).forEach(([key, logic]) => {
            const [x, y] = key.split(',').map(Number);
            if (isNaN(x) || isNaN(y)) return;
            logic.toggle?.forEach(target => {
                links.push({
                    key: `switch-${key}-${target.pos.x},${target.pos.y}`,
                    start: { x: x * TILE_SIZE + TILE_SIZE / 2, y: y * TILE_SIZE + TILE_SIZE / 2 },
                    end: { x: target.pos.x * TILE_SIZE + TILE_SIZE / 2, y: target.pos.y * TILE_SIZE + TILE_SIZE / 2 },
                    color: ARROW_YELLOW,
                    dashed: true,
                    arrow: false // Buttons usually don't need arrows, but if asked: "linking arrow"
                });
            });
        });
    }

    // Render Portals
    if (doc.logic?.portals) {
        Object.entries(doc.logic.portals).forEach(([key, logic]) => {
            const [x, y] = key.split(',').map(Number);
            if (isNaN(x) || isNaN(y)) return;
            if (logic.destination) {
                links.push({
                    key: `portal-${key}-${logic.destination.x},${logic.destination.y}`,
                    start: { x: x * TILE_SIZE + TILE_SIZE / 2, y: y * TILE_SIZE + TILE_SIZE / 2 },
                    end: { x: logic.destination.x * TILE_SIZE + TILE_SIZE / 2, y: logic.destination.y * TILE_SIZE + TILE_SIZE / 2 },
                    color: ARROW_BLUE,
                    arrow: true,
                    markerId: 'arrow-cyan'
                });
            }
        });
    }

    // Render Preview
    if (doc.previewLink) {
        const { start, current, kind } = doc.previewLink;
        const color = kind === 'button' ? ARROW_YELLOW : ARROW_BLUE;

        // Apply symmetry to preview
        const startPoints = doc.symmetry.applyToPoint(start, doc.meta.width, doc.meta.height);
        const endPoints = doc.symmetry.applyToPoint(current, doc.meta.width, doc.meta.height);

        for (let i = 0; i < startPoints.length; i++) {
            const s = startPoints[i];
            const e = endPoints[i];

            links.push({
                key: `preview-${i}`,
                start: { x: s.x * TILE_SIZE + TILE_SIZE / 2, y: s.y * TILE_SIZE + TILE_SIZE / 2 },
                end: { x: e.x * TILE_SIZE + TILE_SIZE / 2, y: e.y * TILE_SIZE + TILE_SIZE / 2 },
                color: color,
                dashed: kind === 'button',
                arrow: kind === 'portal',
                markerId: kind === 'portal' ? 'arrow-cyan' : undefined
            });
        }
    }

    return (
        <g className="logic-links">
            <defs>
                <marker
                    id="arrow-cyan"
                    markerWidth="6"
                    markerHeight="6"
                    refX="5"
                    refY="3"
                    orient="auto"
                >
                    <polygon points="0 0, 6 3, 0 6" fill={ARROW_BLUE} />
                </marker>
            </defs>
            {links.map(link => {
                const isSelf = link.start.x === link.end.x && link.start.y === link.end.y;

                if (isSelf) {
                    // Draw a loop curve
                    const r = TILE_SIZE * 0.8;
                    const x = link.start.x;
                    const y = link.start.y;
                    const path = `M ${x} ${y} C ${x - r} ${y - r}, ${x + r} ${y - r}, ${x} ${y}`;
                    return (
                        <path
                            key={link.key}
                            d={path}
                            fill="none"
                            stroke={link.color}
                            strokeWidth={2}
                            strokeDasharray={link.dashed ? "4 2" : undefined}
                            markerEnd={link.arrow ? `url(#${link.markerId})` : undefined}
                        />
                    );
                }

                return (
                    <line
                        key={link.key}
                        x1={link.start.x}
                        y1={link.start.y}
                        x2={link.end.x}
                        y2={link.end.y}
                        stroke={link.color}
                        strokeWidth={2}
                        strokeDasharray={link.dashed ? "4 2" : undefined}
                        markerEnd={link.arrow ? `url(#${link.markerId})` : undefined}
                    />
                );
            })}
        </g>
    );
}
