import { Tool } from '@/model/ToolSystem.js';
import { TILE_IDS } from '@/model/SETTINGS.js';

export default class EditTileTool extends Tool {
    constructor() {
        super();
        this.metadata.id = 'builtin.edit_tile';
        this.metadata.name = 'Edit Tile';
        this.metadata.namespace = 'builtin.tools';
        this.metadata.version = '0.1.0';
        this.metadata.author = 'builtin';
        this.metadata.description = 'Edit logic properties of interactable tiles like Buttons, Portals, and Spawns.';
    }

    onPointerDown(ctx, e) {
        if (e.button !== 0 || !ctx.doc) return;

        const x = e.tileX;
        const y = e.tileY;
        
        // Find the tile logic occupying this cell
        const tileId = ctx.doc.composeTileAt(x, y);

        // Map the tile to its edit modal type
        let modalType = null;
        
        switch (tileId) {
            case TILE_IDS.BUTTON:
                modalType = 'button';
                break;
            case TILE_IDS.PORTAL:
            case TILE_IDS.REDPORTAL:
            case TILE_IDS.BLUEPORTAL:
            case TILE_IDS.EXIT_PORTAL:
                modalType = 'portal';
                break;
            case TILE_IDS.REDSPAWN:
            case TILE_IDS.BLUESPAWN:
                modalType = 'spawn';
                break;
        }

        // Check if there's a registered spawn point here explicitly instead of just a tile graphic
        const logic = ctx.doc.logic;
        if (!modalType && logic) {
            const isSpawn = logic.spawnPoints.red.some(p => p.x === x && p.y === y) ||
                          logic.spawnPoints.blue.some(p => p.x === x && p.y === y);

            if (isSpawn) modalType = 'spawn';
        }

        // If no supported logic tile at this position, clear selection and exit
        if (!modalType) {
            ctx.api.editor.editingTile = null;
            ctx.api.editor.notifyChange();
            return;
        }

        ctx.api.editor.editingTile = { x, y, tileId, type: modalType };
        ctx.api.editor.notifyChange();
    }
}
