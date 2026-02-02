import { useEffect, useRef } from 'react'
import '@/main.css'

import Menu from '@/Menu';
import { Editor } from '@/model';

export default function App() {
	const editorRef = useRef(null);

	useEffect(() => {
		editorRef.current = new Editor();
	}, []);

	return (
		<div className="container-fluid main-container">
			<div className="tool-container sub-container">
				<Menu />
				<div className="tool-box tile-container">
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
				<div className="tilemap">
					<div className="layer">
						<div className="tile">x</div>
						<div className="tile">x</div>
					</div>
					<div className="layer">
						<div className="tile">x</div>
						<div className="tile">x</div>
					</div>
				</div>
			</div>
		</div>
	)
};
