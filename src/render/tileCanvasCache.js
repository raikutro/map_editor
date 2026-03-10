import { TILE_COORDINATES, TILE_IDS, TILE_SPRITE_PATH, TILE_SPECIAL_IMAGES } from '@/model/SETTINGS.js';
import { computeQuadrants, isWall } from '@/model/wallRendering.js';
import { scaleCanvas2xEDI } from '@/vendor/edi/edi2x.js';

const SPRITE_TILE_SIZE = 40;
const EDI_SCALE = 1;
const SCALED_TILE_SIZE = SPRITE_TILE_SIZE * EDI_SCALE;
const cache = new Map();

let scaledSpriteCanvas = null;
const scaledSpecialCanvases = new Map();

const spriteImage = new Image();
spriteImage.src = TILE_SPRITE_PATH;

const CLASSIC_SPRITE_PATH = './assets/texturepacks/classic/tiles.png';
const CLASSIC_GRAVITY_PATH = './assets/texturepacks/classic/gravitywell.png';
const classicSpriteImage = new Image();
classicSpriteImage.src = CLASSIC_SPRITE_PATH;
const classicGravityImage = new Image();
classicGravityImage.src = CLASSIC_GRAVITY_PATH;

const specialImages = new Map(
	Object.entries(TILE_SPECIAL_IMAGES).map(([id, config]) => {
		const img = new Image();
		img.src = config.src;
		return [Number(id), { img, config }];
	})
);

const listeners = new Set();
const emptyTileCache = new Map();

function notifyListeners() {
	listeners.forEach((listener) => listener());
}

spriteImage.addEventListener('load', notifyListeners);
specialImages.forEach(({ img }) => img.addEventListener('load', notifyListeners));
classicSpriteImage.addEventListener('load', notifyListeners);
classicGravityImage.addEventListener('load', notifyListeners);

function clamp(value, min, max) {
	return Math.min(max, Math.max(min, value));
}

function getCanvas(size) {
	const canvas = document.createElement('canvas');
	canvas.width = size;
	canvas.height = size;
	return canvas;
}

function isTileRegionEmpty(tileId) {
	if (!spriteImage.complete) return false;
	if (emptyTileCache.has(tileId)) return emptyTileCache.get(tileId);
	const coord = TILE_COORDINATES[tileId];
	if (!coord) return false;
	const w = SPRITE_TILE_SIZE;
	const h = SPRITE_TILE_SIZE;
	const canvas = getCanvas(spriteImage.naturalWidth || w * 16);
	canvas.height = spriteImage.naturalHeight || h * 16;
	const ctx = canvas.getContext('2d');
	if (!ctx) return false;
	ctx.drawImage(spriteImage, 0, 0);
	const imageData = ctx.getImageData(coord.x * w, coord.y * h, w, h).data;
	let hasVisible = false;
	for (let i = 3; i < imageData.length; i += 4) {
		if (imageData[i] !== 0) {
			hasVisible = true;
			break;
		}
	}
	const empty = !hasVisible;
	emptyTileCache.set(tileId, empty);
	return empty;
}

function getClassicSpriteCanvas() {
	if (!classicSpriteImage.complete) return null;
	const baseCanvas = getCanvas(classicSpriteImage.naturalWidth || SPRITE_TILE_SIZE * 16);
	baseCanvas.height = classicSpriteImage.naturalHeight || SPRITE_TILE_SIZE * 16;
	const ctx = baseCanvas.getContext('2d');
	if (!ctx) return null;
	ctx.drawImage(classicSpriteImage, 0, 0);
	return scaleCanvasWithEDI(baseCanvas, EDI_SCALE);
}

function getClassicGravityCanvas() {
	if (!classicGravityImage.complete) return null;
	const baseCanvas = getCanvas(classicGravityImage.naturalWidth || SPRITE_TILE_SIZE);
	baseCanvas.height = classicGravityImage.naturalHeight || SPRITE_TILE_SIZE;
	const ctx = baseCanvas.getContext('2d');
	if (!ctx) return null;
	ctx.drawImage(classicGravityImage, 0, 0);
	return scaleCanvasWithEDI(baseCanvas, EDI_SCALE);
}

