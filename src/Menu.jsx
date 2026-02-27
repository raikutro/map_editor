import { useEffect, useMemo, useRef, useState } from 'react'
import { TILE_COLORS, TILE_IDS, FORTUNATEMAPS_URL, TAGPRO_TEST_SERVERS } from '@/model/SETTINGS.js';
import '@/main.css'

export default function Menu({
	editor,
	doc,
	tools,
	hotkeys,
	visibility,
	activeToolId,
	onHotkeyChange,
	onVisibilityChange,
	onCaptureChange,
	toolOrder,
	onMoveTool
}) {
	const [showToolsModal, setShowToolsModal] = useState(false);
	const [showMetadataModal, setShowMetadataModal] = useState(false);
	const [showResizeModal, setShowResizeModal] = useState(false);
	const [showStorageModal, setShowStorageModal] = useState(false);
	const [showFormatModal, setShowFormatModal] = useState(false);
	const [showFortunateModal, setShowFortunateModal] = useState(false);
	const [showTestModal, setShowTestModal] = useState(false);
	const [search, setSearch] = useState('');
	const [captureToolId, setCaptureToolId] = useState(null);
	const [metaForm, setMetaForm] = useState({
		name: '',
		author: '',
		description: '',
		gameMode: 'normal',
		potatoTime: '0'
	});
	const [metaError, setMetaError] = useState('');
	const [resizeForm, setResizeForm] = useState({
		width: 0,
		height: 0,
		offsetX: 0,
		offsetY: 0
	});
	const [savedMaps, setSavedMaps] = useState([]);
	const [storageInfo, setStorageInfo] = useState({ used: 0, free: 0, total: 0 });
	const [storageSearch, setStorageSearch] = useState('');
	const [fortunateId, setFortunateId] = useState('');
	const [fortunateUnlisted, setFortunateUnlisted] = useState(false);
	const [previewImageUrl, setPreviewImageUrl] = useState(null);
	const hasAutoLoadedRef = useRef(false);
	const metadataInitRef = useRef(false);
	const {
		refreshStorageState,
		saveCurrentMap,
		saveAutosave,
		deleteSavedMap,
		loadSavedMap,
		replaceSavedMap
	} = MenuStorageHelpers({
		editor,
		doc,
		setSavedMaps,
		setStorageInfo
	});

	const filteredSavedMaps = useMemo(() => {
		const query = storageSearch.trim().toLowerCase();
		if (!query) return savedMaps;
		return savedMaps.filter(entry => (entry.name || '').toLowerCase().includes(query));
	}, [savedMaps, storageSearch]);

	useEffect(() => {
		if (!doc) return;
		const interval = setInterval(() => {
			saveAutosave();
		}, 60_000);
		return () => clearInterval(interval);
	}, [doc, saveAutosave]);

	useEffect(() => {
		if (!doc || hasAutoLoadedRef.current) return;
		hasAutoLoadedRef.current = true;
		const raw = typeof window !== 'undefined' && window.localStorage
			? window.localStorage.getItem(AUTOSAVE_KEY)
			: null;
		if (raw) {
			loadSavedMap(AUTOSAVE_ID);
		}
	}, [doc, loadSavedMap]);

	useEffect(() => {
		if (!doc) return;
		const handleUnload = () => saveAutosave();
		window.addEventListener('beforeunload', handleUnload);
		return () => window.removeEventListener('beforeunload', handleUnload);
	}, [doc, saveAutosave]);
	const [isDraggingFrame, setIsDraggingFrame] = useState(false);
	const dragStartRef = useRef(null);

	useEffect(() => {
		onCaptureChange?.(Boolean(captureToolId));
	}, [captureToolId, onCaptureChange]);

	useEffect(() => {
		if (!showMetadataModal || !doc || metadataInitRef.current) return;
		metadataInitRef.current = true;
		setMetaForm({
			name: doc.meta?.name || '',
			author: doc.meta?.author || '',
			description: doc.meta?.description || '',
			gameMode: doc.logic?.info?.gameMode || 'normal',
			potatoTime: doc.logic?.info?.potatoTime?.toString() || '0'
		});
		setMetaError('');
	}, [showMetadataModal, doc]);

	useEffect(() => {
		if (showMetadataModal) return;
		metadataInitRef.current = false;
	}, [showMetadataModal]);

	useEffect(() => {
		if (showResizeModal && doc) {
			let url = null;
			doc.exportPNG().then(blob => {
				if (blob) {
					url = URL.createObjectURL(blob);
					setPreviewImageUrl(url);
				}
			});
			return () => {
				if (url) {
					URL.revokeObjectURL(url);
					setPreviewImageUrl(null);
				}
			};
		}
	}, [showResizeModal, doc]);

	useEffect(() => {
		if (!showResizeModal) {
			setResizeForm({
				width: doc ? doc.meta.width : 0,
				height: doc ? doc.meta.height : 0,
				offsetX: 0,
				offsetY: 0
			});
		}
	}, [showResizeModal, doc]);

	useEffect(() => {
		if (!showStorageModal) return;
		refreshStorageState();
	}, [showStorageModal]);

	useEffect(() => {
		if (!captureToolId) return;
		const onKeyDown = (event) => {
			event.preventDefault();
			event.stopPropagation();
			if (event.key === 'Escape') {
				setCaptureToolId(null);
				return;
			}
			if ((event.key === 'Backspace' || event.key === 'Delete') && !event.ctrlKey && !event.metaKey && !event.altKey) {
				onHotkeyChange?.(captureToolId, '');
				setCaptureToolId(null);
				return;
			}
			const combo = buildKeyCombo(event);
			if (!combo) return;
			onHotkeyChange?.(captureToolId, combo);
			setCaptureToolId(null);
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, [captureToolId, onHotkeyChange]);

	const filteredTools = useMemo(() => {
		const query = search.trim().toLowerCase();
		const scoped = !query ? tools : tools.filter((tool) => {
			const fields = [
				tool.metadata.name,
				tool.metadata.id,
				tool.metadata.namespace,
				tool.metadata.description,
				tool.metadata.author
			].filter(Boolean).join(' ').toLowerCase();
			return fields.includes(query);
		});
		const namespaces = scoped.map(tool => tool.metadata.namespace || tool.metadata.id);
		const ordered = normalizeToolOrder(toolOrder, namespaces);
		const index = new Map(ordered.map((name, idx) => [name, idx]));
		return [...scoped].sort((a, b) => {
			const aName = a.metadata.namespace || a.metadata.id;
			const bName = b.metadata.namespace || b.metadata.id;
			const ai = index.has(aName) ? index.get(aName) : Number.MAX_SAFE_INTEGER;
			const bi = index.has(bName) ? index.get(bName) : Number.MAX_SAFE_INTEGER;
			if (ai !== bi) return ai - bi;
			return a.metadata.name.localeCompare(b.metadata.name);
		});
	}, [tools, search, toolOrder]);

	const conflictMap = useMemo(() => {
		const map = new Map();
		Object.entries(hotkeys || {}).forEach(([toolId, combo]) => {
			if (!combo) return;
			if (!map.has(combo)) map.set(combo, []);
			map.get(combo).push(toolId);
		});
		return map;
	}, [hotkeys]);

	const orderedNamespaces = useMemo(() => {
		const namespaces = filteredTools.map(tool => tool.metadata.namespace || tool.metadata.id);
		return normalizeToolOrder(toolOrder, namespaces);
	}, [filteredTools, toolOrder]);

	function normalizeToolOrder(order, namespaces) {
		const set = new Set(namespaces);
		const next = (order || []).filter(name => set.has(name));
		namespaces.forEach((name) => {
			if (!next.includes(name)) next.push(name);
		});
		return next;
	}

	return (
		<div className="map-menu-options mb-2">
			<div className="map-menu-options-item dropdown file-menu">
				<button className="btn btn-secondary dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">
					File
				</button>
				<ul className="dropdown-menu">
					<li><button className="dropdown-item" onClick={() => setShowStorageModal(true)}>Local Storage</button></li>
					<li><hr className="dropdown-divider" /></li>
					<li><button className="dropdown-item" onClick={() => setShowFormatModal(true)}>PNG/JSON</button></li>
					<li><hr className="dropdown-divider" /></li>
					<li><button className="dropdown-item" onClick={() => setShowFortunateModal(true)}>FortunateMaps</button></li>
				</ul>
			</div>
			<div className="map-menu-options-item dropdown file-menu">
				<button className="btn btn-secondary dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">
					Map
				</button>
				<ul className="dropdown-menu">
					<li><button className="dropdown-item" onClick={() => setShowTestModal(true)}>Test Map</button></li>
					<li><button className="dropdown-item" onClick={() => setShowResizeModal(true)}>Resize</button></li>
					<li><button className="dropdown-item" onClick={() => setShowMetadataModal(true)}>Metadata</button></li>
				</ul>
			</div>
			<div className="map-menu-options-item dropdown file-menu">
				<button className="btn btn-secondary dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">
					Editor
				</button>
				<ul className="dropdown-menu">
					<li><button className="dropdown-item" onClick={() => setShowToolsModal(true)}>Tools</button></li>
					<li><button className="dropdown-item">Help</button></li>
				</ul>
			</div>
			{showToolsModal && (
				<div className="tools-modal-backdrop">
					<div className="tools-modal" onClick={(event) => event.stopPropagation()}>
						<div className="tools-modal-header">
							<h3>Tool Hotkeys</h3>
							<button type="button" className="modal-close" onClick={() => setShowToolsModal(false)}>×</button>
						</div>
						<div className="tools-modal-search">
							<input
								type="text"
								placeholder="Search tools..."
								value={search}
								onChange={(event) => setSearch(event.target.value)}
							/>
						</div>
						<div className="tools-modal-list">
							{filteredTools.map((tool) => {
								const combo = hotkeys?.[tool.metadata.id] || '';
								const conflicts = combo && (conflictMap.get(combo)?.length || 0) > 1;
								const isCapturing = captureToolId === tool.metadata.id;
								const isVisible = visibility?.[tool.metadata.id] !== false;
								const namespace = tool.metadata.namespace || tool.metadata.id;
								const orderIndex = orderedNamespaces.indexOf(namespace);
								const isFirst = orderIndex <= 0;
								const isLast = orderIndex < 0 || orderIndex >= orderedNamespaces.length - 1;
								return (
									<div key={tool.metadata.id} className="tool-card">
										<div className="tool-card-header">
											<div className="tool-card-title">{tool.metadata.name || tool.metadata.id}</div>
											<div className="tool-card-actions">
												<button
													type="button"
													className={`tool-hotkey-btn ${conflicts ? 'conflict' : ''}`}
													onClick={() => setCaptureToolId(tool.metadata.id)}
												>
													{isCapturing ? 'Press keys…' : (combo || 'Set hotkey')}
												</button>
											</div>
										</div>
										<div className="tool-card-body">
											<div className="tool-card-grid">
												<div className="tool-card-col tool-card-col-info">
													<div className="tool-card-meta"><span>ID:</span> {tool.metadata.id}</div>
													{tool.metadata.namespace && (
														<div className="tool-card-meta"><span>Namespace:</span> {tool.metadata.namespace}</div>
													)}
													{tool.metadata.version && (
														<div className="tool-card-meta"><span>Version:</span> {tool.metadata.version}</div>
													)}
													{tool.metadata.author && (
														<div className="tool-card-meta"><span>Author:</span> {tool.metadata.author}</div>
													)}
													{tool.metadata.description && (
														<div className="tool-card-description">{tool.metadata.description}</div>
													)}
												</div>
												<div className="tool-card-col tool-card-col-actions">
													<div className="tool-card-order">
														<button
															type="button"
															className="tool-card-move"
															disabled={isFirst}
															onClick={() => onMoveTool?.(namespace, 'up')}
														>
															Move up
														</button>
														<button
															type="button"
															className="tool-card-move"
															disabled={isLast}
															onClick={() => onMoveTool?.(namespace, 'down')}
														>
															Move down
														</button>
													</div>
													<button
														type="button"
														className="tool-card-settings"
													>
														Settings
													</button>
													<button
														type="button"
														className={`tool-card-toggle ${isVisible ? '' : 'inactive'}`}
														onClick={() => onVisibilityChange?.(tool.metadata.id, !isVisible)}
													>
														{isVisible ? 'Hide' : 'Show'}
													</button>
												</div>
											</div>
										</div>
									</div>
								);
							})}
							{filteredTools.length === 0 && (
								<div className="tools-modal-empty">
									No tools match your search.
								</div>
							)}
						</div>
					</div>
				</div>
			)}
			{showMetadataModal && (
				<div className="tools-modal-backdrop">
					<div className="metadata-modal storage-modal" onClick={(event) => event.stopPropagation()}>
						<div className="tools-modal-header">
							<h3>Map Metadata</h3>
							<button type="button" className="modal-close" onClick={() => setShowMetadataModal(false)}>×</button>
						</div>
						<div className="metadata-modal-body">
							<label className="metadata-field">
								<span>Name</span>
								<input
									type="text"
									value={metaForm.name}
									onChange={(event) => setMetaForm(prev => ({ ...prev, name: event.target.value }))}
								/>
							</label>
							<label className="metadata-field">
								<span>Author</span>
								<input
									type="text"
									value={metaForm.author}
									onChange={(event) => setMetaForm(prev => ({ ...prev, author: event.target.value }))}
								/>
							</label>
							<label className="metadata-field">
								<span>Description</span>
								<textarea
									rows="4"
									value={metaForm.description}
									onChange={(event) => setMetaForm(prev => ({ ...prev, description: event.target.value }))}
								/>
							</label>
							<div className="form-group">
								<label>Map Settings</label>
								<label className="metadata-field">
									<div className="input-group">
										<span className="input-group-text">Game Mode</span>
										<select
											className="form-select"
											value={metaForm.gameMode}
											onChange={(event) => setMetaForm(prev => ({ ...prev, gameMode: event.target.value }))}
										>
											<option value="normal">Normal (Red vs Blue, no gravity)</option>
											<option value="gravity">Gravity (FFA, gravity enabled)</option>
											<option value="gravityCTF">Team Gravity (Red vs Blue, gravity enabled)</option>
										</select>
									</div>
								</label>
								<div>
									<label className="radioLabel inline" title="Hold time limit for any potatoes in milliseconds">
										<div className="input-group">
											<span className="input-group-text">Potato Timer (ms)</span>
											<input
												type="text"
												className="form-control"
												inputMode="numeric"
												pattern="[0-9]*"
												placeholder="0"
												value={metaForm.potatoTime}
												onChange={(event) => {
													setMetaForm(prev => ({
														...prev,
														potatoTime: event.target.value
													}));
													setMetaError('');
												}}
											/>
										</div>
									</label>
								</div>
							</div>
						</div>
						<div className="metadata-modal-footer">
							{metaError && <div className="metadata-error">{metaError}</div>}
							<button
								type="button"
								className="metadata-save"
								onClick={() => {
									if (!doc) return;
									const trimmed = metaForm.potatoTime.trim();
									if (trimmed === '' || Number.isNaN(Number(trimmed))) {
										setMetaError('Potato timer must be a number (0 or greater).');
										return;
									}
									const potatoTime = Math.max(0, Number(trimmed));
									doc.meta.name = metaForm.name;
									doc.meta.author = metaForm.author;
									doc.meta.description = metaForm.description;
									if (doc.logic?.info) {
										doc.logic.info.gameMode = metaForm.gameMode;
										doc.logic.info.potatoTime = potatoTime;
									}
									editor.notifyChange();
									setShowMetadataModal(false);
								}}
							>
								Save
							</button>
						</div>
					</div>
				</div>
			)}
			{showResizeModal && (
				<div className="tools-modal-backdrop">
					<div className="metadata-modal" onClick={(event) => event.stopPropagation()}>
						<div className="tools-modal-header">
							<h3>Resize Map</h3>
							<button type="button" className="modal-close" onClick={() => setShowResizeModal(false)}>×</button>
						</div>
						<div className="metadata-modal-body">
							<div className="resize-inputs">
								<label className="metadata-field">
									<span>Width</span>
									<input
										type="number"
										min="1"
										value={resizeForm.width}
										onChange={(event) => setResizeForm(prev => ({ ...prev, width: Number(event.target.value || 0) }))}
									/>
								</label>
								<label className="metadata-field">
									<span>Height</span>
									<input
										type="number"
										min="1"
										value={resizeForm.height}
										onChange={(event) => setResizeForm(prev => ({ ...prev, height: Number(event.target.value || 0) }))}
									/>
								</label>
							</div>
							{doc && (
								<ResizePreview
									currentWidth={doc.meta.width}
									currentHeight={doc.meta.height}
									newWidth={resizeForm.width}
									newHeight={resizeForm.height}
									offsetX={resizeForm.offsetX}
									offsetY={resizeForm.offsetY}
									onOffsetChange={(next) => setResizeForm(prev => ({ ...prev, ...next }))}
									onDragStateChange={setIsDraggingFrame}
									dragStartRef={dragStartRef}
									previewImageUrl={previewImageUrl}
								/>
							)}
						</div>
						<div className="metadata-modal-footer">
							<button
								type="button"
								className="metadata-save"
								onClick={() => {
									if (!doc) return;
									const nextWidth = Math.max(1, Math.floor(resizeForm.width));
									const nextHeight = Math.max(1, Math.floor(resizeForm.height));
									doc.resizeMap(nextWidth, nextHeight, resizeForm.offsetX, resizeForm.offsetY);
									editor.notifyChange();
									setShowResizeModal(false);
								}}
							>
								Save
							</button>
						</div>
					</div>
				</div>
			)}
			{showStorageModal && (
				<div className="tools-modal-backdrop">
					<div className="metadata-modal" onClick={(event) => event.stopPropagation()}>
						<div className="tools-modal-header">
							<h3>Local Storage</h3>
							<button type="button" className="modal-close" onClick={() => setShowStorageModal(false)}>×</button>
						</div>
						<div className="metadata-modal-body">
							<div className="storage-info">
								Storage: {formatBytes(storageInfo.used)} used / {formatBytes(storageInfo.total)} total ({formatBytes(storageInfo.free)} free)
							</div>
							<div className="storage-actions-grid">
								<div className="storage-actions-col">
									<label className="metadata-field">
										<span>Search by name</span>
										<input
											type="text"
											placeholder="Search saved maps..."
											value={storageSearch}
											onChange={(event) => setStorageSearch(event.target.value)}
										/>
									</label>
								</div>
								<div className="storage-actions-col">
									<button
										type="button"
										className="metadata-save"
										onClick={() => {
											if (!doc) return;
											saveCurrentMap(true);
										}}
									>
										Save to New Slot
									</button>
								</div>
							</div>
							<div className="storage-list">
								{filteredSavedMaps.length === 0 && (
									<div className="tools-modal-empty">No saved maps yet.</div>
								)}
								{filteredSavedMaps.map((entry) => (
									<div key={entry.id} className="storage-item-wrapper">
										<div className="storage-item">
											{entry.id === AUTOSAVE_ID && (
												<div className="autosave-badge">Autosave</div>
											)}
											<div className="storage-thumb">
												{entry.thumbnail ? (
													<img src={entry.thumbnail} alt="Map preview" />
												) : (
													<div className="storage-thumb-placeholder">No preview</div>
												)}
											</div>
											<div className="storage-item-info">
												<div className="storage-item-title">{entry.name || 'Untitled map'}</div>
												<div className="storage-item-meta">
													{entry.updatedAt ? new Date(entry.updatedAt).toLocaleString() : 'Unknown time'} · {formatBytes(entry.size || 0)}
												</div>
											</div>
											<div className="storage-item-actions">
												<button
													type="button"
													className="tool-card-settings"
													onClick={() => {
														loadSavedMap(entry.id);
														setShowStorageModal(false);
													}}
												>
													Load
												</button>
												<button
													type="button"
													className="btn-danger tool-card-settings"
													onClick={() => {
														if (!confirm('Replace this saved map with the current one? This cannot be undone.')) return;
														replaceSavedMap(entry.id);
													}}
												>
													Replace map
												</button>
												<button
													type="button"
													className="btn-warning tool-card-toggle"
													onClick={() => {
														if (!confirm('Delete this saved map? This cannot be undone.')) return;
														deleteSavedMap(entry.id);
													}}
												>
													Delete
												</button>
											</div>
										</div>
										{entry.id === AUTOSAVE_ID && <hr className="storage-divider" />}
									</div>
								))}
							</div>
						</div>
					</div>
				</div>
			)}
			{showFormatModal && (
				<div className="tools-modal-backdrop">
					<div className="metadata-modal" onClick={(event) => event.stopPropagation()}>
						<div className="tools-modal-header">
							<h3>PNG / JSON</h3>
							<button type="button" className="modal-close" onClick={() => setShowFormatModal(false)}>×</button>
						</div>
						<div className="metadata-modal-body">
							<div className="format-section">
								<h4>Import</h4>
								<label className="metadata-field">
									<span>PNG file</span>
									<input
										type="file"
										accept="image/png"
										onChange={async (event) => {
											const file = event.target.files?.[0];
											if (!file || !doc) return;
											await doc.importPNG(file, true);
											doc.meta.fortunatemapsId = null;
											editor.notifyChange();
										}}
									/>
								</label>
								<label className="metadata-field">
									<span>JSON file</span>
									<input
										type="file"
										accept="application/json"
										onChange={async (event) => {
											const file = event.target.files?.[0];
											if (!file || !doc) return;
											const text = await file.text();
											try {
												const json = JSON.parse(text);
												doc.importJSON(json);
												doc.meta.fortunatemapsId = null;
												editor.notifyChange();
											} catch {
												// ignore invalid JSON
											}
										}}
									/>
								</label>
							</div>
							<div className="format-section">
								<h4>Export</h4>
								<div className="format-actions">
									<button
										type="button"
										className="metadata-save"
										onClick={async () => {
											if (!doc) return;
											const blob = await doc.exportPNG();
											if (!blob) return;
											downloadBlob(blob, `${doc.meta?.name || 'map'}.png`);
										}}
									>
										Export PNG
									</button>
									<button
										type="button"
										className="metadata-save"
										onClick={() => {
											if (!doc) return;
											const json = doc.exportJSON();
											const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
											downloadBlob(blob, `${doc.meta?.name || 'map'}.json`);
										}}
									>
										Export JSON
									</button>
								</div>
							</div>
						</div>
					</div>
				</div>
			)}
			{showFortunateModal && (
				<div className="tools-modal-backdrop">
					<div className="metadata-modal" onClick={(event) => event.stopPropagation()}>
						<div className="tools-modal-header">
							<h3>Import/Export FortunateMaps</h3>
							<button type="button" className="modal-close" onClick={() => setShowFortunateModal(false)}>×</button>
						</div>
						<div className="metadata-modal-body">
							<div className="row">
								<div className="col-6">
									<div className="format-section">
										<h4>Import</h4>
										<input
											type="number"
											className="form-control"
											min="0"
											placeholder="Enter map ID"
											value={fortunateId}
											onChange={(event) => setFortunateId(event.target.value)}
										/>
										<button
											type="button"
											className="metadata-save w-100 mt-2"
											onClick={async () => {
												if (!fortunateId || !doc) return;
												try {
													const mapID = fortunateId.trim();
													const pngRes = await fetch(`${FORTUNATEMAPS_URL}/png/${mapID}.png`);
													const jsonRes = await fetch(`${FORTUNATEMAPS_URL}/json/${mapID}.json`);
													
													if (!pngRes.ok || !jsonRes.ok) {
														alert('Failed to fetch map data from FortunateMaps.');
														return;
													}
													
													const pngBlob = await pngRes.blob();
													const json = await jsonRes.json();
													
													// Use the newly implemented loadFromTagPro method if it's there,
													// otherwise manually import.
													// I'll check if I should add it to MapDocument first.
													await doc.importPNG(pngBlob, true);
													doc.importJSON(json);
													doc.meta.fortunatemapsId = Number(mapID);
													editor.notifyChange();
													setShowFortunateModal(false);
													setFortunateId('');
												} catch (err) {
													console.error(err);
													alert('An error occurred while importing the map.');
												}
											}}
										>
											Import by ID
										</button>
									</div>
								</div>
								<div className="col-6">
									<div className="format-section">
										<h4>Export</h4>
										<div className="mb-2">
											<label>
												<input type="checkbox" checked={fortunateUnlisted} onChange={(e) => setFortunateUnlisted(e.target.checked)} aria-label="Unlisted?" />
												<span className="ms-2">Unlisted?</span>
											</label>
										</div>
										<button
											type="button"
											className="metadata-save w-100"
											onClick={async () => {
												if (!doc) return;
												try {
													const blob = await doc.exportPNG();
													if (!blob) return;
													
													const reader = new FileReader();
													reader.readAsDataURL(blob);
													reader.onloadend = async () => {
														const base64withPrefix = reader.result;
														const base64 = base64withPrefix.split(',')[1];
														
														const response = await fetch(`${FORTUNATEMAPS_URL}/upload_map`, {
															method: 'POST',
															headers: {
																'Content-Type': 'application/json'
															},
															body: JSON.stringify({
																layout: base64,
																logic: JSON.stringify(doc.exportJSON(), null, 2),
																unlisted: fortunateUnlisted,
																sourceMapID: doc.meta.fortunatemapsId || 0
															})
														});
														
														const data = await response.json();
														if (data.err) {
															alert(`Error: ${data.err}`);
														} else if (data.id) {
															alert('Map uploaded successfully!');
															window.open(`${FORTUNATEMAPS_URL}/map/${data.id}`, '_blank');
															setShowFortunateModal(false);
														}
													};
												} catch (err) {
													console.error(err);
													alert('An error occurred while uploading the map.');
												}
											}}
										>
											Export to FortunateMaps
										</button>
									</div>
								</div>
							</div>
						</div>
					</div>
				</div>
			)}
			{showTestModal && (
				<div className="tools-modal-backdrop">
					<div className="metadata-modal" onClick={(event) => event.stopPropagation()}>
						<div className="tools-modal-header">
							<h3>Test Map</h3>
							<button type="button" className="modal-close" onClick={() => setShowTestModal(false)}>×</button>
						</div>
						<div className="metadata-modal-body">
							<p>Choose a server to start a private test room.</p>
							<div className="test-server-list">
								{TAGPRO_TEST_SERVERS.map(server => (
									<button
										key={server.id}
										type="button"
										className="metadata-save w-100 mb-2 text-start"
										onClick={async () => {
											const validation = doc.validateForTest();
											if (!validation.valid) {
												alert(validation.message);
												return;
											}

											try {
												const blob = await doc.exportPNG();
												if (!blob) return;

												const reader = new FileReader();
												reader.readAsDataURL(blob);
												reader.onloadend = async () => {
													const base64withPrefix = reader.result;
													const base64 = base64withPrefix.split(',')[1];

													const response = await fetch('/testmap', {
														method: 'POST',
														headers: {
															'Content-Type': 'application/json'
														},
														body: JSON.stringify({
															logic: JSON.stringify(doc.exportJSON()),
															layout: base64,
															server: server.id
														})
													});

													if (!response.ok) {
														alert('Failed to connect to test server endpoint.');
														return;
													}

													const data = await response.json();
													if (data.url) {
														const win = window.open(data.url, 'tagpro');
														if (win) {
															win.focus();
															setShowTestModal(false);
														} else {
															alert('Please allow pop-ups for this site');
														}
													} else {
														alert('Error: Test could not be started');
													}
												};
											} catch (err) {
												console.error(err);
												alert('An error occurred while starting the test.');
											}
										}}
									>
										{server.name}
									</button>
								))}
							</div>
						</div>
					</div>
				</div>
			)}
		</div>
	)
};

const STORAGE_INDEX_KEY = 'map_editor_saved_maps';
const STORAGE_PREFIX = 'map_editor_map_';
const AUTOSAVE_ID = 'autosave';
const AUTOSAVE_KEY = `${STORAGE_PREFIX}${AUTOSAVE_ID}`;
const STORAGE_LIMIT_BYTES = 5 * 1024 * 1024;

function readStorageIndex() {
	if (typeof window === 'undefined' || !window.localStorage) return [];
	const raw = window.localStorage.getItem(STORAGE_INDEX_KEY);
	if (!raw) return [];
	try {
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

function writeStorageIndex(entries) {
	if (typeof window === 'undefined' || !window.localStorage) return;
	window.localStorage.setItem(STORAGE_INDEX_KEY, JSON.stringify(entries));
}

function storageKeyFor(id) {
	return `${STORAGE_PREFIX}${id}`;
}

function estimateStorageUsage() {
	if (typeof window === 'undefined' || !window.localStorage) return { used: 0, total: STORAGE_LIMIT_BYTES, free: STORAGE_LIMIT_BYTES };
	let total = 0;
	for (let i = 0; i < window.localStorage.length; i += 1) {
		const key = window.localStorage.key(i);
		if (!key) continue;
		const value = window.localStorage.getItem(key) || '';
		total += (key.length + value.length) * 2;
	}
	const used = total;
	const free = Math.max(0, STORAGE_LIMIT_BYTES - used);
	return { used, total: STORAGE_LIMIT_BYTES, free };
}

function formatBytes(bytes) {
	if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
	if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${bytes} B`;
}

function MenuStorageHelpers({
	editor,
	doc,
	setSavedMaps,
	setStorageInfo
}) {
	const refreshStorageState = () => {
		const entries = readStorageIndex();
		const autosaveMeta = readAutosaveMeta();
		const nextEntries = autosaveMeta ? [{ ...autosaveMeta, id: AUTOSAVE_ID }, ...entries] : entries;
		setSavedMaps(nextEntries);
		setStorageInfo(estimateStorageUsage());
	};

	const saveCurrentMap = (forceNew) => {
		if (!doc) return;
		const id = forceNew
			? `map-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
			: (doc.id || `map-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
		doc.id = id;
		doc.meta.updatedAt = new Date();
		const serial = doc.toSerializable();
		const thumbnail = buildThumbnail(serial);
		const data = serializeForStorage(serial);
		const payload = JSON.stringify(data);
		if (typeof window === 'undefined' || !window.localStorage) return;
		window.localStorage.setItem(storageKeyFor(id), payload);
		const entries = readStorageIndex();
		const existing = entries.findIndex(entry => entry.id === id);
		const nextEntry = {
			id,
			name: doc.meta?.name || '',
			updatedAt: doc.meta?.updatedAt || new Date().toISOString(),
			size: payload.length * 2,
			thumbnail
		};
		if (!forceNew && existing >= 0) {
			entries[existing] = nextEntry;
		} else {
			entries.unshift(nextEntry);
		}
		writeStorageIndex(entries);
		refreshStorageState();
	};

	const saveAutosave = () => {
		if (!doc) return;
		const serial = doc.toSerializable();
		const thumbnail = buildThumbnail(serial);
		const data = serializeForStorage(serial);
		const payload = JSON.stringify(data);
		if (typeof window === 'undefined' || !window.localStorage) return;
		window.localStorage.setItem(AUTOSAVE_KEY, payload);
		const meta = {
			name: doc.meta?.name || '',
			updatedAt: new Date().toISOString(),
			size: payload.length * 2,
			thumbnail
		};
		window.localStorage.setItem(`${AUTOSAVE_KEY}_meta`, JSON.stringify(meta));
		refreshStorageState();
	};

	const deleteSavedMap = (id) => {
		if (typeof window === 'undefined' || !window.localStorage) return;
		if (id === AUTOSAVE_ID) {
			window.localStorage.removeItem(AUTOSAVE_KEY);
			window.localStorage.removeItem(`${AUTOSAVE_KEY}_meta`);
		} else {
			window.localStorage.removeItem(storageKeyFor(id));
		}
		const entries = readStorageIndex().filter(entry => entry.id !== id);
		writeStorageIndex(entries);
		refreshStorageState();
	};

	const loadSavedMap = (id) => {
		if (typeof window === 'undefined' || !window.localStorage) return;
		const raw = window.localStorage.getItem(id === AUTOSAVE_ID ? AUTOSAVE_KEY : storageKeyFor(id));
		if (!raw) return;
		try {
			const data = normalizeSerializedMap(JSON.parse(raw));
			editor.loadSerializable(data);
		} catch {
			// ignore parse errors
		}
	};

	const replaceSavedMap = (id) => {
		if (!doc) return;
		if (id === AUTOSAVE_ID) {
			saveAutosave();
			return;
		}
		doc.id = id;
		saveCurrentMap(false);
	};

	return {
		refreshStorageState,
		saveCurrentMap,
		saveAutosave,
		deleteSavedMap,
		loadSavedMap,
		replaceSavedMap
	};
}

function readAutosaveMeta() {
	if (typeof window === 'undefined' || !window.localStorage) return null;
	const raw = window.localStorage.getItem(`${AUTOSAVE_KEY}_meta`);
	if (!raw) return null;
	try {
		return JSON.parse(raw);
	} catch {
		return null;
	}
}

function serializeForStorage(data) {
	if (!data?.layers) return data;
	const copy = { ...data, layers: { ...data.layers } };
	for (const key of ['floor', 'auto', 'manual']) {
		const layer = copy.layers[key];
		if (layer?.data instanceof Uint16Array) {
			copy.layers[key] = { ...layer, data: Array.from(layer.data) };
		}
	}
	return copy;
}

function normalizeSerializedMap(data) {
	if (!data?.layers) return data;
	const copy = { ...data, layers: { ...data.layers } };
	for (const key of ['floor', 'auto', 'manual']) {
		const layer = copy.layers[key];
		if (!layer || !layer.data) continue;
		if (Array.isArray(layer.data)) continue;
		if (layer.data instanceof Uint16Array) continue;
		if (typeof layer.data === 'object') {
			const entries = Object.keys(layer.data)
				.filter(k => /^\d+$/.test(k))
				.map(k => Number(k))
				.sort((a, b) => a - b)
				.map(k => layer.data[k]);
			copy.layers[key] = { ...layer, data: entries };
		}
	}
	return copy;
}

function buildThumbnail(data) {
	if (!data?.meta || !data.layers) return '';
	const width = data.meta.width || 0;
	const height = data.meta.height || 0;
	if (width <= 0 || height <= 0) return '';
	const maxDim = 120;
	const scale = Math.max(1, Math.floor(maxDim / Math.max(width, height)));
	const canvas = document.createElement('canvas');
	canvas.width = width * scale;
	canvas.height = height * scale;
	const ctx = canvas.getContext('2d');
	if (!ctx) return '';
	const floor = data.layers.floor?.data || [];
	const auto = data.layers.auto?.data || [];
	const manual = data.layers.manual?.data || [];
	for (let y = 0; y < height; y += 1) {
		for (let x = 0; x < width; x += 1) {
			const idx = y * width + x;
			const tileId = (manual[idx] ?? TILE_IDS.BACKGROUND) !== TILE_IDS.BACKGROUND
				? manual[idx]
				: (auto[idx] ?? TILE_IDS.BACKGROUND) !== TILE_IDS.BACKGROUND
					? auto[idx]
					: (floor[idx] ?? TILE_IDS.BACKGROUND);
			const color = TILE_COLORS[tileId] || TILE_COLORS[TILE_IDS.BACKGROUND];
			const alpha = (color.alpha ?? 255) / 255;
			ctx.fillStyle = `rgba(${color.red}, ${color.green}, ${color.blue}, ${alpha})`;
			ctx.fillRect(x * scale, y * scale, scale, scale);
		}
	}
	return canvas.toDataURL('image/png');
}

function ResizePreview({
	currentWidth,
	currentHeight,
	newWidth,
	newHeight,
	offsetX,
	offsetY,
	onOffsetChange,
	onDragStateChange,
	dragStartRef,
	previewImageUrl
}) {
	const maxW = Math.max(newWidth, currentWidth);
	const maxH = Math.max(newHeight, currentHeight);
	const scale = maxW > 0 && maxH > 0 ? Math.min(360 / maxW, 220 / maxH) : 1;
	const outerW = newWidth * scale;
	const outerH = newHeight * scale;
	const innerW = currentWidth * scale;
	const innerH = currentHeight * scale;
	const minX = Math.min(0, newWidth - currentWidth);
	const maxX = Math.max(0, newWidth - currentWidth);
	const minY = Math.min(0, newHeight - currentHeight);
	const maxY = Math.max(0, newHeight - currentHeight);

	const handlePointerDown = (event) => {
		event.preventDefault();
		onDragStateChange?.(true);
		dragStartRef.current = {
			x: event.clientX,
			y: event.clientY,
			offsetX,
			offsetY
		};
		const handleMove = (moveEvent) => {
			const dx = (moveEvent.clientX - dragStartRef.current.x) / scale;
			const dy = (moveEvent.clientY - dragStartRef.current.y) / scale;
			const nextX = Math.min(maxX, Math.max(minX, Math.round(dragStartRef.current.offsetX + dx)));
			const nextY = Math.min(maxY, Math.max(minY, Math.round(dragStartRef.current.offsetY + dy)));
			onOffsetChange?.({ offsetX: nextX, offsetY: nextY });
		};
		const handleUp = () => {
			onDragStateChange?.(false);
			window.removeEventListener('pointermove', handleMove);
			window.removeEventListener('pointerup', handleUp);
		};
		window.addEventListener('pointermove', handleMove);
		window.addEventListener('pointerup', handleUp);
	};

	const isCropping = newWidth < currentWidth || newHeight < currentHeight;

	return (
		<div className="resize-preview">
			<div
				className={`resize-preview-outer ${isCropping ? 'crop' : ''}`}
				style={{ width: `${outerW}px`, height: `${outerH}px` }}
			>
				<div className="resize-preview-axes">
					<div className="resize-preview-axis-v" />
					<div className="resize-preview-axis-h" />
				</div>
				<div
					className="resize-preview-inner"
					style={{
						width: `${innerW}px`,
						height: `${innerH}px`,
						transform: `translate(${offsetX * scale}px, ${offsetY * scale}px)`,
						backgroundImage: previewImageUrl ? `url(${previewImageUrl})` : 'none'
					}}
					onPointerDown={handlePointerDown}
				/>
			</div>
			<div className="resize-preview-hint">
				{isCropping ? 'Drag to select the crop area.' : 'Drag to position the existing map in the new frame.'}
			</div>
		</div>
	);
}

function buildKeyCombo(event) {
	const { key } = event;
	const isModifier = key === 'Shift' || key === 'Control' || key === 'Alt' || key === 'Meta';
	if (isModifier) return '';
	const parts = [];
	if (event.ctrlKey) parts.push('Ctrl');
	if (event.metaKey) parts.push('Meta');
	if (event.altKey) parts.push('Alt');
	if (event.shiftKey) parts.push('Shift');
	let mainKey = key;
	if (mainKey === ' ') mainKey = 'Space';
	if (mainKey.length === 1) mainKey = mainKey.toUpperCase();
	parts.push(mainKey);
	return parts.join('+');
}

function downloadBlob(blob, filename) {
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement('a');
	anchor.href = url;
	anchor.download = filename;
	anchor.click();
	setTimeout(() => {
		URL.revokeObjectURL(url);
	}, 0);
}
