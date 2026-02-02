/**
 * WorkerProtocol defines the message schema for host <-> worker communication.
 */
const WORKER_PROTOCOL_VERSION = 1;

/**
 * Enumerates worker message types.
 */
const WorkerMessageType = {
	INIT: 'init',
	READY: 'ready',
	LOAD_TOOL: 'load-tool',
	LOAD_EFFECT: 'load-effect',
	UNLOAD_TOOL: 'unload-tool',
	UNLOAD_EFFECT: 'unload-effect',
	SET_ACTIVE_TOOL: 'set-active-tool',
	TOOL_EVENT: 'tool-event',
	EFFECT_EVENT: 'effect-event',
	APPLY_EVENTS: 'apply-events',
	REQUEST_SNAPSHOT: 'request-snapshot',
	SNAPSHOT: 'snapshot',
	ERROR: 'error'
};

/**
 * Create a message envelope.
 * @param {string} type
 * @param {any} payload
 * @returns {{version:number, type:string, payload:any, id:string}}
 */
function createWorkerMessage(type, payload) {
	return {
		version: WORKER_PROTOCOL_VERSION,
		type,
		payload,
		id: ''
	};
}

/**
 * Validate message envelope shape.
 * @param {any} message
 * @returns {boolean}
 */
function isWorkerMessage(message) {
	return !!message && typeof message === 'object' && typeof message.type === 'string';
}

export { WORKER_PROTOCOL_VERSION, WorkerMessageType, createWorkerMessage, isWorkerMessage };
