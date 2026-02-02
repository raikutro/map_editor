const OD_UMV_PADDING = 4;
const abs = Math.abs;

function atOffset(buf, offset, length) {
	return new Proxy({}, {
		get(_target, attr) {
			if (attr === 'plus') {
				return (offset2) => atOffset(buf, offset + offset2, length);
			}
			const i = Number.parseInt(attr, 10);
			if (Number.isNaN(i)) return 0;
			const idx = offset + i;
			if (idx < 0 || idx >= length) return 0;
			return buf[idx];
		},
		set(_target, attr, value) {
			const i = Number.parseInt(attr, 10);
			if (Number.isNaN(i)) return false;
			const idx = offset + i;
			if (idx < 0 || idx >= length) return false;
			buf[idx] = value;
			return true;
		}
	});
}

function memset(dst, c, n) {
	for (let i = 0; i < n; i += 1) dst[i] = c;
}

function OD_COPY(dst, src, n) {
	for (let i = 0; i < n; i += 1) dst[i] = src[i];
}

function sinc_filter(s, stride) {
	return 20 * s[0] - 5 * s[1 * stride] + s[2 * stride];
}

function reconstruct_v(s, xstride, ystride, a, b, c, d) {
	let x;
	x = sinc_filter(s.plus(0 - 3 * ystride), -xstride) * a;
	x += sinc_filter(s.plus(0 - 2 * ystride), -xstride) * b;
	x += sinc_filter(s.plus(0 - 1 * ystride), -xstride) * c;
	x += sinc_filter(s.plus(0 - 0 * ystride), -xstride) * d;
	x += sinc_filter(s.plus(1 * xstride + 0 * ystride), xstride) * d;
	x += sinc_filter(s.plus(1 * xstride + 1 * ystride), xstride) * c;
	x += sinc_filter(s.plus(1 * xstride + 2 * ystride), xstride) * b;
	x += sinc_filter(s.plus(1 * xstride + 3 * ystride), xstride) * a;
	return (x + 16 * 16) >> (5 + 4);
}

function reconstruct_h(s, xstride, ystride, a, b, c, d) {
	let x;
	x = sinc_filter(s.plus(-3 * xstride), -ystride) * a;
	x += sinc_filter(s.plus(-2 * xstride), -ystride) * b;
	x += sinc_filter(s.plus(-1 * xstride), -ystride) * c;
	x += sinc_filter(s.plus(-0 * xstride), -ystride) * d;
	x += sinc_filter(s.plus(ystride + 0 * xstride), ystride) * d;
	x += sinc_filter(s.plus(ystride + 1 * xstride), ystride) * c;
	x += sinc_filter(s.plus(ystride + 2 * xstride), ystride) * b;
	x += sinc_filter(s.plus(ystride + 3 * xstride), ystride) * a;
	return (x + 16 * 16) >> (5 + 4);
}

