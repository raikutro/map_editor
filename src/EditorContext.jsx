import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import { Editor } from '@/model';

const EditorContext = createContext(null);

/**
 * EditorProvider creates a single Editor instance and exposes a reactive snapshot.
 */
function EditorProvider({ children }) {
	const editor = useMemo(() => new Editor(), []);
	const snapshot = useSyncExternalStore(
		editor.subscribe.bind(editor),
		editor.getSnapshot.bind(editor)
	);

	const value = useMemo(() => ({ editor, snapshot }), [editor, snapshot]);

	useEffect(() => {
		return () => editor.destroy();
	}, [editor]);

	return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>;
}

/**
 * Access the editor and the current reactive snapshot.
 * @returns {{editor: Editor, snapshot: {version:number, doc:any}}}
 */
function useEditor() {
	const ctx = useContext(EditorContext);
	if (!ctx) {
		throw new Error('useEditor must be used within EditorProvider');
	}
	return ctx;
}

export { EditorProvider, useEditor };
