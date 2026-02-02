import { useState } from 'react'
import '@/main.css'

export default function Menu() {
	return (
		<div className="map-menu-options mb-2">
			<div className="map-menu-options-item dropdown file-menu">
				<button className="btn btn-secondary dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">
					File
				</button>
				<ul className="dropdown-menu">
					<li><button className="dropdown-item">Local Storage</button></li>
					<li><hr className="dropdown-divider" /></li>
					<li><button className="dropdown-item">Import PNG/JSON</button></li>
					<li><button className="dropdown-item">Export PNG/JSON</button></li>
					<li><hr className="dropdown-divider" /></li>
					<li><button className="dropdown-item">Import FortunateMaps</button></li>
					<li><button className="dropdown-item">Export FortunateMaps</button></li>
				</ul>
			</div>
			<div className="map-menu-options-item dropdown file-menu">
				<button className="btn btn-secondary dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">
					Map
				</button>
				<ul className="dropdown-menu">
					<li><button className="dropdown-item">Test Map</button></li>
					<li><button className="dropdown-item">Metadata</button></li>
				</ul>
			</div>
			<div className="map-menu-options-item dropdown file-menu">
				<button className="btn btn-secondary dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">
					Editor
				</button>
				<ul className="dropdown-menu">
					<li><button className="dropdown-item">Settings</button></li>
					<li><button className="dropdown-item">Help</button></li>
				</ul>
			</div>
		</div>
	)
};