// Original code by David Schleef: ./original/gstediupsample.c
function edi_hv(w, h, src, dst, src_stride, dst_stride) {
	const MARGIN = 3;
	const xpad = OD_UMV_PADDING;
	const ypad = OD_UMV_PADDING;
	let x;
	let y;
	let s = src;
	let d = dst.plus(-dst_stride * 2 * ypad);

	for (y = -ypad; y < h + ypad; y += 1) {
		memset(d.plus(-2 * xpad), s[0], 2 * xpad);
		if (y < MARGIN || y >= h - MARGIN - 1) {
			d[0] = s[0];
			d[1] = (20 * (s[0] + s[1]) - 5 * (s[0] + s[2]) + s[0] + s[3] + 16) >> 5;
			d[2] = s[1];
			d[3] = (20 * (s[1] + s[2]) - 5 * (s[0] + s[3]) + s[0] + s[4] + 16) >> 5;
			for (x = 2; x < w - 3; x += 1) {
				d[2 * x] = s[x];
				d[2 * x + 1] = (20 * (s[x] + s[x + 1])
					- 5 * (s[x - 1] + s[x + 2]) + s[x - 2] + s[x + 3] + 16) >> 5;
			}
			d[2 * x] = s[x];
			d[2 * x + 1] = (20 * (s[x] + s[x + 1])
				- 5 * (s[x - 1] + s[x + 2]) + s[x - 2] + s[x + 2] + 16) >> 5;
			x += 1;
			d[2 * x] = s[x];
			d[2 * x + 1] = (20 * (s[x] + s[x + 1])
				- 5 * (s[x - 1] + s[x + 1]) + s[x - 2] + s[x + 1] + 16) >> 5;
			x += 1;
			d[2 * x] = s[x];
			d[2 * x + 1] = (36 * s[x] - 5 * s[x - 1] + s[x - 2] + 16) >> 5;
			x += 1;
		} else {
			for (x = 0; x < w; x += 1) d[2 * x] = s[x];
		}
		memset(d.plus(2 * w), s[w - 1], 2 * xpad);
		if (y >= 0 && y < h - 1) s = s.plus(src_stride);
		else OD_COPY(d.plus(dst_stride - 2 * xpad), d.plus(-2 * xpad), 2 * (w + 2 * xpad));
		d = d.plus(2 * dst_stride);
	}

	d = dst.plus(dst_stride * 2 * MARGIN);
	for (y = MARGIN; y < h - MARGIN - 1; y += 1) {
		for (x = 0; x < 2 * w; x += 2) {
			let dx;
			let dy;
			let dx2;
			let v;

			dx = -d[-2 * dst_stride + x]
				- d[-2 * dst_stride + x + 2]
				+ d[2 * dst_stride + x]
				+ d[2 * dst_stride + x + 2];
			dx *= 2;

			dy = -d[-2 * dst_stride + x]
				- 2 * d[x]
				- d[2 * dst_stride + x]
				+ d[-2 * dst_stride + x + 2]
				+ 2 * d[x + 2]
				+ d[2 * dst_stride + x + 2];

			dx2 = -d[-2 * dst_stride + x]
				+ 2 * d[x]
				- d[2 * dst_stride + x]
				- d[-2 * dst_stride + x + 2]
				+ 2 * d[x + 2]
				- d[2 * dst_stride + x + 2];

			if (dy < 0) {
				dy = -dy;
				dx = -dx;
			}

			if (abs(dx) <= 4 * abs(dx2)) {
				v = (20 * (d[x] + d[x + 2])
					- 5 * (d[x - 2] + d[x + 4]) + d[x - 4] + d[x + 6] + 16) >> 5;
			} else if (dx < 0) {
				if (dx < -2 * dy) {
					v = reconstruct_v(d.plus(x), 2, 2 * dst_stride, 0, 0, 0, 16);
				} else if (dx < -dy) {
					v = reconstruct_v(d.plus(x), 2, 2 * dst_stride, 0, 0, 8, 8);
				} else if (2 * dx < -dy) {
					v = reconstruct_v(d.plus(x), 2, 2 * dst_stride, 0, 4, 8, 4);
				} else if (3 * dx < -dy) {
					v = reconstruct_v(d.plus(x), 2, 2 * dst_stride, 1, 7, 7, 1);
				} else {
					v = reconstruct_v(d.plus(x), 2, 2 * dst_stride, 4, 8, 4, 0);
				}
			} else {
				if (dx > 2 * dy) {
					v = reconstruct_v(d.plus(x), 2, -2 * dst_stride, 0, 0, 0, 16);
				} else if (dx > dy) {
					v = reconstruct_v(d.plus(x), 2, -2 * dst_stride, 0, 0, 8, 8);
				} else if (2 * dx > dy) {
					v = reconstruct_v(d.plus(x), 2, -2 * dst_stride, 0, 4, 8, 4);
				} else if (3 * dx > dy) {
					v = reconstruct_v(d.plus(x), 2, -2 * dst_stride, 1, 7, 7, 1);
				} else {
					v = reconstruct_v(d.plus(x), 2, -2 * dst_stride, 4, 8, 4, 0);
				}
			}
			d[x + 1] = v;
		}
		if (y >= 0 && y < h - 1) s = s.plus(src_stride);
		d = d.plus(2 * dst_stride);
	}

	d = dst;
	for (y = 0; y < h; y += 1) {
		const d0 = d;
		const d1 = d.plus(dst_stride);
		const d2 = d.plus(2 * dst_stride);
		const d4 = d.plus(4 * dst_stride);
		const d6 = d.plus(6 * dst_stride);
		const dm2 = d.plus(-2 * dst_stride);
		const dm4 = d.plus(-4 * dst_stride);

		for (x = -2 * xpad; x < 2 * w + 2 * xpad; x += 1) {
			if (x >= MARGIN && x < 2 * w - MARGIN - 1) {
				let dx;
				let dy;
				let dx2;
				let v;

				dx = -d0[x - 1]
					- d2[x - 1]
					+ d0[x + 1]
					+ d2[x + 1];
				dx *= 2;

				dy = -d0[x - 1]
					- 2 * d0[x]
					- d0[x + 1]
					+ d2[x - 1]
					+ 2 * d2[x]
					+ d2[x + 1];

				dx2 = -d0[x - 1]
					+ 2 * d0[x]
					- d0[x + 1]
					- d2[x - 1]
					+ 2 * d2[x]
					- d2[x + 1];

				if (dy < 0) {
					dy = -dy;
					dx = -dx;
				}

				if (abs(dx) <= 4 * abs(dx2)) {
					v = (20 * (d0[x] + d2[x])
						- 5 * (dm2[x] + d4[x]) + dm4[x] + d6[x] + 16) >> 5;
				} else if (dx < 0) {
					if (dx < -2 * dy) {
						v = reconstruct_h(d0.plus(x), 1, 2 * dst_stride, 0, 0, 0, 16);
					} else if (dx < -dy) {
						v = reconstruct_h(d0.plus(x), 1, 2 * dst_stride, 0, 0, 8, 8);
					} else if (2 * dx < -dy) {
						v = reconstruct_h(d0.plus(x), 1, 2 * dst_stride, 0, 4, 8, 4);
					} else if (3 * dx < -dy) {
						v = reconstruct_h(d0.plus(x), 1, 2 * dst_stride, 1, 7, 7, 1);
					} else {
						v = reconstruct_h(d0.plus(x), 1, 2 * dst_stride, 4, 8, 4, 0);
					}
				} else {
					if (dx > 2 * dy) {
						v = reconstruct_h(d2.plus(x), 1, -2 * dst_stride, 0, 0, 0, 16);
					} else if (dx > dy) {
						v = reconstruct_h(d2.plus(x), 1, -2 * dst_stride, 0, 0, 8, 8);
					} else if (2 * dx > dy) {
						v = reconstruct_h(d2.plus(x), 1, -2 * dst_stride, 0, 4, 8, 4);
					} else if (3 * dx > dy) {
						v = reconstruct_h(d2.plus(x), 1, -2 * dst_stride, 1, 7, 7, 1);
					} else {
						v = reconstruct_h(d2.plus(x), 1, -2 * dst_stride, 4, 8, 4, 0);
					}
				}
				d1[x] = v;
			} else {
				d1[x] = (20 * (d0[x] + d2[x])
					- 5 * (dm2[x] + d4[x]) + dm4[x] + d6[x] + 16) >> 5;
			}
		}
		d = d.plus(2 * dst_stride);
	}
}

