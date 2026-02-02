/**
 * CollabState tracks current collaboration session state.
 */
class CollabState {
	constructor() {
		/** @type {string} */
		this.sessionId = '';
		/** @type {UserPresence[]} */
		this.users = [];
		/** @type {string} */
		this.policy = 'last-write-wins';
		/** @type {boolean} */
		this.isHost = false;
	}

	/**
	 * Connect to a collaboration session.
	 * @param {string} password
	 */
	connect(password) {}

	/**
	 * Disconnect from a collaboration session.
	 */
	disconnect() {}
}

/**
 * UserPresence describes a remote cursor/user.
 */
class UserPresence {
	constructor() {
		/** @type {string} */
		this.userId = '';
		/** @type {string} */
		this.name = '';
		/** @type {string} */
		this.color = '#000000';
		/** @type {Point} */
		this.cursor = null;
		/** @type {Selection} */
		this.selection = null;
	}
}

/**
 * CollabBridge handles socket.io message exchange.
 */
class CollabBridge {
	constructor() {
		/** @type {any} */
		this.socket = null;
	}

	/**
	 * Broadcast an event to peers.
	 * @param {Event} event
	 */
	broadcastEvent(event) {}

	/**
	 * Broadcast cursor or presence updates.
	 * @param {UserPresence} presence
	 */
	broadcastCursor(presence) {}

	/**
	 * Receive and apply an event from peers.
	 * @param {Event} event
	 */
	receive(event) {}
}

export { CollabState, UserPresence, CollabBridge };
