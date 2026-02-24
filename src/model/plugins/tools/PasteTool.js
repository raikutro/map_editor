import { Tool } from '@/model/ToolSystem.js';
import { TilePatch } from '@/model/TileGrid.js';
import { SCALED_TILE_SIZE } from '@/render/tileCanvasCache.js';
import { getSymmetryTile } from '@/model/tileRules.js';

export default class PasteTool extends Tool {
    constructor() {
        super();
        this.metadata.id = 'builtin.paste';
        this.metadata.name = 'Paste';
        this.metadata.namespace = 'builtin.tools.clipboard';
        this.metadata.version = '0.1.0';
        this.metadata.author = 'builtin';
        this.metadata.description = 'Paste copied tiles from clipboard.';
        
        this.isEnabled = false;
        this.previewRect = null;
    }

    onActivate(ctx) {
        if (!ctx.api.editor.clipboard) {
            this.isEnabled = false;
            return;
        }
        
        this.isEnabled = true;
        
        // Try to draw preview immediately based on previous hovered position if available
        const clipboard = ctx.api.editor.clipboard;
        const offsetX = Math.floor(clipboard.rect.width / 2);
        const offsetY = Math.floor(clipboard.rect.height / 2);

        // The MapDocument tracks the latest hovered tile globally in cursorPoint
        // or we can fallback to (0,0) if none known.
        const startX = (ctx.doc.cursorPoint?.x ?? 0) - offsetX;
        const startY = (ctx.doc.cursorPoint?.y ?? 0) - offsetY;
        updatePreview(ctx, { x: startX, y: startY }, clipboard); 
    }

    onPointerMove(ctx, e) {
        if (!ctx.api.editor.clipboard) {
            this.isEnabled = false;
            return;
        }

        this.isEnabled = true;
        const clipboard = ctx.api.editor.clipboard;
        const offsetX = Math.floor(clipboard.rect.width / 2);
        const offsetY = Math.floor(clipboard.rect.height / 2);

        const tileX = e.tileX - offsetX;
        const tileY = e.tileY - offsetY;
        
        updatePreview(ctx, { x: tileX, y: tileY }, clipboard);
    }

    onPointerDown(ctx, e) {
        if (e.button !== 0 || !this.isEnabled || !ctx.api.editor.clipboard) return;

        const clipboard = ctx.api.editor.clipboard;
        const offsetX = Math.floor(clipboard.rect.width / 2);
        const offsetY = Math.floor(clipboard.rect.height / 2);

        const tileX = e.tileX - offsetX;
        const tileY = e.tileY - offsetY;

        const layer = ctx.doc.manualGrid;
        
        let minX = ctx.doc.meta.width, minY = ctx.doc.meta.height, maxX = -1, maxY = -1;
        const changes = []; // Store {x, y, tileId}

        for (let y = 0; y < clipboard.rect.height; y++) {
            for (let x = 0; x < clipboard.rect.width; x++) {
                const mapX = tileX + x;
                const mapY = tileY + y;
                const idx = y * clipboard.rect.width + x;

                if (!isInBounds(ctx, mapX, mapY)) continue;

                const tileId = clipboard.data[idx];
                if (tileId !== 0) { // 0 represents the empty part of the lasso or transparent
                    const symPoints = ctx.doc.symmetry.applyToPoint({x: mapX, y: mapY}, ctx.doc.meta.width, ctx.doc.meta.height);
                    symPoints.forEach(symP => {
                        const targetTileId = (symP.x === mapX && symP.y === mapY) 
                            ? tileId 
                            : getSymmetryTile(tileId, ctx.doc.symmetry?.mode);
                        
                        changes.push({ x: symP.x, y: symP.y, tileId: targetTileId });
                        if (symP.x < minX) minX = symP.x;
                        if (symP.x > maxX) maxX = symP.x;
                        if (symP.y < minY) minY = symP.y;
                        if (symP.y > maxY) maxY = symP.y;
                    });
                }
            }
        }

        if (changes.length === 0) return;

        const patchWidth = maxX - minX + 1;
        const patchHeight = maxY - minY + 1;
        const patch = new TilePatch();
        patch.rect = { x: minX, y: minY, width: patchWidth, height: patchHeight };
        patch.data = new Uint16Array(patchWidth * patchHeight);

        // Pre-fill patch with existing tiles
        for (let py = 0; py < patchHeight; py++) {
            for (let px = 0; px < patchWidth; px++) {
                patch.data[py * patchWidth + px] = layer.get(minX + px, minY + py);
            }
        }

        // Apply changes
        for (const change of changes) {
            patch.data[(change.y - minY) * patchWidth + (change.x - minX)] = change.tileId;
        }

        ctx.history?.beginBatch('Paste tiles');
        ctx.api.applyTilePatch('manual', patch);
        ctx.history?.commitBatch();
    }

    onDeactivate(ctx) {
        this.isEnabled = false;
        ctx.doc.previewFill = null;
        ctx.api.editor.notifyChange();
    }
}

function updatePreview(ctx, start, clipboard) {
    if (!ctx.doc || !clipboard) return;
    
    const points = [];
    const width = clipboard.rect.width;
    const height = clipboard.rect.height;

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const tileId = clipboard.data[y * width + x];
            if (tileId !== 0) {
                const mapX = start.x + x;
                const mapY = start.y + y;
                const symPoints = ctx.doc.symmetry.applyToPoint({x: mapX, y: mapY}, ctx.doc.meta.width, ctx.doc.meta.height);
                symPoints.forEach(symP => {
                    const targetTileId = (symP.x === mapX && symP.y === mapY) 
                        ? tileId 
                        : getSymmetryTile(tileId, ctx.doc.symmetry?.mode);
                    points.push({ x: symP.x, y: symP.y, tileId: targetTileId });
                });
            }
        }
    }
    
    ctx.doc.previewFill = { points };
    ctx.api.editor.notifyChange();
}

function isInBounds(ctx, x, y) {
    return x >= 0 && y >= 0 && x < ctx.doc.meta.width && y < ctx.doc.meta.height;
}
