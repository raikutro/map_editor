/**
 * LogicDocument stores TagPro .json metadata.
 */
class LogicDocument {
	constructor() {
		/** @type {Record<string, SwitchLogic>} */
		this.switches = {};
		/** @type {Record<string, FieldLogic>} */
		this.fields = {};
		/** @type {Record<string, PortalLogic>} */
		this.portals = {};
		/** @type {Point[]} */
		this.marsballs = [];
		/** @type {SpawnPoints} */
		this.spawnPoints = new SpawnPoints();
		/** @type {MapInfo} */
		this.info = new MapInfo();
	}

	/**
	 * Convert to TagPro logic JSON object.
	 * @returns {object}
	 */
	toJSON() {
		return {
			info: { ...this.info },
			switches: this.switches,
			fields: this.fields,
			portals: this.portals,
			marsballs: this.marsballs,
			spawnPoints: {
				red: this.spawnPoints.red,
				blue: this.spawnPoints.blue
			}
		};
	}

	/**
	 * Load from TagPro logic JSON object.
	 * @param {object} json
	 */
	fromJSON(json) {
		if (!json || typeof json !== 'object') return;
		if (json.info) Object.assign(this.info, json.info);
		this.switches = json.switches || {};
		this.fields = json.fields || {};
		this.portals = json.portals || {};
		this.marsballs = json.marsballs || [];
		this.spawnPoints = new SpawnPoints();
		if (json.spawnPoints?.red) this.spawnPoints.red = json.spawnPoints.red;
		if (json.spawnPoints?.blue) this.spawnPoints.blue = json.spawnPoints.blue;
	}

	/**
	 * Shift all logic coordinates by an offset.
	 * Removes any objects that fall outside the new dimensions.
	 * @param {number} offsetX
	 * @param {number} offsetY
	 * @param {number} width New width
	 * @param {number} height New height
	 */
	shift(offsetX, offsetY, width, height) {
		const isOutOfBounds = (x, y) => x < 0 || y < 0 || x >= width || y >= height;

		// 1. Shift object maps keyed by "x,y"
		const shiftMap = (map) => {
			const next = {};
			for (const key in map) {
				const [x, y] = key.split(',').map(Number);
				const nx = x + offsetX;
				const ny = y + offsetY;
				if (isOutOfBounds(nx, ny)) continue;
				next[`${nx},${ny}`] = map[key];
			}
			return next;
		};

		this.switches = shiftMap(this.switches);
		this.fields = shiftMap(this.fields);
		this.portals = shiftMap(this.portals);

		// 2. Shift nested coordinates within those objects
		for (const key in this.switches) {
			const sw = this.switches[key];
			if (sw.toggle) {
				sw.toggle = sw.toggle.filter(t => {
					t.pos.x += offsetX;
					t.pos.y += offsetY;
					return !isOutOfBounds(t.pos.x, t.pos.y);
				});
			}
		}

		for (const key in this.portals) {
			const p = this.portals[key];
			if (p.destination) {
				p.destination.x += offsetX;
				p.destination.y += offsetY;
				if (isOutOfBounds(p.destination.x, p.destination.y)) {
					delete p.destination;
				}
			}
		}

		// 3. Shift arrays of objects
		const shiftArray = (arr) => {
			return arr.filter(p => {
				p.x += offsetX;
				p.y += offsetY;
				return !isOutOfBounds(p.x, p.y);
			});
		};

		this.marsballs = shiftArray(this.marsballs);
		this.spawnPoints.red = shiftArray(this.spawnPoints.red);
		this.spawnPoints.blue = shiftArray(this.spawnPoints.blue);
	}
}

/**
 * SwitchLogic describes a switch/button with toggled targets.
 */
class SwitchLogic {
	constructor() {
		/** @type {ToggleTarget[]} */
		this.toggle = [];
		/** @type {number} */
		this.timer = 0;
	}
}

/**
 * FieldLogic describes gate field default state.
 */
class FieldLogic {
	constructor() {
		/** @type {string} */
		this.defaultState = 'off';
	}
}

/**
 * PortalLogic describes portal destinations and cooldown.
 */
class PortalLogic {
	constructor() {
		/** @type {Point} */
		this.destination = null;
		/** @type {number} */
		this.cooldown = 0;
	}
}

/**
 * SpawnPoints stores team spawn lists.
 */
class SpawnPoints {
	constructor() {
		/** @type {SpawnLogic[]} */
		this.red = [];
		/** @type {SpawnLogic[]} */
		this.blue = [];
	}
}

/**
 * MapInfo contains JSON info fields.
 */
class MapInfo {
	constructor() {
		/** @type {string} */
		this.name = '';
		/** @type {string} */
		this.author = '';
		/** @type {string} */
		this.gameMode = '';
		/** @type {boolean} */
		this.flagsArePotatoes = false;
		/** @type {number} */
		this.potatoTime = 0;
	}
}

/**
 * ToggleTarget describes a switch toggle target.
 */
class ToggleTarget {
	constructor() {
		/** @type {Point} */
		this.pos = null;
	}
}

/**
 * SpawnLogic describes a spawn point and radius.
 */
class SpawnLogic {
	constructor() {
		/** @type {number} */
		this.x = 0;
		/** @type {number} */
		this.y = 0;
		/** @type {number} */
		this.radius = 0;
		/** @type {number} */
		this.weight = 1;
	}
}

export {
	LogicDocument,
	SwitchLogic,
	FieldLogic,
	PortalLogic,
	SpawnPoints,
	MapInfo,
	ToggleTarget,
	SpawnLogic
};
