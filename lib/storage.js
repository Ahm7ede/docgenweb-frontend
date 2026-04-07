// lib/storage.js - mirrors mobile DocumentService using localStorage
// Using Math.random for generic UUIDs because crypto.randomUUID fails on mobile HTTP.
function generateId() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

const DOCS_KEY = '@docgen_documents';
const TEMPLATES_KEY = '@docgen_custom_templates';

function load(key) {
    if (typeof window === 'undefined') return [];
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : [];
    } catch { return []; }
}

function save(key, data) {
    if (typeof window === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(data));
}

export const DocumentService = {
    getDocuments() {
        const docs = load(DOCS_KEY);
        return docs
            .filter(d => d && d.id)
            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    },

    saveDocument(doc) {
        const docs = load(DOCS_KEY);
        const now = new Date().toISOString();
        const id = doc.id || generateId();
        const idx = docs.findIndex(d => d.id === id);
        const updated = { ...doc, id, updatedAt: now, createdAt: doc.createdAt || now };
        if (idx >= 0) {
            docs[idx] = updated;
        } else {
            docs.unshift(updated);
        }
        save(DOCS_KEY, docs);
        return updated;
    },

    getDocument(id) {
        return load(DOCS_KEY).find(d => d.id === id) || null;
    },

    deleteDocument(id) {
        const docs = load(DOCS_KEY).filter(d => d.id !== id);
        save(DOCS_KEY, docs);
    },

    getCustomTemplates() {
        return load(TEMPLATES_KEY);
    },

    saveCustomTemplate(template) {
        const templates = load(TEMPLATES_KEY);
        const id = template.id || generateId();
        const idx = templates.findIndex(t => t.id === id);
        const updated = { ...template, id };
        if (idx >= 0) {
            templates[idx] = updated;
        } else {
            templates.unshift(updated);
        }
        save(TEMPLATES_KEY, templates);
        return updated;
    },

    deleteCustomTemplate(id) {
        const templates = load(TEMPLATES_KEY).filter(t => t.id !== id);
        save(TEMPLATES_KEY, templates);
    }
};
