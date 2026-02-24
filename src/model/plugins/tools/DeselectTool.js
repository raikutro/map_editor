import { Tool } from '@/model/ToolSystem.js';

export default class DeselectTool extends Tool {
    constructor() {
        super();
        this.metadata.id = 'builtin.deselect';
        this.metadata.name = 'Deselect';
        this.metadata.namespace = 'builtin.tools.select';
        this.metadata.version = '0.1.0';
        this.metadata.author = 'builtin';
        this.metadata.description = 'Clear the current selection.';
        this.metadata.selectable = false; // Action tool
    }

    onActivate(ctx) {
        if (!ctx.doc || typeof ctx.doc.selection?.clear !== 'function') return;
        ctx.doc.selection.clear();
        ctx.api.editor.notifyChange();
    }
}
