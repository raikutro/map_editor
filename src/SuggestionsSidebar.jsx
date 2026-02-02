import { useMemo } from 'react';

const SEVERITY_CLASS = {
	error: 'suggestion-error',
	warning: 'suggestion-warning',
	info: 'suggestion-info'
};

function SuggestionsSidebar({ suggestions }) {
	const items = useMemo(() => suggestions?.items || [], [suggestions]);

	return (
		<aside className="suggestions-container">
			<div className="suggestions-header">Suggestions</div>
			<div className="suggestions-list">
				{items.length === 0 && (
					<div className="suggestion-empty">No issues detected.</div>
				)}
				{items.map(item => (
					<details key={item.id} className={`suggestion-card ${SEVERITY_CLASS[item.severity] || ''}`} open>
						<summary>{item.title}</summary>
						<div className="suggestion-message">{item.message}</div>
						{item.scope && <div className="suggestion-scope">{item.scope}</div>}
					</details>
				))}
			</div>
		</aside>
	);
}

export default SuggestionsSidebar;
