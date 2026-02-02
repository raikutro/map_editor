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
		/** @type {{red: SpawnLogic[], blue: SpawnLogic[]}} */
		this.spawnPoints = { red: [], blue: [] };
	}
}

/**
 * SwitchLogic describes a switch/button with toggled targets.
 */
class SwitchLogic {
	constructor() {
		/** @type {{pos: Point}[]} */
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

export { LogicDocument, SwitchLogic, FieldLogic, PortalLogic, SpawnLogic };
