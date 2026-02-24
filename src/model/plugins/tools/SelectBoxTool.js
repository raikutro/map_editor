import { Tool } from '@/model/ToolSystem.js';
import { SCALED_TILE_SIZE } from '@/render/tileCanvasCache.js';

export default class SelectBoxTool extends Tool {
    constructor() {
        super();
        this.metadata.id = 'builtin.select_box';
        this.metadata.name = 'Box Select';
        this.metadata.namespace = 'builtin.tools.select';
        this.metadata.version = '0.1.0';
        this.metadata.author = 'builtin';
        this.metadata.description = 'Select a rectangular region of tiles.';
        
        this.isDragging = false;
        this.startPoint = null;
    }

    onPointerDown(ctx, e) {
        if (e.button !== 0) return;
        const tileX = Math.floor(e.localX / SCALED_TILE_SIZE);
        const tileY = Math.floor(e.localY / SCALED_TILE_SIZE);
        
        if (!isInBounds(ctx, tileX, tileY)) return;

        this.isDragging = true;
        this.startPoint = { x: tileX, y: tileY };
        updatePreview(ctx, this.startPoint, this.startPoint);
    }

    onPointerMove(ctx, e) {
        if (!this.isDragging || !this.startPoint) return;
        
        const tileX = Math.floor(e.localX / SCALED_TILE_SIZE);
        const tileY = Math.floor(e.localY / SCALED_TILE_SIZE);
        
        // Clamp to bounds visually for preview
        const clampedX = Math.max(0, Math.min(ctx.doc.meta.width - 1, tileX));
        const clampedY = Math.max(0, Math.min(ctx.doc.meta.height - 1, tileY));

        updatePreview(ctx, this.startPoint, { x: clampedX, y: clampedY });
    }

    onPointerUp(ctx, e) {
        if (!this.isDragging || !this.startPoint) return;
        
        const tileX = Math.floor(e.localX / SCALED_TILE_SIZE);
        const tileY = Math.floor(e.localY / SCALED_TILE_SIZE);
        
        // Clamp to map bounds
        const clampedX = Math.max(0, Math.min(ctx.doc.meta.width - 1, tileX));
        const clampedY = Math.max(0, Math.min(ctx.doc.meta.height - 1, tileY));

        const minX = Math.min(this.startPoint.x, clampedX);
        const minY = Math.min(this.startPoint.y, clampedY);
        const maxX = Math.max(this.startPoint.x, clampedX);
        const maxY = Math.max(this.startPoint.y, clampedY);

        const width = maxX - minX + 1;
        const height = maxY - minY + 1;

        if (width > 0 && height > 0) {
            ctx.doc.selection.type = 'tiles';
            ctx.doc.selection.bounds = { x: minX, y: minY, width, height };
        } else {
            ctx.doc.selection.clear();
        }

        ctx.doc.previewRect = null;
        this.isDragging = false;
        this.startPoint = null;

        ctx.api.editor.notifyChange();
    }

    onDeactivate(ctx) {
        this.isDragging = false;
        this.startPoint = null;
        ctx.doc.previewRect = null;
        ctx.api.editor.notifyChange();
    }
}

function updatePreview(ctx, start, end) {
    if (!ctx.doc) return;
    ctx.doc.previewRect = {
        start: { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y) },
        end: { x: Math.max(start.x, end.x), y: Math.max(start.y, end.y) },
        filled: false,
        tileId: 0 // Optional, we don't necessarily show a tile id for selection
    };
    ctx.api.editor.notifyChange();
}

function isInBounds(ctx, x, y) {
    return x >= 0 && y >= 0 && x < ctx.doc.meta.width && y < ctx.doc.meta.height;
}
