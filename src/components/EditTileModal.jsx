import React, { useState, useEffect } from 'react';
import { TILE_IDS } from '@/model/SETTINGS.js';

export default function EditTileModal({ editor, doc, onClose }) {
    const editingTile = editor.editingTile;
    if (!editingTile) return null;

    const [timer, setTimer] = useState(0);
    const [cooldown, setCooldown] = useState(20000);
    const [radius, setRadius] = useState(1);
    const [weight, setWeight] = useState(1);

    const key = `${editingTile.x},${editingTile.y}`;

    useEffect(() => {
        if (!doc.logic) return;

        if (editingTile.type === 'button') {
            const btnLogic = doc.logic.switches[key];
            if (btnLogic) {
                setTimer(btnLogic.timer ?? 0);
            } else {
                setTimer(0);
            }
        } else if (editingTile.type === 'portal') {
            const portalLogic = doc.logic.portals[key];
            if (portalLogic) {
                setCooldown(portalLogic.cooldown ?? 20000);
            } else {
                setCooldown(20000);
            }
        } else if (editingTile.type === 'spawn') {
            const isBlue = editingTile.tileId === TILE_IDS.BLUESPAWN || doc.logic.spawnPoints.blue.some(p => p.x === editingTile.x && p.y === editingTile.y);
            const team = isBlue ? 'blue' : 'red';
            const spawnData = doc.logic.spawnPoints[team].find(p => p.x === editingTile.x && p.y === editingTile.y);
            if (spawnData) {
                setRadius(spawnData.radius ?? 1);
                setWeight(spawnData.weight ?? 1);
            } else {
                setRadius(1);
                setWeight(1);
            }
        }
    }, [editingTile, doc, key]);

    const handleSave = () => {
        if (!doc.logic) return;
        
        doc.history?.beginBatch('Metadata Edit');

        const points = doc.symmetry.applyToPoint({ x: editingTile.x, y: editingTile.y }, doc.meta.width, doc.meta.height);

        points.forEach(p => {
            const pKey = `${p.x},${p.y}`;
            const tileId = doc.composeTileAt(p.x, p.y);

            if (editingTile.type === 'button') {
                if (tileId === TILE_IDS.BUTTON) {
                    if (!doc.logic.switches[pKey]) doc.logic.switches[pKey] = { toggle: [], timer: 0 };
                    doc.logic.switches[pKey].timer = Number(timer);
                }
            } else if (editingTile.type === 'portal') {
                if (tileId === TILE_IDS.PORTAL || tileId === TILE_IDS.REDPORTAL || tileId === TILE_IDS.BLUEPORTAL || tileId === TILE_IDS.EXIT_PORTAL) {
                    if (!doc.logic.portals[pKey]) doc.logic.portals[pKey] = {};
                    doc.logic.portals[pKey].cooldown = Number(cooldown);
                }
            } else if (editingTile.type === 'spawn') {
                // Determine team at this symmetrical point
                let team = null;
                if (tileId === TILE_IDS.REDSPAWN) team = 'red';
                else if (tileId === TILE_IDS.BLUESPAWN) team = 'blue';
                else {
                    // Fallback to searching logic if tile isn't explicitly a spawn tile
                    if (doc.logic.spawnPoints.red.some(sp => sp.x === p.x && sp.y === p.y)) team = 'red';
                    else if (doc.logic.spawnPoints.blue.some(sp => sp.x === p.x && sp.y === p.y)) team = 'blue';
                }

                if (team) {
                    let spawnData = doc.logic.spawnPoints[team].find(sp => sp.x === p.x && sp.y === p.y);
                    if (!spawnData) {
                        spawnData = { x: p.x, y: p.y, radius: Number(radius), weight: Number(weight) };
                        doc.logic.spawnPoints[team].push(spawnData);
                    } else {
                        spawnData.radius = Number(radius);
                        spawnData.weight = Number(weight);
                    }
                }
            }
        });

        doc.history?.commitBatch();
        editor.notifyChange();
        onClose();
    };

    const handleDelete = () => {
        if (!doc.logic) return;
        doc.history?.beginBatch('Metadata Reset');
        
        const points = doc.symmetry.applyToPoint({ x: editingTile.x, y: editingTile.y }, doc.meta.width, doc.meta.height);

        points.forEach(p => {
            const pKey = `${p.x},${p.y}`;
            if (editingTile.type === 'button') {
                delete doc.logic.switches[pKey];
            } else if (editingTile.type === 'portal') {
                delete doc.logic.portals[pKey];
            } else if (editingTile.type === 'spawn') {
                doc.logic.spawnPoints.red = doc.logic.spawnPoints.red.filter(sp => sp.x !== p.x || sp.y !== p.y);
                doc.logic.spawnPoints.blue = doc.logic.spawnPoints.blue.filter(sp => sp.x !== p.x || sp.y !== p.y);
            }
        });

        doc.history?.commitBatch();
        editor.notifyChange();
        onClose();
    };

    const getModalTitle = () => {
        if (editingTile.type === 'spawn') {
            const isBlue = editingTile.tileId === TILE_IDS.BLUESPAWN || doc.logic.spawnPoints.blue.some(p => p.x === editingTile.x && p.y === editingTile.y);
            return `Edit ${isBlue ? 'Blue' : 'Red'} Spawn Metadata`;
        }
        if (editingTile.type === 'portal') {
            let portalName = 'Portal';
            if (editingTile.tileId === TILE_IDS.REDPORTAL) portalName = 'Red Portal';
            else if (editingTile.tileId === TILE_IDS.BLUEPORTAL) portalName = 'Blue Portal';
            else if (editingTile.tileId === TILE_IDS.EXIT_PORTAL) portalName = 'Exit Portal';
            return `Edit ${portalName} Metadata`;
        }
        return `Edit ${editingTile.type.charAt(0).toUpperCase() + editingTile.type.slice(1)} Metadata`;
    };

    return (
        <>
            <div className="modal show" style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.5)' }} tabIndex="-1">
                <div className="modal-dialog modal-dialog-centered" onClick={e => e.stopPropagation()}>
                    <div className="modal-content text-bg-dark border-secondary shadow-lg">
                        <div className="modal-header border-secondary">
                            <h5 className="modal-title">{getModalTitle()}</h5>
                            <button type="button" className="btn-close btn-close-white" onClick={onClose}></button>
                        </div>
                        <div className="modal-body">
                            <p className="text-secondary small">Editing Tile at ({editingTile.x}, {editingTile.y})</p>
                            
                            {editingTile.type === 'button' && (
                                <div className="mb-3">
                                    <label className="form-label">Timer Mechanism</label>
                                    <input type="number" className="form-control bg-black text-white border-secondary" value={timer} onChange={e => setTimer(e.target.value)} />
                                    <small className="form-text text-muted">
                                        Positive = auto turns off X seconds after touch.<br/>
                                        0 = standard manual toggle behavior.<br/>
                                        Negative = button locked on forever.
                                    </small>
                                </div>
                            )}

                            {editingTile.type === 'portal' && (
                                <>
                                    <div className="mb-3">
                                        <label className="form-label">Cooldown (ms)</label>
                                        <input type="number" className="form-control bg-black text-white border-secondary" value={cooldown} onChange={e => setCooldown(e.target.value)} />
                                        <small className="form-text text-muted">Default is 20000ms. 0 for instant reuse.</small>
                                    </div>
                                </>
                            )}

                            {editingTile.type === 'spawn' && (
                                <>
                                    <div className="mb-3">
                                        <label className="form-label">Radius</label>
                                        <input type="number" className="form-control bg-black text-white border-secondary" value={radius} onChange={e => setRadius(e.target.value)} />
                                        <small className="form-text text-muted">Spread of spawn probabilities outwards from center.</small>
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label">Weight</label>
                                        <input type="number" className="form-control bg-black text-white border-secondary" value={weight} onChange={e => setWeight(e.target.value)} />
                                        <small className="form-text text-muted">Likelihood compared against other spawn points.</small>
                                    </div>
                                </>
                            )}
                        </div>
                        <div className="modal-footer border-secondary">
                            <button type="button" className="btn btn-outline-danger me-auto" onClick={handleDelete}>Delete Metadata</button>
                            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
                            <button type="button" className="btn btn-primary px-4" onClick={handleSave}>Save Changes</button>
                        </div>
                    </div>
                </div>
            </div>
            <div className="modal-backdrop show" style={{ opacity: 0.5 }}></div>
        </>
    );
}
