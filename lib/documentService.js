// lib/documentService.js - handles legal document CRUD via Express API
let BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8080';
if (!BACKEND_URL.startsWith('http')) {
    BACKEND_URL = `http://${BACKEND_URL}`;
}
const API_URL = BACKEND_URL;

export const DocumentService = {
    async getDocuments() {
        try {
            const response = await fetch(`${API_URL}/documents`);
            if (!response.ok) throw new Error('Failed to fetch documents');
            return await response.json();
        } catch (error) {
            console.error('Error in getDocuments:', error);
            return [];
        }
    },

    async saveDocument(doc) {
        try {
            const isUpdate = !!(doc._id || doc.id);
            const method = isUpdate ? 'PUT' : 'POST';
            const id = doc._id || doc.id;
            const url = isUpdate ? `${API_URL}/documents/${id}` : `${API_URL}/documents`;

            const response = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(doc),
            });

            if (!response.ok) throw new Error('Failed to save document');
            return await response.json();
        } catch (error) {
            console.error('Error in saveDocument:', error);
            throw error;
        }
    },

    async deleteDocument(id) {
        try {
            const response = await fetch(`${API_URL}/documents/${id}`, {
                method: 'DELETE',
            });
            if (!response.ok) throw new Error('Failed to delete document');
            return await response.json();
        } catch (error) {
            console.error('Error in deleteDocument:', error);
            throw error;
        }
    }
};