function scaleChannel2xEDI(width, height, srcChannel) {
	const pad = OD_UMV_PADDING;
	const dstWidth = (width + pad * 2) * 2;
	const dstHeight = (height + pad * 2) * 2;
	const dstBuffer = new Uint8ClampedArray(dstWidth * dstHeight);
	const src = atOffset(srcChannel, 0, width * height);
	const dst = atOffset(dstBuffer, (pad * 2) * dstWidth + pad * 2, dstWidth * dstHeight);
	edi_hv(width, height, src, dst, width, dstWidth);

	const outWidth = width * 2;
	const outHeight = height * 2;
	const out = new Uint8ClampedArray(outWidth * outHeight);
	for (let y = 0; y < outHeight; y += 1) {
		const srcRow = (y + pad * 2) * dstWidth + pad * 2;
		const dstRow = y * outWidth;
		out.set(dstBuffer.subarray(srcRow, srcRow + outWidth), dstRow);
	}
	return out;
}

function scaleCanvas2xEDI(sourceCanvas) {
	const width = sourceCanvas.width;
	const height = sourceCanvas.height;
	const ctx = sourceCanvas.getContext('2d');
	if (!ctx) return null;
	const imageData = ctx.getImageData(0, 0, width, height);
	const src = imageData.data;
	const total = width * height;
	const r = new Uint8ClampedArray(total);
	const g = new Uint8ClampedArray(total);
	const b = new Uint8ClampedArray(total);
	const a = new Uint8ClampedArray(total);
	for (let i = 0, p = 0; i < src.length; i += 4, p += 1) {
		r[p] = src[i];
		g[p] = src[i + 1];
		b[p] = src[i + 2];
		a[p] = src[i + 3];
	}
	const r2 = scaleChannel2xEDI(width, height, r);
	const g2 = scaleChannel2xEDI(width, height, g);
	const b2 = scaleChannel2xEDI(width, height, b);
	const a2 = scaleChannel2xEDI(width, height, a);
	const outWidth = width * 2;
	const outHeight = height * 2;
	const out = new Uint8ClampedArray(outWidth * outHeight * 4);
	for (let p = 0, i = 0; p < r2.length; p += 1, i += 4) {
		out[i] = r2[p];
		out[i + 1] = g2[p];
		out[i + 2] = b2[p];
		out[i + 3] = a2[p];
	}
	const outCanvas = document.createElement('canvas');
	outCanvas.width = outWidth;
	outCanvas.height = outHeight;
	const outCtx = outCanvas.getContext('2d');
	if (!outCtx) return null;
	outCtx.putImageData(new ImageData(out, outWidth, outHeight), 0, 0);
	return outCanvas;
}

export { scaleCanvas2xEDI };
