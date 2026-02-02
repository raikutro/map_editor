import { WorkerMessageType, createWorkerMessage } from '@/model/WorkerProtocol.js';

const tools = new Map();
const effects = new Map();
let activeToolId = null;

function reply(type, payload, id) {
	postMessage({ ...createWorkerMessage(type, payload), id: id || '' });
}

function handleMessage(message) {
	switch (message.type) {
		case WorkerMessageType.INIT:
			reply(WorkerMessageType.READY, { ok: true }, message.id);
			break;
		case WorkerMessageType.LOAD_TOOL:
			tools.set(message.payload.id, message.payload);
			reply(WorkerMessageType.LOAD_TOOL, { ok: true }, message.id);
			break;
		case WorkerMessageType.LOAD_EFFECT:
			effects.set(message.payload.namespace, message.payload);
			reply(WorkerMessageType.LOAD_EFFECT, { ok: true }, message.id);
			break;
		case WorkerMessageType.UNLOAD_TOOL:
			tools.delete(message.payload.id);
			reply(WorkerMessageType.UNLOAD_TOOL, { ok: true }, message.id);
			break;
		case WorkerMessageType.UNLOAD_EFFECT:
			effects.delete(message.payload.namespace);
			reply(WorkerMessageType.UNLOAD_EFFECT, { ok: true }, message.id);
			break;
		case WorkerMessageType.SET_ACTIVE_TOOL:
			activeToolId = message.payload.id;
			reply(WorkerMessageType.SET_ACTIVE_TOOL, { ok: true }, message.id);
			break;
		case WorkerMessageType.TOOL_EVENT:
			// Placeholder: tool runtime will consume events here.
			reply(WorkerMessageType.TOOL_EVENT, { ok: true }, message.id);
			break;
		case WorkerMessageType.EFFECT_EVENT:
			// Placeholder: effect runtime will consume events here.
			reply(WorkerMessageType.EFFECT_EVENT, { ok: true }, message.id);
			break;
		case WorkerMessageType.APPLY_EVENTS:
			// Placeholder: apply event batches from worker side.
			reply(WorkerMessageType.APPLY_EVENTS, { ok: true }, message.id);
			break;
		case WorkerMessageType.REQUEST_SNAPSHOT:
			reply(WorkerMessageType.SNAPSHOT, { ok: true }, message.id);
			break;
		default:
			reply(WorkerMessageType.ERROR, { message: 'Unknown message type' }, message.id);
	}
}

self.onmessage = (event) => {
	try {
		handleMessage(event.data);
	} catch (error) {
		reply(WorkerMessageType.ERROR, { message: error?.message, stack: error?.stack });
	}
};

self.onerror = (event) => {
	reply(WorkerMessageType.ERROR, { message: event?.message || 'Worker error' });
};
