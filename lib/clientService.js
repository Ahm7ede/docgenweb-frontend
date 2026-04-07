// lib/clientService.js - REST API calls to Express backend
let BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8080';
if (!BACKEND_URL.startsWith('http')) {
    BACKEND_URL = `http://${BACKEND_URL}`;
}
const BASE = BACKEND_URL;

async function apiFetch(path, method = 'GET', body = null) {
    const opts = {
        method,
        headers: { 'Content-Type': 'application/json' },
    };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(`${BASE}${path}`, opts);
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Request failed: ${res.status}`);
    }
    return res.json();
}

export const ClientService = {
    getClients: () => apiFetch('/clients'),

    saveClient(client) {
        const isUpdate = !!(client._id || client.id);
        if (isUpdate) {
            const rawId = client._id || client.id;
            const id = typeof rawId === 'object' ? (rawId.$oid || rawId.toString()) : rawId;
            return apiFetch(`/clients/${encodeURIComponent(id)}`, 'PUT', client);
        }
        return apiFetch('/clients', 'POST', client);
    },

    deleteClient(id) {
        const rawId = typeof id === 'object' ? (id.$oid || id.toString()) : id;
        return apiFetch(`/clients/${encodeURIComponent(rawId)}`, 'DELETE');
    }
};
