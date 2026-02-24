import { Tool } from '@/model/ToolSystem.js';
import { TilePatch } from '@/model/TileGrid.js';
import { TILE_IDS } from '@/model/SETTINGS.js';

export default class CutTool extends Tool {
    constructor() {
        super();
        this.metadata.id = 'builtin.cut';
        this.metadata.name = 'Cut';
        this.metadata.namespace = 'builtin.tools.clipboard';
        this.metadata.version = '0.1.0';
        this.metadata.author = 'builtin';
        this.metadata.description = 'Copy selected tiles to clipboard and remove them.';
        this.metadata.selectable = false; // Action tool
    }

    onActivate(ctx) {
        if (!ctx.doc || ctx.doc.selection.type !== 'tiles' || !ctx.doc.selection.bounds) {
            return;
        }

        // First copy the tiles into the clipboard
        ctx.api.tools.runAction('builtin.copy');

        // Then clear them from the map
        const bounds = ctx.doc.selection.bounds;
        const width = bounds.width;
        const height = bounds.height;
        const mask = ctx.doc.selection.mask;

        const manualLayer = ctx.doc.manualGrid;
        const autoLayer = ctx.doc.autoGrid;

        let minX = ctx.doc.meta.width, minY = ctx.doc.meta.height, maxX = -1, maxY = -1;
        const changes = []; // Store {x, y} to clear

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const mapX = bounds.x + x;
                const mapY = bounds.y + y;
                
                let isInside = true;
                if (mask) {
                    isInside = isPointInPolygon({ x: mapX, y: mapY }, mask);
                }
                
                if (isInside) {
                    const symPoints = ctx.doc.symmetry.applyToPoint({x: mapX, y: mapY}, ctx.doc.meta.width, ctx.doc.meta.height);
                    symPoints.forEach(symP => {
                        changes.push({ x: symP.x, y: symP.y });
                        if (symP.x < minX) minX = symP.x;
                        if (symP.x > maxX) maxX = symP.x;
                        if (symP.y < minY) minY = symP.y;
                        if (symP.y > maxY) maxY = symP.y;
                    });
                }
            }
        }

        if (changes.length === 0) {
            ctx.doc.selection.clear();
            ctx.api.editor.notifyChange();
            return;
        }

        const patchWidth = maxX - minX + 1;
        const patchHeight = maxY - minY + 1;

        const manualPatch = new TilePatch();
        manualPatch.rect = { x: minX, y: minY, width: patchWidth, height: patchHeight };
        manualPatch.data = new Uint16Array(patchWidth * patchHeight);

        const autoPatch = new TilePatch();
        autoPatch.rect = { x: minX, y: minY, width: patchWidth, height: patchHeight };
        autoPatch.data = new Uint16Array(patchWidth * patchHeight);
        
        // Pre-fill patches
        for (let py = 0; py < patchHeight; py++) {
            for (let px = 0; px < patchWidth; px++) {
                const idx = py * patchWidth + px;
                manualPatch.data[idx] = manualLayer.get(minX + px, minY + py);
                autoPatch.data[idx] = autoLayer.get(minX + px, minY + py);
            }
        }

        // Apply clears
        for (const change of changes) {
            const idx = (change.y - minY) * patchWidth + (change.x - minX);
            manualPatch.data[idx] = TILE_IDS.BACKGROUND;
            autoPatch.data[idx] = TILE_IDS.BACKGROUND;
        }
        
        ctx.history?.beginBatch('Cut tiles');
        ctx.api.applyTilePatch('manual', manualPatch);
        ctx.api.applyTilePatch('auto', autoPatch);
        ctx.history?.commitBatch();
        
        ctx.doc.selection.clear();
        ctx.api.editor.notifyChange();
    }
}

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
