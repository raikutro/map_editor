import { useEditor, EditorProvider } from '@/EditorContext.jsx';
import '@/main.css'

import Menu from '@/Menu';
import MapView from '@/MapView.jsx';
import SuggestionsSidebar from '@/SuggestionsSidebar.jsx';

function AppBody() {
	const { editor, snapshot } = useEditor();

	void editor;
	const doc = snapshot.doc;
	const version = snapshot.version;
	const exportErrors = doc.suggestions.items.filter(
		item => item.scope === 'export' && item.severity === 'error'
	);
	const handleToolPointer = (event) => {
		editor.toolManager.handlePointer(event);
	};
	const tools = editor.toolManager.registry.list();
	const activeToolId = editor.toolManager.active?.metadata?.id;

	return (
		<div className="container-fluid main-container">
			<div className="tool-container sub-container">
				<Menu />
				<div className="tool-box tile-container">
					{tools.map(tool => (
						<button
							key={tool.metadata.id}
							type="button"
							className={`tile-btn tool-btn ${activeToolId === tool.metadata.id ? 'active' : ''}`}
							onClick={() => editor.toolManager.setActive(tool.metadata.id)}
							title={tool.metadata.name}
						>
							<span className="tool-btn-label">{tool.metadata.name}</span>
						</button>
					))}
				</div>
				<hr />
				<div className="layers-container">
					<div className="layer-control input-group">
						<div className="input-heading input-group-text">
							Elements
						</div>
						<div className="input-group-text">
							🔒 -
							<input className="form-check-input mt-0" type="checkbox" />
						</div>
						<div className="input-group-text">
							🔎 -
							<input className="form-check-input mt-0" type="checkbox" />
						</div>
					</div>
					<div className="layer-control input-group">
						<div className="input-heading input-group-text">
							Walls
						</div>
						<div className="input-group-text">
							🔒 -
							<input className="form-check-input mt-0" type="checkbox" />
						</div>
						<div className="input-group-text">
							🔎 -
							<input className="form-check-input mt-0" type="checkbox" />
						</div>
					</div>
					<div className="layer-control input-group">
						<div className="input-heading input-group-text">
							Flooring
						</div>
						<div className="input-group-text">
							🔒 -
							<input className="form-check-input mt-0" type="checkbox" />
						</div>
						<div className="input-group-text">
							🔎 -
							<input className="form-check-input mt-0" type="checkbox" />
						</div>
					</div>
				</div>
				<hr/>
				<div className="input-group">
					<label className="input-group-text" htmlFor="inputGroupSelect01">Symmetry</label>
					<select className="form-select" id="inputGroupSelect01">
						<option value="1">None</option>
						<option value="2">Rotational</option>
						<option value="3">Horizontal</option>
					</select>
				</div>
				<hr/>
				<div className="map-tile-selector tile-container">
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
					<div className="tile-btn"></div>
				</div>
				<hr/>
			</div>
			<div className="map-container sub-container">
				<MapView doc={doc} version={version} onToolPointer={handleToolPointer} />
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
		</div>
	);
}

export default function App() {
	return (
		<EditorProvider>
			<AppBody />
		</EditorProvider>
	);
}