function drawTileBase(tileId) {
	const spriteCanvas = getScaledSpriteCanvas();
	if (!spriteCanvas) return null;
	const canvas = getCanvas(SCALED_TILE_SIZE);
	const ctx = canvas.getContext('2d');
	if (!ctx) return null;
	ctx.clearRect(0, 0, SCALED_TILE_SIZE, SCALED_TILE_SIZE);

	if (tileId === TILE_IDS.BACKGROUND) {
		ctx.fillStyle = '#000';
		ctx.fillRect(0, 0, SCALED_TILE_SIZE, SCALED_TILE_SIZE);
		return canvas;
	}

	// Always lay down a floor tile behind everything.
	const floorCoord = TILE_COORDINATES[TILE_IDS.FLOOR];
	if (floorCoord) {
		ctx.drawImage(
			spriteCanvas,
			floorCoord.x * SCALED_TILE_SIZE,
			floorCoord.y * SCALED_TILE_SIZE,
			SCALED_TILE_SIZE,
			SCALED_TILE_SIZE,
			0,
			0,
			SCALED_TILE_SIZE,
			SCALED_TILE_SIZE
		);
	}

	const special = specialImages.get(tileId);
	if (special && !special.img.complete) {
		return null;
	}
	if (special) {
		const specialCanvas = getScaledSpecialCanvas(tileId);
		if (!specialCanvas) return null;
		const srcW = specialCanvas.width;
		const srcH = specialCanvas.height;
		const target = SCALED_TILE_SIZE;
		const sx = special.config.sx !== undefined
			? special.config.sx * EDI_SCALE
			: clamp(Math.floor((srcW - target) / 2), 0, srcW);
		const sy = special.config.sy !== undefined
			? special.config.sy * EDI_SCALE
			: clamp(Math.floor((srcH - target) / 2), 0, srcH);
		const sWidth = special.config.sw !== undefined
			? special.config.sw * EDI_SCALE
			: clamp(target, 1, srcW - sx);
		const sHeight = special.config.sh !== undefined
			? special.config.sh * EDI_SCALE
			: clamp(target, 1, srcH - sy);
		ctx.drawImage(specialCanvas, sx, sy, sWidth, sHeight, 0, 0, SCALED_TILE_SIZE, SCALED_TILE_SIZE);
		return canvas;
	}

	const coord = TILE_COORDINATES[tileId];
	if (!coord) return null;

	const fallbackTiles = new Set([
		TILE_IDS.REDPOTATO,
		TILE_IDS.BLUEPOTATO,
		TILE_IDS.YELLOWPOTATO,
		TILE_IDS.GRAVITYWELL
	]);
	let activeSprite = spriteCanvas;
	if (fallbackTiles.has(tileId) && isTileRegionEmpty(tileId)) {
		if (tileId === TILE_IDS.GRAVITYWELL) {
			const gravityCanvas = getClassicGravityCanvas();
			if (!gravityCanvas) return null;
			ctx.drawImage(gravityCanvas, 0, 0, SCALED_TILE_SIZE, SCALED_TILE_SIZE);
			return canvas;
		}
		const classicCanvas = getClassicSpriteCanvas();
		if (!classicCanvas) return null;
		activeSprite = classicCanvas;
	}
	const imgW = activeSprite.width || SPRITE_TILE_SIZE * 16 * EDI_SCALE;
	const imgH = activeSprite.height || SPRITE_TILE_SIZE * 16 * EDI_SCALE;

	if (tileId === TILE_IDS.MARSBALL) {
		const baseX = coord.x * SPRITE_TILE_SIZE;
		const baseY = coord.y * SPRITE_TILE_SIZE;
		const sx = clamp(baseX * EDI_SCALE, 0, imgW);
		const sy = clamp(baseY * EDI_SCALE, 0, imgH);
		const sWidth = clamp(SPRITE_TILE_SIZE * 2 * EDI_SCALE, 1, imgW - sx);
		const sHeight = clamp(SPRITE_TILE_SIZE * 2 * EDI_SCALE, 1, imgH - sy);
		ctx.drawImage(activeSprite, sx, sy, sWidth, sHeight, 0, 0, SCALED_TILE_SIZE, SCALED_TILE_SIZE);
		return canvas;
	}

	if (isWall(tileId)) {
		const fakeGrid = { get: (gx, gy) => (gx === 0 && gy === 0 ? tileId : TILE_IDS.BACKGROUND) };
		const quadrants = computeQuadrants(fakeGrid, 0, 0, tileId, false);
		quadrants.forEach((quad, idx) => {
			if (!quad) return;
			const qx = (idx === 0 || idx === 1 ? SCALED_TILE_SIZE / 2 : 0);
			const qy = (idx === 1 || idx === 2 ? SCALED_TILE_SIZE / 2 : 0);
			ctx.drawImage(
				activeSprite,
				quad.coords[0] * SCALED_TILE_SIZE,
				quad.coords[1] * SCALED_TILE_SIZE,
				SCALED_TILE_SIZE / 2,
				SCALED_TILE_SIZE / 2,
				qx,
				qy,
				SCALED_TILE_SIZE / 2,
				SCALED_TILE_SIZE / 2
			);
		});
		return canvas;
	}

	const noInsetTiles = new Set([
		TILE_IDS.WALL,
		TILE_IDS.TLWALL,
		TILE_IDS.TRWALL,
		TILE_IDS.BLWALL,
		TILE_IDS.BRWALL
	]);
	const inset = noInsetTiles.has(tileId) ? 0 : 1;
	const baseX = coord.x * SCALED_TILE_SIZE;
	const baseY = coord.y * SCALED_TILE_SIZE;
	const insetScaled = inset * EDI_SCALE;
	const sx = clamp(baseX + insetScaled, 0, imgW);
	const sy = clamp(baseY + insetScaled, 0, imgH);
	const sWidth = clamp(SCALED_TILE_SIZE - insetScaled * 2, 1, imgW - sx);
	const sHeight = clamp(SCALED_TILE_SIZE - insetScaled * 2, 1, imgH - sy);
	ctx.drawImage(activeSprite, sx, sy, sWidth, sHeight, 0, 0, SCALED_TILE_SIZE, SCALED_TILE_SIZE);
	return canvas;
}

