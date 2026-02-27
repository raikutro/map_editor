import { DEFAULTS, TILE_COLORS, TILE_IDS } from '@/model/SETTINGS.js';
import { TileGrid } from '@/model/TileGrid.js';
import { VectorScene, MarkupScene } from '@/model/VectorScene.js';
import { Selection } from '@/model/Selection.js';
import { LogicDocument } from '@/model/LogicDocument.js';
import { packTPMV, unpackTPMV } from '@/model/TPMVSchema.js';

const LAYER_TYPES = {
	AUTO: 'auto',
	MANUAL: 'manual'
};

const COLOR_KEY = (r, g, b) => (r << 16) | (g << 8) | b;

const COLOR_TO_TILE = (() => {
	const map = new Map();
	for (const [id, color] of Object.entries(TILE_COLORS)) {
		const key = COLOR_KEY(color.red, color.green, color.blue);
		if (!map.has(key)) {
			map.set(key, Number(id));
		}
	}
	return map;
})();

/**
 * MapDocument is the authoritative in-memory representation of a map.
 * It owns layers, vector data, logic metadata, history, and collaboration state.
 */
class MapDocument {
	/**
	 * @param {number} [width]
	 * @param {number} [height]
	 */
	constructor(width = DEFAULTS.MAP_DIMENSIONS.x, height = DEFAULTS.MAP_DIMENSIONS.y) {
		/** @type {string} */
		this.id = '';
		/** @type {MapMeta} */
		this.meta = new MapMeta();
		this.meta.width = width;
		this.meta.height = height;
		this.meta.width = width;
		this.meta.height = height;
		/** @type {TileGrid} */
		this.autoGrid = new TileGrid(width, height, LAYER_TYPES.AUTO);
		/** @type {TileGrid} */
		this.manualGrid = new TileGrid(width, height, LAYER_TYPES.MANUAL);
		/** @type {LogicDocument} */
		this.logic = new LogicDocument();
		/** @type {VectorScene} */
		this.vectorScene = new VectorScene();
		/** @type {MarkupScene} */
		this.markupScene = new MarkupScene();
		/** @type {Selection} */
		this.selection = new Selection();
		/** @type {number} */
		this.currentTileId = TILE_IDS.WALL;
		/** @type {{manual:boolean, auto:boolean, vector:boolean}} */
		this.layerVisibility = { manual: true, auto: true, vector: true };
		/** @type {SuggestionsBoard} */
		this.suggestions = new SuggestionsBoard();
		/** @type {SymmetrySettings} */
		this.symmetry = new SymmetrySettings();
		/** @type {{start:{x:number,y:number}, end:{x:number,y:number}, tileId:number}|null} */
		this.previewLine = null;
		/** @type {{start:{x:number,y:number}, end:{x:number,y:number}, tileId:number, filled?:boolean}|null} */
		this.previewRect = null;
		/** @type {{points:{x:number,y:number,tileId:number}[]}|null} */
		this.previewFill = null;
		/** @type {{start:{x:number,y:number}, end:{x:number,y:number}}|null} */
		this.previewVectorLine = null;
		/** @type {{start:{x:number,y:number}, end:{x:number,y:number}}|null} */
		this.previewVectorRect = null;
		/** @type {{start:{x:number,y:number}, end:{x:number,y:number}}|null} */
		this.previewVectorSelectRect = null;
		/** @type {History} */
		this.history = null;
		/** @type {CollabState} */
		this.collab = null;
		/** @type {DocumentEvents} */
		this.events = new DocumentEvents();
	}

	/**
	 * Resize the map and shift existing tiles by an offset.
	 * @param {number} width
	 * @param {number} height
	 * @param {number} offsetX
	 * @param {number} offsetY
	 */
	resizeMap(width, height, offsetX = 0, offsetY = 0) {
		const oldWidth = this.meta.width;
		const oldHeight = this.meta.height;
		const resizeLayer = (grid) => {
			const next = new TileGrid(width, height, grid.type);
			for (let y = 0; y < oldHeight; y++) {
				for (let x = 0; x < oldWidth; x++) {
					const nx = x + offsetX;
					const ny = y + offsetY;
					if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
					next.set(nx, ny, grid.get(x, y));
				}
			}
			return next;
		};
		this.autoGrid = resizeLayer(this.autoGrid);
		this.manualGrid = resizeLayer(this.manualGrid);

		// Shift logic metadata coordinates
		this.logic.shift(offsetX, offsetY, width, height);

		this.meta.width = width;
		this.meta.height = height;
	}

