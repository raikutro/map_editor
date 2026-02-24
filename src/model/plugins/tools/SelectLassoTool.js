import { Tool } from '@/model/ToolSystem.js';
import { SCALED_TILE_SIZE } from '@/render/tileCanvasCache.js';

export default class SelectLassoTool extends Tool {
    constructor() {
        super();
        this.metadata.id = 'builtin.select_lasso';
        this.metadata.name = 'Lasso Select';
        this.metadata.namespace = 'builtin.tools.select';
        this.metadata.version = '0.1.0';
        this.metadata.author = 'builtin';
        this.metadata.description = 'Select a freehand region of tiles.';
        
        this.isDragging = false;
        this.points = [];
    }

    onPointerDown(ctx, e) {
        if (e.button !== 0) return;
        const tileX = Math.floor(e.localX / SCALED_TILE_SIZE);
        const tileY = Math.floor(e.localY / SCALED_TILE_SIZE);
        
        if (!isInBounds(ctx, tileX, tileY)) return;

        this.isDragging = true;
        this.points = [{ x: tileX, y: tileY }];
        updatePreview(ctx, this.points);
    }

    onPointerMove(ctx, e) {
        if (!this.isDragging) return;
        
        const tileX = Math.floor(e.localX / SCALED_TILE_SIZE);
        const tileY = Math.floor(e.localY / SCALED_TILE_SIZE);
        
        // Clamp to bounds visually for preview
        const clampedX = Math.max(0, Math.min(ctx.doc.meta.width - 1, tileX));
        const clampedY = Math.max(0, Math.min(ctx.doc.meta.height - 1, tileY));

        const lastPoint = this.points[this.points.length - 1];
        if (lastPoint.x !== clampedX || lastPoint.y !== clampedY) {
            this.points.push({ x: clampedX, y: clampedY });
            updatePreview(ctx, this.points);
        }
    }

    onPointerUp(ctx, e) {
        if (!this.isDragging) return;
        
        if (this.points.length > 2) {
            // Calculate bounding box
            let minX = this.points[0].x;
            let minY = this.points[0].y;
            let maxX = this.points[0].x;
            let maxY = this.points[0].y;

            for (const p of this.points) {
                if (p.x < minX) minX = p.x;
                if (p.x > maxX) maxX = p.x;
                if (p.y < minY) minY = p.y;
                if (p.y > maxY) maxY = p.y;
            }

            const width = maxX - minX + 1;
            const height = maxY - minY + 1;

            if (width > 0 && height > 0) {
                // Here we store the selection bounds. 
                // A true lasso would also store the polygon mask in the selection object.
                ctx.doc.selection.type = 'tiles';
                ctx.doc.selection.bounds = { x: minX, y: minY, width, height };
                ctx.doc.selection.mask = this.points; // Add the polygon for copy logic to use
            } else {
                ctx.doc.selection.clear();
            }
        } else {
            ctx.doc.selection.clear();
        }

        ctx.doc.previewFill = null;
        this.isDragging = false;
        this.points = [];

        ctx.api.editor.notifyChange();
    }

    onDeactivate(ctx) {
        this.isDragging = false;
        this.points = [];
        ctx.doc.previewFill = null;
        ctx.api.editor.notifyChange();
    }
}

function updatePreview(ctx, points) {
    if (!ctx.doc) return;
    
    // We use previewFill to just render the filled polygon area roughly on the map view
    // Or we could introduce a new preview type like previewPolygon.
    // Let's repurpose previewFill with all points. The MapView expects points to be {x,y,tileId}.
    ctx.doc.previewFill = {
        points: points.map(p => ({ x: p.x, y: p.y, tileId: 0 }))
    };
    ctx.api.editor.notifyChange();
}

function isInBounds(ctx, x, y) {
    return x >= 0 && y >= 0 && x < ctx.doc.meta.width && y < ctx.doc.meta.height;
}
