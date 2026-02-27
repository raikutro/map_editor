import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useEditor, EditorProvider } from '@/EditorContext.jsx';
import '@/main.css'

import Menu from '@/Menu';
import MapView from '@/MapView.jsx';
import SuggestionsSidebar from '@/SuggestionsSidebar.jsx';
import TilePalette from '@/TilePalette.jsx';
import EditTileModal from '@/components/EditTileModal.jsx';

function AppBody() {
	const { editor, snapshot } = useEditor();
	const mapViewRef = useRef(null);
	const [isCapturingHotkey, setIsCapturingHotkey] = useState(false);
	useEffect(() => {
		editor.ui = {
			zoomToFit: () => mapViewRef.current?.zoomToFit?.()
		};
		mapViewRef.current?.zoomToFit?.();
		return () => {
			editor.ui = null;
		};
	}, [editor]);

	void editor;
	const doc = snapshot.doc;
	const version = snapshot.version;
	const exportErrors = doc.suggestions.items.filter(
		item => item.scope === 'export' && item.severity === 'error'
	);
	const handleToolPointer = (event) => {
		editor.toolManager.handlePointer(event);
	};
	const tools = useMemo(() => editor.toolManager.registry.list(), [editor]);
	const activeToolId = editor.toolManager.active?.metadata?.id;
	const toolHotkeys = editor.toolHotkeys ?? {};
	const toolVisibility = editor.toolVisibility ?? {};
	const [variantMenu, setVariantMenu] = useState(null);
	const variantMenuRef = useRef(null);
	const [toolOrder, setToolOrder] = useState(() => loadToolOrder());

	useEffect(() => {
		if (!variantMenu) return;
		const handleClose = () => setVariantMenu(null);
		window.addEventListener('click', handleClose);
		window.addEventListener('scroll', handleClose, true);
		window.addEventListener('resize', handleClose);
		return () => {
			window.removeEventListener('click', handleClose);
			window.removeEventListener('scroll', handleClose, true);
			window.removeEventListener('resize', handleClose);
		};
	}, [variantMenu]);

	useEffect(() => {
		if (!variantMenu || variantMenu.width) return;
		const menu = variantMenuRef.current;
		if (!menu) return;
		const width = Math.max(variantMenu.rect.width, menu.scrollWidth);
		setVariantMenu(prev => (prev ? { ...prev, width } : prev));
	}, [variantMenu]);

	const toolGroups = useMemo(() => {
		const groups = new Map();
		tools.forEach((tool) => {
			const namespace = tool.metadata.namespace || tool.metadata.id;
			if (!groups.has(namespace)) groups.set(namespace, []);
			groups.get(namespace).push(tool);
		});
		const list = [...groups.entries()].map(([namespace, entries]) => {
			const visibleEntries = entries.filter(tool => toolVisibility[tool.metadata.id] !== false);
			const activeVisible = visibleEntries.find((tool) => tool.metadata.id === activeToolId);
			const active = activeVisible || visibleEntries[0] || entries[0];
			return { namespace, entries, visibleEntries, active };
		});
		return sortToolGroups(list, toolOrder);
	}, [tools, activeToolId, toolVisibility, toolOrder]);

	const visibleToolGroups = useMemo(() => {
		return toolGroups.filter(group => group.visibleEntries.length > 0);
	}, [toolGroups]);

	useEffect(() => {
		if (!visibleToolGroups.length) return;
		const namespaces = visibleToolGroups.map(group => group.namespace);
		setToolOrder((prev) => {
			const next = normalizeToolOrder(prev, namespaces);
			if (prev && next && prev.length === next.length && prev.every((val, index) => val === next[index])) {
				return prev;
			}
			return next;
		});
	}, [visibleToolGroups]);

	useEffect(() => {
		saveToolOrder(toolOrder);
	}, [toolOrder]);

	const activeTool = editor.toolManager.registry.get(activeToolId);
	const activeBrushSize = activeTool?.brushSize ?? 1;

	const hotkeyToTool = useMemo(() => {
		const map = new Map();
		tools.forEach((tool) => {
			const combo = toolHotkeys[tool.metadata.id];
			if (combo) {
				if (!map.has(combo)) map.set(combo, []);
				map.get(combo).push(tool.metadata.id);
			}
		});
		return map;
	}, [tools, toolHotkeys]);

	useEffect(() => {
		if (isCapturingHotkey) return;
		const onKeyDown = (event) => {
			const target = event.target;
			if (target instanceof HTMLElement) {
				const tag = target.tagName?.toLowerCase();
				if (tag === 'input' || tag === 'textarea' || target.isContentEditable) {
					return;
				}
			}
			const combo = buildKeyCombo(event);
			if (!combo) return;
			const matches = hotkeyToTool.get(combo);
			if (!matches || matches.length === 0) return;
			const toolId = matches[0];
			const tool = editor.toolManager.registry.get(toolId);
			if (!tool) return;
			event.preventDefault();
			if (tool.metadata.selectable === false) {
				editor.toolManager.runAction(toolId);
			} else {
				editor.toolManager.setActive(toolId);
				editor.notifyChange();
			}
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, [editor, hotkeyToTool, isCapturingHotkey]);

	return (
		<div className="container-fluid main-container">
			<div className="tool-container sub-container">
				<Menu
					editor={editor}
					doc={doc}
					tools={tools}
					hotkeys={toolHotkeys}
					visibility={toolVisibility}
					toolOrder={toolOrder}
					onMoveTool={(namespace, direction) => {
						const namespaces = toolGroups.map(group => group.namespace);
						setToolOrder(prev => moveToolGroup(prev, namespaces, namespace, direction));
					}}
					activeToolId={activeToolId}
					onHotkeyChange={(toolId, combo) => {
						editor.toolHotkeys[toolId] = combo;
						editor.saveToolHotkeys();
						editor.notifyChange();
					}}
					onVisibilityChange={(toolId, next) => {
						editor.toolVisibility[toolId] = next;
						editor.saveToolVisibility();
						editor.notifyChange();
					}}
					onCaptureChange={setIsCapturingHotkey}
				/>
				<hr />
				<div className="tool-box tile-container">
					{visibleToolGroups.map(group => {
						const tool = group.active;
						const hasVariants = group.visibleEntries.length > 1;
						return (
							<div
								key={group.namespace}
								className="tool-btn-wrapper"
							>
								<button
									type="button"
									className={`tile-btn tool-btn ${activeToolId === tool.metadata.id ? 'active' : ''}`}
									onClick={() => {
										if (tool.metadata.selectable === false) {
											editor.toolManager.runAction(tool.metadata.id);
											return;
										}
										editor.toolManager.setActive(tool.metadata.id);
										editor.notifyChange();
									}}
									onContextMenu={(event) => {
										if (!hasVariants) return;
										event.preventDefault();
										event.stopPropagation();
										const wrapper = event.currentTarget.closest('.tool-btn-wrapper');
										if (!wrapper) return;
										const rect = wrapper.getBoundingClientRect();
										setVariantMenu(prev => {
											if (prev?.namespace === group.namespace) return null;
											return { namespace: group.namespace, rect, entries: group.visibleEntries };
										});
									}}
									title={tool.metadata.name}
								>
									<span className="tool-btn-label">{tool.metadata.name}</span>
								</button>
								{hasVariants && (
									<button
										type="button"
										className="tool-variant-toggle"
										onClick={(event) => {
											event.stopPropagation();
											const wrapper = event.currentTarget.closest('.tool-btn-wrapper');
											if (!wrapper) return;
											const rect = wrapper.getBoundingClientRect();
											setVariantMenu(prev => {
												if (prev?.namespace === group.namespace) return null;
												return { namespace: group.namespace, rect, entries: group.visibleEntries };
											});
										}}
										onContextMenu={(event) => {
											event.preventDefault();
											event.stopPropagation();
											const wrapper = event.currentTarget.closest('.tool-btn-wrapper');
											if (!wrapper) return;
											const rect = wrapper.getBoundingClientRect();
											setVariantMenu(prev => {
												if (prev?.namespace === group.namespace) return null;
												return { namespace: group.namespace, rect, entries: group.visibleEntries };
											});
										}}
										title="Select variant"
									/>
								)}
							</div>
						);
					})}
				</div>
				<hr />
				<div className="layers-container">
					<div className="layer-control input-group">
						<div className="input-heading input-group-text">
							Vector
						</div>
						<div className="input-group-text">
							<input
								className="form-check-input mt-0"
								type="checkbox"
								checked={doc.layerVisibility?.vector !== false}
								onChange={(event) => {
									doc.layerVisibility.vector = event.target.checked;
									editor.notifyChange();
								}}
							/>
						</div>
					</div>
					<div className="layer-control input-group">
						<div className="input-heading input-group-text">
							Manual
						</div>
						<div className="input-group-text">
							<input
								className="form-check-input mt-0"
								type="checkbox"
								checked={doc.layerVisibility?.manual !== false}
								onChange={(event) => {
									doc.layerVisibility.manual = event.target.checked;
									editor.notifyChange();
								}}
							/>
						</div>
					</div>
					<div className="layer-control input-group">
						<div className="input-heading input-group-text">
							Auto
						</div>
						<div className="input-group-text">
							<input
								className="form-check-input mt-0"
								type="checkbox"
								checked={doc.layerVisibility?.auto !== false}
								onChange={(event) => {
									doc.layerVisibility.auto = event.target.checked;
									editor.notifyChange();
								}}
							/>
						</div>
					</div>
				</div>
				<hr />
				<div className="input-group">
					<label className="input-group-text" htmlFor="inputGroupSelect01">Symmetry</label>
					<select
						className="form-select"
						id="inputGroupSelect01"
						value={doc.symmetry.mode}
						onChange={(event) => {
							doc.symmetry.mode = event.target.value;
							editor.notifyChange();
						}}
					>
						<option value="none">None</option>
						<option value="rotational">Rotational</option>
						<option value="horizontal">Horizontal</option>
					</select>
				</div>
				<hr />
				<div className={`tile-palette ${editor.toolManager.active?.metadata?.namespace === 'builtin.tools.erase' ? 'is-erasing' : ''}`}>
					<TilePalette
						currentTileId={doc.currentTileId}
						onSelect={(tileId) => {
							const active = editor.toolManager.active;
							const drawingTools = [
								'builtin.brush',
								'builtin.brush2x',
								'builtin.brush3x',
								'builtin.line',
								'builtin.rect',
								'builtin.filled_rect',
								'builtin.fill'
							];
							
							const isDrawingTool = active && drawingTools.includes(active.metadata.id);

							if (!isDrawingTool) {
								if (doc.selection.type === 'tiles' && doc.selection.bounds) {
									const { x: startX, y: startY, width, height } = doc.selection.bounds;
									editor.history.checkpoint('Palette Batch Update');
									for (let y = startY; y < startY + height; y++) {
										for (let x = startX; x < startX + width; x++) {
											const prev = doc.manualGrid.get(x, y);
											doc.manualGrid.set(x, y, tileId);
											doc.updateLogicForTile(x, y, tileId, prev);
										}
									}
								} else {
									editor.toolManager.setActive('builtin.brush');
								}
							}
							
							doc.currentTileId = tileId;
							editor.notifyChange();
						}}
					/>
				</div>
				<hr />
			</div>
			<div className="map-container sub-container">
				<MapView
					ref={mapViewRef}
					doc={doc}
					version={version}
					onToolPointer={handleToolPointer}
					brushSize={activeBrushSize}
					activeToolId={activeToolId}
				/>
				{exportErrors.length > 0 && (
					<div className="suggestion-popup">
						<div className="suggestion-popup-title">Export error</div>
						<div className="suggestion-popup-message">
							{exportErrors[0].message}
						</div>
					</div>
				)}
			</div>
			<SuggestionsSidebar suggestions={doc.suggestions} />
			{variantMenu && createPortal(
				<div
					className="tool-variant-menu tool-variant-menu-portal"
					style={{
						left: `${variantMenu.rect.left}px`,
						top: `${variantMenu.rect.bottom + 4}px`,
						minWidth: `${variantMenu.rect.width}px`,
						width: variantMenu.width ? `${variantMenu.width}px` : undefined
					}}
					ref={variantMenuRef}
					onClick={(event) => event.stopPropagation()}
				>
					{variantMenu.entries.map((variant) => (
						<button
							key={variant.metadata.id}
							type="button"
							className={`tool-variant-item ${variant.metadata.id === activeToolId ? 'active' : ''}`}
							onClick={() => {
								setVariantMenu(null);
								if (variant.metadata.selectable === false) {
									editor.toolManager.runAction(variant.metadata.id);
									return;
								}
								editor.toolManager.setActive(variant.metadata.id);
								editor.notifyChange();
							}}
						>
							{variant.metadata.name}
						</button>
					))}
				</div>,
				document.body
			)}
			<EditTileModal 
				editor={editor}
				doc={doc}
				onClose={() => {
					editor.editingTile = null;
					editor.notifyChange();
				}}
			/>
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

const TOOL_ORDER_KEY = 'map_editor_tool_order';

function loadToolOrder() {
	if (typeof window === 'undefined' || !window.localStorage) return [];
	const raw = window.localStorage.getItem(TOOL_ORDER_KEY);
	if (!raw) return [];
	try {
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

function saveToolOrder(order) {
	if (typeof window === 'undefined' || !window.localStorage) return;
	window.localStorage.setItem(TOOL_ORDER_KEY, JSON.stringify(order || []));
}

function normalizeToolOrder(order, namespaces) {
	const set = new Set(namespaces);
	const next = (order || []).filter(name => set.has(name));
	namespaces.forEach((name) => {
		if (!next.includes(name)) next.push(name);
	});
	return next;
}

function sortToolGroups(groups, order) {
	if (!order || order.length === 0) return groups;
	const index = new Map(order.map((name, idx) => [name, idx]));
	return [...groups].sort((a, b) => {
		const ai = index.has(a.namespace) ? index.get(a.namespace) : Number.MAX_SAFE_INTEGER;
		const bi = index.has(b.namespace) ? index.get(b.namespace) : Number.MAX_SAFE_INTEGER;
		return ai - bi;
	});
}

function moveToolGroup(order, namespaces, namespace, direction) {
	const current = normalizeToolOrder(order, namespaces);
	const index = current.indexOf(namespace);
	if (index < 0) return current;
	const nextIndex = direction === 'up' ? index - 1 : index + 1;
	if (nextIndex < 0 || nextIndex >= current.length) return current;
	const next = [...current];
	next.splice(index, 1);
	next.splice(nextIndex, 0, namespace);
	return next;
}

export default function App() {
	return (
		<EditorProvider>
			<AppBody />
		</EditorProvider>
	);
}
