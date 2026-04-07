// lib/templateService.js - handles template CRUD via Express API
let BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8080';
if (!BACKEND_URL.startsWith('http')) {
    BACKEND_URL = `http://${BACKEND_URL}`;
}
const API_URL = BACKEND_URL;

export const TemplateService = {
    async getTemplates() {
        try {
            const response = await fetch(`${API_URL}/templates`);
            if (!response.ok) throw new Error('Failed to fetch templates');
            return await response.json();
        } catch (error) {
            console.error('Error in getTemplates:', error);
            return [];
        }
    },

    async saveTemplate(template) {
        try {
            const isUpdate = !!template._id || !!template.id;
            const method = isUpdate ? 'PUT' : 'POST';
            const id = template._id || template.id;
            const url = isUpdate ? `${API_URL}/templates/${id}` : `${API_URL}/templates`;

            const response = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(template),
            });

            if (!response.ok) throw new Error('Failed to save template');
            return await response.json();
        } catch (error) {
            console.error('Error in saveTemplate:', error);
            throw error;
        }
    },

    async deleteTemplate(id) {
        try {
            const response = await fetch(`${API_URL}/templates/${id}`, {
                method: 'DELETE',
            });
            if (!response.ok) throw new Error('Failed to delete template');
            return await response.json();
        } catch (error) {
            console.error('Error in deleteTemplate:', error);
            throw error;
        }
    }
};
