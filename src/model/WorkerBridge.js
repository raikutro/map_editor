/**
 * WorkerBridge defines the host <-> worker message protocol.
 */
class WorkerBridge {
	constructor() {
		/** @type {Worker|null} */
		this.worker = null;
		/** @type {Set<Function>} */
		this.listeners = new Set();
	}

	/**
	 * Start the worker and initialize protocol.
	 * @param {string} url
	 */
	start(url) {
		if (this.worker) return;
		this.worker = new Worker(url, { type: 'module' });
		this.worker.onmessage = (event) => {
			for (const handler of this.listeners) {
				handler(event.data);
			}
		};
		this.worker.onerror = (event) => {
			// Forward errors to listeners
			for (const handler of this.listeners) {
				handler({ type: 'error', payload: { message: event?.message } });
			}
		};
	}

	/**
	 * Stop the worker.
	 */
	stop() {
		if (!this.worker) return;
		this.worker.terminate();
		this.worker = null;
	}

	/**
	 * Send a message to the worker.
	 * @param {object} message
	 */
	send(message) {
		if (!this.worker) return;
		this.worker.postMessage(message);
	}

	/**
	 * Register a message handler.
	 * @param {Function} handler
	 */
	onMessage(handler) {
		this.listeners.add(handler);
		return () => this.listeners.delete(handler);
	}
}

export { WorkerBridge };
