import { QUADRANT_COORDS } from '@/model/wallQuadrants.js';
import { TILE_IDS } from '@/model/SETTINGS.js';

const WALL_SOLIDS = new Map([
	[TILE_IDS.WALL, 0xff],
	[TILE_IDS.BLWALL, 0xb4],
	[TILE_IDS.TLWALL, 0xd2],
	[TILE_IDS.TRWALL, 0x4b],
	[TILE_IDS.BRWALL, 0x2d]
]);

function isWall(tileId) {
	return WALL_SOLIDS.has(tileId);
}

function wallSolidsAt(grid, x, y, palette, initX, initY, typeId) {
	let t = 0;
	if (palette) {
		if (x === initX && y === initY) {
			t = WALL_SOLIDS.get(typeId) || 0;
		}
	} else {
		const tile = grid.get(x, y);
		t = WALL_SOLIDS.get(tile) || 0;
	}
	return t | (t << 8);
}

function computeQuadrants(grid, x, y, typeId, palette = false) {
	const wallSolids = WALL_SOLIDS.get(typeId) || 0;
	const results = [];
	for (let q = 0; q < 4; q++) {
		const mask = (wallSolids >> (q << 1)) & 3;
		if (mask === 0) {
			results.push(null);
			continue;
		}
		const cornerX = x + ((q & 2) === 0 ? 1 : 0);
		const cornerY = y + (((q + 1) & 2) === 0 ? 0 : 1);
		let aroundCorner =
			(wallSolidsAt(grid, cornerX, cornerY, palette, x, y, typeId) & 0xc0) |
			(wallSolidsAt(grid, cornerX - 1, cornerY, palette, x, y, typeId) & 0x03) |
			(wallSolidsAt(grid, cornerX - 1, cornerY - 1, palette, x, y, typeId) & 0x0c) |
			(wallSolidsAt(grid, cornerX, cornerY - 1, palette, x, y, typeId) & 0x30);
		aroundCorner = aroundCorner | (aroundCorner << 8);
		const startDirection = q * 2 + 1;
		let cwSteps = 0;
		while (cwSteps < 8 && (aroundCorner & (1 << (startDirection + cwSteps)))) {
			cwSteps++;
		}
		let ccwSteps = 0;
		while (ccwSteps < 8 && (aroundCorner & (1 << (startDirection + 7 - ccwSteps)))) {
			ccwSteps++;
		}
		const hasChip = mask === 3 && (((wallSolids | (wallSolids << 8)) >> ((q + 2) << 1)) & 3) === 0;
		let solidStart;
		let solidEnd;
		if (cwSteps === 8) {
			solidStart = 0;
			solidEnd = 0;
		} else {
			solidEnd = (startDirection + cwSteps + 4) % 8;
			solidStart = (startDirection - ccwSteps + 12) % 8;
		}
		const key = `${q}${solidStart}${solidEnd}${hasChip ? 'd' : ''}`;
		const coords = QUADRANT_COORDS[key] || [5.5, 5.5];
		results.push({
			q,
			coords
		});
	}
	return results;
}

export { computeQuadrants, isWall, WALL_SOLIDS };
