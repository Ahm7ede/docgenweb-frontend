'use client';
import { useState, useEffect } from 'react';
import Sidebar from '@/app/components/Sidebar';
import { ClientService } from '@/lib/clientService';

const EMPTY_CLIENT = {
    name: '', phone: '', guardian_relation: 'S/O', guardian_name: '',
    age: '', aadhar_number: '', current_address: '', permanent_address: ''
};

export default function ClientsPage() {
    const [clients, setClients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [showForm, setShowForm] = useState(false);
    const [editClient, setEditClient] = useState(null);
    const [form, setForm] = useState(EMPTY_CLIENT);
    const [saving, setSaving] = useState(false);
    const [alert, setAlert] = useState(null);
    const [sameAddress, setSameAddress] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const showAlert = (type, msg) => {
        setAlert({ type, msg });
        setTimeout(() => setAlert(null), 3500);
    };

    const loadClients = async () => {
        setLoading(true);
        try {
            const data = await ClientService.getClients();
            setClients(data);
        } catch (e) {
            showAlert('error', 'Failed to load clients. Is the backend running?');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { loadClients(); }, []);

    const openAdd = () => {
        setEditClient(null);
        setForm(EMPTY_CLIENT);
        setSameAddress(false);
        setShowForm(true);
    };

    const openEdit = (c) => {
        setEditClient(c);
        setForm({
            name: c.name || '', phone: c.phone || '',
            guardian_relation: c.guardian_relation || 'S/O',
            guardian_name: c.guardian_name || '', age: c.age || '',
            aadhar_number: c.aadhar_number || '',
            current_address: c.current_address || '',
            permanent_address: c.permanent_address || '',
        });
        setSameAddress(c.current_address === c.permanent_address);
        setShowForm(true);
    };

    const handleSave = async () => {
        if (!form.name.trim()) { showAlert('error', 'Name is required'); return; }
        setSaving(true);
        try {
            const payload = { ...form };
            if (sameAddress) payload.permanent_address = payload.current_address;
            if (editClient) {
                payload._id = editClient._id;
                payload.id = editClient.id;
            }
            await ClientService.saveClient(payload);
            setShowForm(false);
            showAlert('success', `Client ${editClient ? 'updated' : 'added'} successfully!`);
            await loadClients();
        } catch (e) {
            showAlert('error', e.message);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (c) => {
        if (!confirm(`Delete ${c.name}?`)) return;
        try {
            const id = c._id?.$oid || c._id || c.id;
            await ClientService.deleteClient(id);
            showAlert('success', 'Client deleted');
            await loadClients();
        } catch (e) {
            showAlert('error', e.message);
        }
    };

    const filtered = clients.filter(c =>
        (c.name || '').toLowerCase().includes(search.toLowerCase()) ||
        (c.phone || '').includes(search) ||
        (c.aadhar_number || '').includes(search)
    );

    return (
        <div className="app-shell">
            <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
            <div className="main-content">
                <div className="top-bar">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <button className="mobile-toggle" onClick={() => setSidebarOpen(true)}>☰</button>
                        <span className="top-bar-title">Clients</span>
                    </div>
                    <button className="btn btn-primary" onClick={openAdd}>＋ Add Client</button>
                </div>
                <div className="page-body">
                    {alert && <div className={`alert alert-${alert.type}`}>{alert.msg}</div>}

                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
                        <div className="search-wrap" style={{ flex: 1 }}>
                            <span className="search-icon">🔍</span>
                            <input className="form-input" style={{ width: '100%' }}
                                placeholder="Search by name, phone or Aadhaar..."
                                value={search} onChange={e => setSearch(e.target.value)} />
                        </div>
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{filtered.length} client(s)</span>
                    </div>

                    {loading ? (
                        <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-secondary)' }}>Loading clients…</div>
                    ) : filtered.length === 0 ? (
                        <div className="empty-state">
                            <div className="empty-state-icon">👥</div>
                            <h3>No clients found</h3>
                            <p>Add your first client to get started.</p>
                        </div>
                    ) : (
                        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>Phone</th>
                                        <th>Aadhaar</th>
                                        <th>Address</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filtered.map(c => (
                                        <tr key={c._id || c.id}>
                                            <td>
                                                <div style={{ fontWeight: 600 }}>{c.name}</div>
                                                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{c.guardian_relation} {c.guardian_name}{c.age ? `, ${c.age} yrs` : ''}</div>
                                            </td>
                                            <td>{c.phone || '—'}</td>
                                            <td>{c.aadhar_number || '—'}</td>
                                            <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {c.current_address || '—'}
                                            </td>
                                            <td>
                                                <div style={{ display: 'flex', gap: 6 }}>
                                                    <button className="btn btn-ghost btn-sm" onClick={() => openEdit(c)}>✏️ Edit</button>
                                                    <button className="btn btn-danger btn-sm" onClick={() => handleDelete(c)}>🗑</button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {showForm && (
                <div className="modal-overlay" onClick={() => setShowForm(false)}>
                    <div className="modal" style={{ maxWidth: 600, maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
                        <div className="modal-title">{editClient ? '✏️ Edit Client' : '＋ Add Client'}</div>

                        <div className="grid-form">
                            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                                <label className="form-label">Full Name *</label>
                                <input className="form-input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Ahmed Khan" />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Phone</label>
                                <input className="form-input" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="9876543210" />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Age</label>
                                <input className="form-input" value={form.age} onChange={e => setForm({ ...form, age: e.target.value })} placeholder="e.g. 35" />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Guardian Relation</label>
                                <div style={{ display: 'flex', gap: 6 }}>
                                    {['S/O', 'D/O', 'W/O'].map(r => (
                                        <button key={r} type="button"
                                            className={`btn btn-sm ${form.guardian_relation === r ? 'btn-primary' : 'btn-ghost'}`}
                                            onClick={() => setForm({ ...form, guardian_relation: r })}>{r}</button>
                                    ))}
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Guardian Name</label>
                                <input className="form-input" value={form.guardian_name} onChange={e => setForm({ ...form, guardian_name: e.target.value })} placeholder="Father/Husband name" />
                            </div>
                            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                                <label className="form-label">Aadhaar Number</label>
                                <input className="form-input" value={form.aadhar_number} onChange={e => setForm({ ...form, aadhar_number: e.target.value })} placeholder="1234-5678-9012" />
                            </div>
                            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                                <label className="form-label">Current Address</label>
                                <textarea className="form-textarea" value={form.current_address} onChange={e => setForm({ ...form, current_address: e.target.value })} placeholder="Full current address" />
                            </div>
                            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                                <label className="form-label" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <span>Permanent Address</span>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 400, cursor: 'pointer' }}>
                                        <input type="checkbox" checked={sameAddress} onChange={e => { setSameAddress(e.target.checked); if (e.target.checked) setForm(f => ({ ...f, permanent_address: f.current_address })); }} />
                                        Same as current
                                    </label>
                                </label>
                                <textarea className="form-textarea" value={sameAddress ? form.current_address : form.permanent_address}
                                    disabled={sameAddress}
                                    onChange={e => setForm({ ...form, permanent_address: e.target.value })} placeholder="Full permanent address" />
                            </div>
                        </div>

                        <div className="modal-actions">
                            <button className="btn btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
                            <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                                {saving ? 'Saving…' : editClient ? 'Update Client' : 'Add Client'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
