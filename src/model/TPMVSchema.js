/**
 * TPMVSchema defines the binary container for vector maps.
 */
import { pack, unpack } from 'msgpackr';
import { gzip, ungzip } from 'pako';

const TPMV_MAGIC = 'TPMV';
const TPMV_VERSION = 1;
const TPMV_HEADER_SIZE = 16;

/**
 * Pack a document into TPMV bytes (MessagePack + gzip).
 * Header layout (16 bytes):
 * 0-3: ASCII 'TPMV'
 * 4: version
 * 5-7: reserved
 * 8-11: payload length (uint32 LE)
 * 12-15: reserved
 * @param {object} doc
 * @returns {Uint8Array}
 */
function packTPMV(doc) {
	const packed = pack(doc);
	const compressed = gzip(packed);
	const header = new Uint8Array(TPMV_HEADER_SIZE);
	header[0] = TPMV_MAGIC.charCodeAt(0);
	header[1] = TPMV_MAGIC.charCodeAt(1);
	header[2] = TPMV_MAGIC.charCodeAt(2);
	header[3] = TPMV_MAGIC.charCodeAt(3);
	header[4] = TPMV_VERSION;
	const view = new DataView(header.buffer);
	view.setUint32(8, compressed.byteLength, true);
	const out = new Uint8Array(TPMV_HEADER_SIZE + compressed.byteLength);
	out.set(header, 0);
	out.set(compressed, TPMV_HEADER_SIZE);
	return out;
}

/**
 * Unpack TPMV bytes into a document object.
 * @param {Uint8Array} bytes
 * @returns {object}
 */
function unpackTPMV(bytes) {
	if (bytes.length < TPMV_HEADER_SIZE) {
		throw new Error('TPMV: file too small');
	}
	const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
	if (magic !== TPMV_MAGIC) {
		throw new Error('TPMV: invalid magic');
	}
	const version = bytes[4];
	if (version !== TPMV_VERSION) {
		throw new Error(`TPMV: unsupported version ${version}`);
	}
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const payloadLength = view.getUint32(8, true);
	const payload = bytes.slice(TPMV_HEADER_SIZE, TPMV_HEADER_SIZE + payloadLength);
	const inflated = ungzip(payload);
	return unpack(inflated);
}

export { TPMV_MAGIC, TPMV_VERSION, TPMV_HEADER_SIZE, packTPMV, unpackTPMV };