function scaleCanvasWithEDI(sourceCanvas, scale) {
	if (scale === 1) return sourceCanvas;
	if (scale === 2) return scaleCanvas2xEDI(sourceCanvas);
	return null;
}

function getScaledSpriteCanvas() {
	if (!spriteImage.complete) return null;
	if (scaledSpriteCanvas) return scaledSpriteCanvas;
	const baseCanvas = getCanvas(spriteImage.naturalWidth || SPRITE_TILE_SIZE * 16);
	baseCanvas.height = spriteImage.naturalHeight || SPRITE_TILE_SIZE * 16;
	const ctx = baseCanvas.getContext('2d');
	if (!ctx) return null;
	ctx.drawImage(spriteImage, 0, 0);
	scaledSpriteCanvas = scaleCanvasWithEDI(baseCanvas, EDI_SCALE);
	return scaledSpriteCanvas;
}

function getScaledSpecialCanvas(tileId) {
	const existing = scaledSpecialCanvases.get(tileId);
	if (existing) return existing;
	const special = specialImages.get(tileId);
	if (!special?.img.complete) return null;
	const baseCanvas = getCanvas(special.img.naturalWidth || SPRITE_TILE_SIZE);
	baseCanvas.height = special.img.naturalHeight || SPRITE_TILE_SIZE;
	const ctx = baseCanvas.getContext('2d');
	if (!ctx) return null;
	ctx.drawImage(special.img, 0, 0);
	const scaled = scaleCanvasWithEDI(baseCanvas, EDI_SCALE);
	if (!scaled) return null;
	scaledSpecialCanvases.set(tileId, scaled);
	return scaled;
}

function getScaledTileCanvas(tileId, size) {
	const baseCanvas = drawTileBase(tileId);
	if (!baseCanvas) return null;
	if (size === SCALED_TILE_SIZE) return baseCanvas;
	const finalCanvas = getCanvas(size);
	const finalCtx = finalCanvas.getContext('2d');
	if (!finalCtx) return null;
	finalCtx.imageSmoothingEnabled = true;
	finalCtx.drawImage(baseCanvas, 0, 0, size, size);
	return finalCanvas;
}

function getTileCanvas(tileId, size) {
	const key = `${tileId}:${size}`;
	const cached = cache.get(key);
	if (cached) return cached;
	const canvas = getScaledTileCanvas(tileId, size);
	if (!canvas) return null;
	cache.set(key, canvas);
	return canvas;
}

function subscribeToTileAssetLoads(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

export {
	getTileCanvas,
	subscribeToTileAssetLoads,
	spriteImage,
	specialImages,
	getScaledSpriteCanvas,
	getScaledSpecialCanvas,
	EDI_SCALE,
	SCALED_TILE_SIZE
};