	/**
	 * Validate current document state for logical inconsistencies.
	 * @returns {ValidationReport}
	 */
	validate() {
		this.suggestions.clear('validation');
		const reports = [];

		// 0. Scan for all buttons to detect unlinked ones
		const width = this.meta.width;
		const height = this.meta.height;
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				if (this.composeTileAt(x, y) === TILE_IDS.BUTTON) {
					const key = `${x},${y}`;
					const sw = this.logic.switches[key];
					if (!sw || !sw.toggle || sw.toggle.length === 0) {
						this.suggestions.add({
							id: `button-unlinked-${key}`,
							title: 'Button with no links',
							message: `Button at (${x}, ${y}) is not linked to any gates or bombs.`,
							severity: 'info',
							scope: 'validation',
							tileRect: { x, y, width: 1, height: 1 }
						});
					}
				}
			}
		}

		// 1. Validate Switches (Inbound & Outbound)
		for (const key in this.logic.switches) {
			const [x, y] = key.split(',').map(Number);
			const tileId = this.composeTileAt(x, y);
			const sw = this.logic.switches[key];

			// Check if button actually exists
			if (tileId !== TILE_IDS.BUTTON) {
				// Automatically fix by deleting the orphaned metadata
				delete this.logic.switches[key];

				this.suggestions.add({
					id: `switch-orphaned-fix-${key}`,
					title: 'Orphaned Switch Removed',
					message: `Metadata for a switch at (${x}, ${y}) was removed because the button tile no longer exists.`,
					severity: 'info',
					scope: 'validation',
					tileRect: { x, y, width: 1, height: 1 }
				});
				continue; // Skip further validation for this deleted entry
			}

			// Check toggle targets
			if (sw.toggle) {
				sw.toggle.forEach((target, i) => {
					const tx = target.pos.x;
					const ty = target.pos.y;
					const targetTileId = this.composeTileAt(tx, ty);
					const isValidTarget = targetTileId === TILE_IDS.GATE || 
										targetTileId === TILE_IDS.BOMB ||
										targetTileId === TILE_IDS.GATE_ON ||
										targetTileId === TILE_IDS.GATE_OFF ||
										targetTileId === TILE_IDS.GATE_RED ||
										targetTileId === TILE_IDS.GATE_BLUE;

					if (!isValidTarget) {
						this.suggestions.add({
							id: `switch-bad-target-${key}-${i}`,
							title: 'Invalid Toggle Target',
							message: `Switch at (${x}, ${y}) toggles a non-targetable tile at (${tx}, ${ty}).`,
							severity: 'error',
							scope: 'validation',
							tileRect: {
								x: Math.min(x, tx),
								y: Math.min(y, ty),
								width: Math.abs(x - tx) + 1,
								height: Math.abs(y - ty) + 1
							}
						});
					}
				});
			}
		}

		// 2. Validate Portals
		for (const key in this.logic.portals) {
			const [x, y] = key.split(',').map(Number);
			const tileId = this.composeTileAt(x, y);
			const portal = this.logic.portals[key];
			const isPortalTile = tileId === TILE_IDS.PORTAL || 
								tileId === TILE_IDS.REDPORTAL || 
								tileId === TILE_IDS.BLUEPORTAL || 
								tileId === TILE_IDS.EXIT_PORTAL;

			if (!isPortalTile) {
				// Automatically fix by deleting the orphaned metadata
				delete this.logic.portals[key];

				this.suggestions.add({
					id: `portal-orphaned-fix-${key}`,
					title: 'Orphaned Portal Removed',
					message: `Metadata for a portal at (${x}, ${y}) was removed because the portal tile no longer exists.`,
					severity: 'info',
					scope: 'validation',
					tileRect: { x, y, width: 1, height: 1 }
				});
				continue; // Skip further validation for this deleted entry
			}

			if (portal.destination) {
				const dx = portal.destination.x;
				const dy = portal.destination.y;
				const destTileId = this.composeTileAt(dx, dy);
				const isDestPortal = destTileId === TILE_IDS.PORTAL || 
									destTileId === TILE_IDS.REDPORTAL || 
									destTileId === TILE_IDS.BLUEPORTAL || 
									destTileId === TILE_IDS.EXIT_PORTAL;

				if (!isDestPortal) {
					// Automatically fix by deleting destination
					delete portal.destination;
					
					this.suggestions.add({
						id: `portal-auto-fix-${key}`,
						title: 'Broken Link Pruned',
						message: `The link from portal at (${x}, ${y}) was removed because its destination was no longer a portal.`,
						severity: 'info',
						scope: 'validation',
						tileRect: { x, y, width: 1, height: 1 }
					});
				}
			}
		}

		return { valid: reports.length === 0, errors: reports };
	}

	/**
	 * Validate if the map is testable (has red/blue flags or spawns).
	 * @returns {{valid: boolean, message: string}}
	 */
	validateForTest() {
		let hasRed = false;
		let hasBlue = false;
		
		const width = this.meta.width;
		const height = this.meta.height;
		
		const redTiles = new Set([TILE_IDS.REDFLAG, TILE_IDS.REDSPAWN, TILE_IDS.REDPOTATO]);
		const blueTiles = new Set([TILE_IDS.BLUEFLAG, TILE_IDS.BLUESPAWN, TILE_IDS.BLUEPOTATO]);
		
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const tile = this.composeTileAt(x, y);
				if (redTiles.has(tile)) hasRed = true;
				if (blueTiles.has(tile)) hasBlue = true;
				if (hasRed && hasBlue) break;
			}
			if (hasRed && hasBlue) break;
		}
		
		if (!hasRed) return { valid: false, message: 'A map requires a red flag/potato or a red spawn tile to test.' };
		if (!hasBlue) return { valid: false, message: 'A map requires a blue flag/potato or a blue spawn tile to test.' };
		
		return { valid: true, message: 'Valid' };
	}

	/**
	 * Export to a TPMV binary (MessagePack + gzip).
	 * @returns {Uint8Array}
	 */
	exportTPMV() {
		return packTPMV(this.toSerializable());
	}

	/**
	 * Export to a TagPro-compatible PNG tilemap.
	 * @returns {Promise<Blob|null>}
	 */
	exportPNG() {
		const { width, height } = this.meta;
		const canvas = document.createElement('canvas');
		canvas.width = width;
		canvas.height = height;
		const ctx = canvas.getContext('2d');
		if (!ctx) return null;
		const imageData = ctx.createImageData(width, height);
		const data = imageData.data;
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const tileId = this.composeTileAt(x, y);
				const color = TILE_COLORS[tileId] || TILE_COLORS[TILE_IDS.BACKGROUND];
				const idx = (y * width + x) * 4;
				data[idx] = color.red;
				data[idx + 1] = color.green;
				data[idx + 2] = color.blue;
				data[idx + 3] = color.alpha ?? 255;
			}
		}
		ctx.putImageData(imageData, 0, 0);
		return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
	}

	/**
	 * Export TagPro logic JSON.
	 * On error, push a SuggestionsBoard item for the UI popup.
	 * @returns {object}
	 */
	exportJSON() {
		try {
			return this.logic.toJSON();
		} catch (error) {
			this.suggestions.add({
				id: 'export-json-error',
				title: 'Export failed',
				message: error?.message || 'Unknown error during exportJSON.',
				severity: 'error',
				scope: 'export'
			});
			throw error;
		}
	}

	/**
	 * Import TagPro logic JSON into this document.
	 * @param {object} json
	 */
	importJSON(json) {
		this.logic.fromJSON(json);
	}

	/**
	 * Import a TagPro PNG into the tile layers.
	 * Unknown tiles map to background and generate suggestions.
	 * @param {Blob|ImageData|HTMLImageElement|ImageBitmap} source
	 * @param {boolean} [autoResize=false]
	 * @returns {Promise<void>}
	 */
	async importPNG(source, autoResize = false) {
		let imageData = null;
		if (source instanceof ImageData) {
			imageData = source;
		} else {
			const bitmap = source instanceof ImageBitmap
				? source
				: await createImageBitmap(source);
			const canvas = document.createElement('canvas');
			canvas.width = bitmap.width;
			canvas.height = bitmap.height;
			const ctx = canvas.getContext('2d');
			if (!ctx) return;
			ctx.drawImage(bitmap, 0, 0);
			imageData = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
		}
		if (!imageData) return;

		const { width: imgWidth, height: imgHeight } = imageData;

		if (imgWidth !== this.meta.width || imgHeight !== this.meta.height) {
			if (autoResize) {
				this.resizeMap(imgWidth, imgHeight, 0, 0);
			} else {
				this.suggestions.add({
					id: 'import-png-size-mismatch',
					title: 'PNG size mismatch',
					message: `PNG is ${imgWidth}x${imgHeight}, map is ${this.meta.width}x${this.meta.height}.`,
					severity: 'error',
					scope: 'import'
				});
				return;
			}
		}

		const data = imageData.data;
		const width = this.meta.width;
		const height = this.meta.height;
		
		// Clear manual grid if we are doing a full import replacement
		// (optional, but usually desired for full PNG import)
		// For now we just overwrite.

		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const idx = (y * width + x) * 4;
				const key = COLOR_KEY(data[idx], data[idx + 1], data[idx + 2]);
				const tileId = COLOR_TO_TILE.get(key) ?? TILE_IDS.BACKGROUND;
				if (!COLOR_TO_TILE.has(key)) {
					this.suggestions.add({
						id: `unknown-tile-${x}-${y}`,
						title: 'Unknown tile color',
						message: `Unknown color at (${x}, ${y}). Mapped to background.`,
						severity: 'warning',
						scope: 'import'
					});
				}
				this.manualGrid.set(x, y, tileId);
			}
		}
	}

	/**
	 * Serialize MapDocument to a plain object for TPMV packing.
	 * @returns {object}
	 */
	toSerializable() {
		return {
			id: this.id,
			meta: { ...this.meta },
			layers: {
				auto: this.autoGrid.toSerializable(),
				manual: this.manualGrid.toSerializable()
			},
			logic: this.logic.toJSON(),
			vector: this.vectorScene.toSerializable(),
			symmetry: { ...this.symmetry }
		};
	}

	/**
	 * Hydrate MapDocument from a serialized object.
	 * @param {object} data
	 * @returns {MapDocument}
	 */
	static fromSerializable(data) {
		const width = data?.meta?.width ?? DEFAULTS.MAP_DIMENSIONS.x;
		const height = data?.meta?.height ?? DEFAULTS.MAP_DIMENSIONS.y;
		const doc = new MapDocument(width, height);
		Object.assign(doc.meta, data.meta || {});

		// Migration: Merge exists floor layer into manual
		if (data.layers?.floor) {
			const floorGrid = TileGrid.fromSerializable(data.layers.floor);
			for (let y = 0; y < height; y++) {
				for (let x = 0; x < width; x++) {
					const floorTile = floorGrid.get(x, y);
					if (floorTile && floorTile !== TILE_IDS.BACKGROUND) {
						doc.manualGrid.set(x, y, floorTile);
					}
				}
			}
		}

		if (data.layers?.auto) doc.autoGrid = TileGrid.fromSerializable(data.layers.auto);
		if (data.layers?.manual) {
			const manualGrid = TileGrid.fromSerializable(data.layers.manual);
			// Apply manual tiles over the migrated floor tiles
			for (let y = 0; y < height; y++) {
				for (let x = 0; x < width; x++) {
					const manualTile = manualGrid.get(x, y);
					if (manualTile && manualTile !== TILE_IDS.BACKGROUND) {
						doc.manualGrid.set(x, y, manualTile);
					}
				}
			}
		}
		if (data.logic) doc.logic.fromJSON(data.logic);
		if (data.vector) doc.vectorScene.fromSerializable(data.vector);
		if (data.symmetry) Object.assign(doc.symmetry, data.symmetry);
		return doc;
	}

	/**
	 * Import TPMV bytes into a MapDocument.
	 * @param {Uint8Array} bytes
	 * @returns {MapDocument}
	 */
	static fromTPMV(bytes) {
		const data = unpackTPMV(bytes);
		return MapDocument.fromSerializable(data);
	}

	/**
	 * Compose tile at a coordinate from floor/auto/manual layers.
	 * @param {number} x
	 * @param {number} y
	 * @returns {number}
	 */
	composeTileAt(x, y) {
		const auto = this.autoGrid.get(x, y);
		const manual = this.manualGrid.get(x, y);
		const normalize = (tileId) => {
			if (tileId === TILE_IDS.EXIT_PORTAL) return TILE_IDS.PORTAL;
			if (tileId === TILE_IDS.GATE_OFF || tileId === TILE_IDS.GATE_ON || tileId === TILE_IDS.GATE_RED || tileId === TILE_IDS.GATE_BLUE) {
				return TILE_IDS.GATE;
			}
			if (tileId === TILE_IDS.MARSBALL) return TILE_IDS.BACKGROUND;
			return tileId;
		};
		if (manual && manual !== TILE_IDS.BACKGROUND) return normalize(manual);
		if (auto && auto !== TILE_IDS.BACKGROUND) return normalize(auto);
		return TILE_IDS.BACKGROUND;
	}

	/**
	 * Update logic based on a tile change.
	 * @param {number} x
	 * @param {number} y
	 * @param {number} nextTile
	 * @param {number} prevTile
	 */
	updateLogicForTile(x, y, nextTile, prevTile) {
		const key = `${x},${y}`;
		const portalTiles = new Set([
			TILE_IDS.PORTAL,
			TILE_IDS.REDPORTAL,
			TILE_IDS.BLUEPORTAL,
			TILE_IDS.EXIT_PORTAL
		]);
		const gateStates = new Map([
			[TILE_IDS.GATE, 'off'],
			[TILE_IDS.GATE_OFF, 'off'],
			[TILE_IDS.GATE_ON, 'on'],
			[TILE_IDS.GATE_RED, 'red'],
			[TILE_IDS.GATE_BLUE, 'blue']
		]);
		const spawnTeams = new Map([
			[TILE_IDS.REDSPAWN, 'red'],
			[TILE_IDS.BLUESPAWN, 'blue']
		]);

		const removeAllAtPos = () => {
			delete this.logic.portals[key];
			delete this.logic.switches[key];
			delete this.logic.fields[key];
			this.logic.marsballs = this.logic.marsballs.filter(p => p.x !== x || p.y !== y);
			this.logic.spawnPoints.red = this.logic.spawnPoints.red.filter(p => p.x !== x || p.y !== y);
			this.logic.spawnPoints.blue = this.logic.spawnPoints.blue.filter(p => p.x !== x || p.y !== y);
		};

		if (prevTile !== undefined && prevTile !== nextTile) {
			removeAllAtPos();
		}

		if (portalTiles.has(nextTile)) {
			if (!this.logic.portals[key]) this.logic.portals[key] = {};
		}

		if (gateStates.has(nextTile)) {
			this.logic.fields[key] = { defaultState: gateStates.get(nextTile) };
		}

		if (nextTile === TILE_IDS.BUTTON) {
			if (!this.logic.switches[key]) this.logic.switches[key] = { toggle: [], timer: 0 };
		}

		if (spawnTeams.has(nextTile)) {
			const team = spawnTeams.get(nextTile);
			const list = this.logic.spawnPoints[team];
			if (!list.some(p => p.x === x && p.y === y)) {
				list.push({ x, y, radius: 1, weight: 1 });
			}
		}

		if (nextTile === TILE_IDS.MARSBALL) {
			if (!this.logic.marsballs.some(p => p.x === x && p.y === y)) {
				this.logic.marsballs.push({ x, y });
			}
		}
	}
}

