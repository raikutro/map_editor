import { Tool } from '@/model/ToolSystem.js';
import { SCALED_TILE_SIZE } from '@/render/tileCanvasCache.js';
import { LogicUpdateEvent } from '@/model/History.js';
import { TILE_IDS } from '@/model/SETTINGS.js';

export default class LinkingTool extends Tool {
    constructor() {
        super();
        this.metadata.id = 'builtin.linking';
        this.metadata.name = 'Link';
        this.metadata.namespace = 'builtin.tools.logic';
        this.metadata.version = '0.1.1';
        this.metadata.author = 'builtin';
        this.metadata.description = 'Link portals and buttons.';

        // State: null (idle) or { x, y, kind } (source selected)
        this.source = null;
    }

    onPointerDown(ctx, e) {
        if (e.button !== 0) return;
        const tileX = Math.floor(e.localX / SCALED_TILE_SIZE);
        const tileY = Math.floor(e.localY / SCALED_TILE_SIZE);

        const inBounds = isInBounds(ctx, tileX, tileY);

        // State 1: Select Source
        if (!this.source) {
            if (!inBounds) return;
            const tileId = getLogicTile(ctx, tileX, tileY);
            const kind = getLinkableKind(tileId);

            if (!kind) return;
            if (kind === 'portal' && isExitPortal(tileId)) return; // Exit portals cannot initiate links

            this.source = {
                start: { x: tileX, y: tileY },
                current: { x: tileX, y: tileY }, // For preview
                kind
            };
            updatePreview(ctx, this.source);
            return;
        }

        // State 2: Select Target or Cancel
        if (!inBounds) {
            if (this.source.kind === 'portal') {
                this.applyLink(ctx, this.source.start, null, 'portal');
            }
            this.source = null;
            updatePreview(ctx, null);
            return;
        }

        const targetId = getLogicTile(ctx, tileX, tileY);

        // If clicking empty space or invalid target, we cancel selection
        // But wait, what if we want to link a button to "nothing" (empty space)?
        // Buttons toggle things at a location. If there's nothing there, it's valid but useless.
        // Portals MUST link to a portal (per requirement/convention).

        const kind = this.source.kind;
        let validTarget = true;

        if (kind === 'portal') {
            if (getLinkableKind(targetId) !== 'portal') {
                validTarget = false;
                // If clicking into nowhere, clear the link
                this.applyLink(ctx, this.source.start, null, kind);
            }
        } else if (kind === 'button') {
            const isGate = targetId === TILE_IDS.GATE || targetId === TILE_IDS.GATE_ON || targetId === TILE_IDS.GATE_OFF || targetId === TILE_IDS.GATE_RED || targetId === TILE_IDS.GATE_BLUE;
            const isBomb = targetId === TILE_IDS.BOMB;
            if (!isGate && !isBomb) {
                validTarget = false;
            }
        }

        if (validTarget) {
            this.applyLink(ctx, this.source.start, { x: tileX, y: tileY }, kind);
        }

        // Reset state
        this.source = null;
        updatePreview(ctx, null);
    }

    onPointerMove(ctx, e) {
        if (!this.source) return;

        const tileX = Math.floor(e.localX / SCALED_TILE_SIZE);
        const tileY = Math.floor(e.localY / SCALED_TILE_SIZE);

        if (this.source.current.x !== tileX || this.source.current.y !== tileY) {
            this.source.current = { x: tileX, y: tileY };
            updatePreview(ctx, this.source);
        }
    }

    onPointerUp(ctx, e) {
        // No-op for click interaction
    }

