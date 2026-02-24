import { Tool } from '@/model/ToolSystem.js';
import { TilePatch } from '@/model/TileGrid.js';

export default class CopyTool extends Tool {
    constructor() {
        super();
        this.metadata.id = 'builtin.copy';
        this.metadata.name = 'Copy';
        this.metadata.namespace = 'builtin.tools.clipboard';
        this.metadata.version = '0.1.0';
        this.metadata.author = 'builtin';
        this.metadata.description = 'Copy selected tiles to clipboard.';
        this.metadata.selectable = false; // Action tool
    }

    onActivate(ctx) {
        if (!ctx.doc || ctx.doc.selection.type !== 'tiles' || !ctx.doc.selection.bounds) {
            return;
        }

        const bounds = ctx.doc.selection.bounds;
        const mask = ctx.doc.selection.mask; // Optional lasso polygon mask
        const width = bounds.width;
        const height = bounds.height;
        
        // We will copy the composed tiles. Alternatively, we could copy all layers, 
        // but composed is usually what users expect for simple tile copying. 
        // For a full editor, copying manual/auto/floor separately is better.
        // Let's copy from the manualGrid for now since that's the primary drawing layer.
        
        // Let's create a TilePatch for the manualGrid, autoGrid, and floorGrid?
        // Actually, returning a single TilePatch is easiest for a multi-layer paste if we store it as an object.
        // Let's stick to the active layer or a "composed" patch.
        // We'll just create a patch of composed tiles to paste onto the manual layer.
        
        const data = new Uint16Array(width * height);
        
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const mapX = bounds.x + x;
                const mapY = bounds.y + y;
                
                let isInside = true;
                if (mask) {
                    isInside = isPointInPolygon({ x: mapX, y: mapY }, mask);
                }
                
                if (isInside) {
                    data[y * width + x] = ctx.doc.composeTileAt(mapX, mapY);
                } else {
                    data[y * width + x] = 0; // 0 = ignore during paste
                }
            }
        }
        
        const patch = new TilePatch();
        patch.rect = { x: 0, y: 0, width, height }; // offset 0 for clipboard
        patch.data = data;

        // Store globally in Editor context
        ctx.api.editor.clipboard = patch;

        ctx.api.editor.notifyChange();
    }
}

// Ray-casting algorithm for point in polygon
function isPointInPolygon(point, vs) {
    let x = point.x, y = point.y;
    let inside = false;
    for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
        let xi = vs[i].x, yi = vs[i].y;
        let xj = vs[j].x, yj = vs[j].y;
        let intersect = ((yi > y) !== (yj > y))
            && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
        if (intersect) inside = !inside;
    }
    return inside;
}
