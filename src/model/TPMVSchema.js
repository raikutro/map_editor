/**
 * TPMVSchema defines the binary container for vector maps.
 */
const TPMV_MAGIC = 'TPMV';
const TPMV_VERSION = 1;
const TPMV_HEADER_SIZE = 16;

/**
 * Pack a document into TPMV bytes (MessagePack + gzip).
 * @param {object} doc
 * @returns {Uint8Array}
 */
function packTPMV(doc) {
	return new Uint8Array();
}

/**
 * Unpack TPMV bytes into a document object.
 * @param {Uint8Array} bytes
 * @returns {object}
 */
function unpackTPMV(bytes) {
	return {};
}

export { TPMV_MAGIC, TPMV_VERSION, TPMV_HEADER_SIZE, packTPMV, unpackTPMV };