    applyLink(ctx, start, end, kind) {
        ctx.history?.beginBatch('Link');
        const width = ctx.doc.meta.width;
        const height = ctx.doc.meta.height;
        const startPoints = ctx.doc.symmetry.applyToPoint(start, width, height);
        const endPoints = end ? ctx.doc.symmetry.applyToPoint(end, width, height) : null;

        let turnOn = undefined;
        if (end) {
            if (kind === 'button') {
                const key = `${start.x},${start.y}`;
                const switches = ctx.doc.logic.switches;
                const existing = switches[key] || { toggle: [] };
                const existingToggle = existing.toggle || [];
                const currentlyLinked = existingToggle.some(t => t.pos.x === end.x && t.pos.y === end.y);
                turnOn = !currentlyLinked;
            } else if (kind === 'portal') {
                const key = `${start.x},${start.y}`;
                const portal = ctx.doc.logic.portals[key];
                const currentlyLinked = portal?.destination?.x === end.x && portal?.destination?.y === end.y;
                turnOn = !currentlyLinked;
            }
        }

        for (let i = 0; i < startPoints.length; i++) {
            const s = startPoints[i];
            const e = endPoints ? endPoints[i] : null;

            // Validate symmetrical source
            const sTileId = getLogicTile(ctx, s.x, s.y);
            const sKind = getLinkableKind(sTileId);
            if (sKind !== kind) continue; // Skip if symmetrical source doesn't match type
            if (sKind === 'portal' && isExitPortal(sTileId)) continue;

            // Validate symmetrical target for portals
            if (kind === 'portal' && e) {
                const eTileId = getLogicTile(ctx, e.x, e.y);
                if (getLinkableKind(eTileId) !== 'portal') continue;
            }

            this.applySingleLink(ctx, s, e, kind, turnOn);
        }
        ctx.history?.commitBatch();
    }

    applySingleLink(ctx, start, end, kind, turnOn) {
        if (kind === 'portal') {
            const key = `${start.x},${start.y}`;
            const portals = ctx.doc.logic.portals;
            const existing = portals[key] || {};

            const event = new LogicUpdateEvent();
            event.kind = 'portal';
            event.key = key;
            event.before = { ...existing };
            
            const willClear = end === null || turnOn === false;

            if (willClear) {
                const next = { ...existing };
                delete next.destination;
                event.after = next;
            } else {
                event.after = { ...existing, destination: { x: end.x, y: end.y } };
            }

            ctx.history.push(event, ctx.doc);
        } else if (kind === 'button' && end) {
            const key = `${start.x},${start.y}`;
            const switches = ctx.doc.logic.switches;
            const existing = switches[key] || { toggle: [] };
            const existingToggle = existing.toggle || [];

            const targetIndex = existingToggle.findIndex(t => t.pos.x === end.x && t.pos.y === end.y);
            const currentlyLinked = targetIndex >= 0;
            const willLink = turnOn !== undefined ? turnOn : !currentlyLinked;

            if (currentlyLinked === willLink) {
                return;
            }

            const nextToggle = [...existingToggle];
            if (willLink) {
                nextToggle.push({ pos: { x: end.x, y: end.y } });
            } else {
                nextToggle.splice(targetIndex, 1);
            }

            const event = new LogicUpdateEvent();
            event.kind = 'switch';
            event.key = key;
            event.before = existing;
            event.after = { ...existing, toggle: nextToggle };

            ctx.history.push(event, ctx.doc);
        }
    }

    onDeactivate(ctx) {
        this.source = null;
        updatePreview(ctx, null);
    }
}

function updatePreview(ctx, drag) {
    if (!ctx.doc) return;
    ctx.doc.previewLink = drag ? { ...drag } : null;
    ctx.api.editor.notifyChange();
}

function isInBounds(ctx, x, y) {
    return x >= 0 && y >= 0 && x < ctx.doc.meta.width && y < ctx.doc.meta.height;
}

function getLogicTile(ctx, x, y) {
    // Logic tiles are arguably on the manual layer or just what is "there"
    // We usually check layers in order: manual -> auto -> floor?
    // But interactive elements are on manual/auto usually.
    let tile = ctx.doc.manualGrid.get(x, y);
    if (tile) return tile;
    tile = ctx.doc.autoGrid.get(x, y);
    return tile || 0;
}

function getLinkableKind(tileId) {
    if (tileId === TILE_IDS.BUTTON) return 'button';
    if (
        tileId === TILE_IDS.PORTAL ||
        tileId === TILE_IDS.REDPORTAL ||
        tileId === TILE_IDS.BLUEPORTAL ||
        tileId === TILE_IDS.EXIT_PORTAL
    ) return 'portal';
    return null;
}

function isExitPortal(tileId) {
    return tileId === TILE_IDS.EXIT_PORTAL;
}