/**
 * Basic metadata for a map.
 */
class MapMeta {
	constructor() {
		/** @type {string} */
		this.name = '';
		/** @type {number} */
		this.width = 0;
		/** @type {number} */
		this.height = 0;
		/** @type {string} */
		this.author = '';
		/** @type {string} */
		this.description = '';
		/** @type {Date} */
		this.createdAt = new Date(0);
		/** @type {Date} */
		this.updatedAt = new Date(0);
		/** @type {number|null} */
		this.fortunatemapsId = null;
	}
}

/**
 * SymmetrySettings defines the active symmetry mode.
 */
class SymmetrySettings {
	constructor() {
		/** @type {string} */
		this.mode = 'none';
	}

	/**
	 * Apply symmetry to a point.
	 * @param {Point} p
	 * @param {number} width
	 * @param {number} height
	 * @returns {Point[]}
	 */
	applyToPoint(p, width, height) {
		if (this.mode === 'rotational') {
			return [
				p,
				{ x: width - 1 - p.x, y: height - 1 - p.y }
			];
		}
		if (this.mode === 'horizontal') {
			return [
				p,
				{ x: width - 1 - p.x, y: p.y }
			];
		}
		return [p];
	}

	/**
	 * Apply symmetry to a rect.
	 * @param {Rect} r
	 * @param {number} width
	 * @param {number} height
	 * @returns {Rect[]}
	 */
	applyToRect(r, width, height) {
		if (this.mode === 'rotational') {
			return [
				r,
				{
					x: width - r.width - r.x,
					y: height - r.height - r.y,
					width: r.width,
					height: r.height
				}
			];
		}
		if (this.mode === 'horizontal') {
			return [
				r,
				{
					x: width - r.width - r.x,
					y: r.y,
					width: r.width,
					height: r.height
				}
			];
		}
		return [r];
	}
}

