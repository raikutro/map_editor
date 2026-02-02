/**
 * WorkerBridge defines the host <-> worker message protocol.
 */
class WorkerBridge {
	constructor() {
		/** @type {Worker|null} */
		this.worker = null;
	}

	/**
	 * Start the worker and initialize protocol.
	 * @param {string} url
	 */
	start(url) {}

	/**
	 * Stop the worker.
	 */
	stop() {}

	/**
	 * Send a message to the worker.
	 * @param {object} message
	 */
	send(message) {}

	/**
	 * Register a message handler.
	 * @param {Function} handler
	 */
	onMessage(handler) {}
}

export { WorkerBridge };
