import { useMemo, useState } from 'react';
import { useEditor } from '@/EditorContext.jsx';

const SEVERITY_CLASS = {
	error: 'suggestion-error',
	warning: 'suggestion-warning',
	info: 'suggestion-info'
};

function SuggestionsSidebar({ suggestions }) {
	const { editor } = useEditor();
	const [acknowledgedIds, setAcknowledgedIds] = useState(new Set());
	const items = useMemo(() => suggestions?.items || [], [suggestions, suggestions?.items]);

	const { active, acknowledged } = useMemo(() => {
		const active = [];
		const acknowledged = [];
		items.forEach(item => {
			if (acknowledgedIds.has(item.id)) {
				acknowledged.push(item);
			} else {
				active.push(item);
			}
		});
		return { active, acknowledged };
	}, [items, acknowledgedIds]);

	const toggleAck = (id) => {
		const next = new Set(acknowledgedIds);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		setAcknowledgedIds(next);
	};

	return (
		<aside className="suggestions-container">
			<div className="suggestions-header">Suggestions</div>
			<div className="suggestions-list">
				{active.length === 0 && acknowledged.length === 0 && (
					<div className="suggestion-empty">No issues detected.</div>
				)}
				
				{active.map(item => (
					<details 
						key={item.id} 
						className={`suggestion-card ${SEVERITY_CLASS[item.severity] || ''}`} 
						open
						onMouseEnter={() => {
							suggestions.hoveredId = item.id;
							editor.notifyChange();
						}}
						onMouseLeave={() => {
							suggestions.hoveredId = null;
							editor.notifyChange();
						}}
					>
						<summary>
							{item.title}
							<button className="suggestion-ack-btn" onClick={(e) => { e.preventDefault(); toggleAck(item.id); }}>×</button>
						</summary>
						<div className="suggestion-message">{item.message}</div>
						{item.scope && <div className="suggestion-scope">{item.scope}</div>}
					</details>
				))}

				{acknowledged.length > 0 && (
					<>
						<hr className="suggestions-hr" />
						{acknowledged.map(item => (
							<details 
								key={item.id} 
								className={`suggestion-card suggestion-dismissed ${SEVERITY_CLASS[item.severity] || ''}`}
								onMouseEnter={() => {
									suggestions.hoveredId = item.id;
									editor.notifyChange();
								}}
								onMouseLeave={() => {
									suggestions.hoveredId = null;
									editor.notifyChange();
								}}
							>
								<summary onClick={() => toggleAck(item.id)}>
									{item.title}
								</summary>
								<div className="suggestion-message">{item.message}</div>
								{item.scope && <div className="suggestion-scope">{item.scope}</div>}
							</details>
						))}
					</>
				)}
			</div>
		</aside>
	);
}

export default SuggestionsSidebar;