/**
 * DocumentEvents provides a lightweight event emitter for document changes.
 */
class DocumentEvents {
	constructor() {
		/** @type {Map<string, Set<Function>>} */
		this.listeners = new Map();
	}

	/**
	 * Subscribe to an event name.
	 * @param {string} name
	 * @param {Function} handler
	 */
	on(name, handler) {
		if (!this.listeners.has(name)) {
			this.listeners.set(name, new Set());
		}
		this.listeners.get(name).add(handler);
	}

	/**
	 * Unsubscribe from an event name.
	 * @param {string} name
	 * @param {Function} handler
	 */
	off(name, handler) {
		const set = this.listeners.get(name);
		if (!set) return;
		set.delete(handler);
		if (set.size === 0) this.listeners.delete(name);
	}

	/**
	 * Emit an event to listeners.
	 * @param {string} name
	 * @param {any} payload
	 */
	emit(name, payload) {
		const set = this.listeners.get(name);
		if (!set) return;
		for (const handler of set) {
			handler(payload);
		}
	}
}

/**
 * SuggestionsBoard stores validation and analysis items for the UI sidebar.
 */
class SuggestionsBoard {
	constructor() {
		/** @type {SuggestionItem[]} */
		this.items = [];
		this.hoveredId = null;
	}

	/**
	 * Add a suggestion item.
	 * @param {SuggestionItem} item
	 */
	add(item) {
		if (!item || !item.id) return;
		const existing = this.items.findIndex(i => i.id === item.id);
		if (existing >= 0) {
			this.items[existing] = item;
			return;
		}
		this.items.push(item);
	}

	/**
	 * Remove a suggestion by id.
	 * @param {string} id
	 */
	remove(id) {
		this.items = this.items.filter(item => item.id !== id);
	}

	/**
	 * Clear suggestions for a scope.
	 * @param {string} scope
	 */
	clear(scope) {
		if (!scope) {
			this.items = [];
			return;
		}
		this.items = this.items.filter(item => item.scope !== scope);
	}
}

export { MapDocument, MapMeta, SymmetrySettings, DocumentEvents, SuggestionsBoard };
