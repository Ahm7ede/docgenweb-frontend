'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import Sidebar from '@/app/components/Sidebar';
import { DocumentService } from '@/lib/documentService';
import { TemplateService } from '@/lib/templateService';
import { getTemplateById } from '@/lib/templates';
import { ClientService } from '@/lib/clientService';

const QuillEditor = dynamic(() => import('@/app/components/QuillEditor'), { ssr: false });

const CLIENT_PLACEHOLDERS = {
    '{{client_name}}': 'name',
    '{{client_age}}': 'age',
    '{{guardian_relation}}': 'guardian_relation',
    '{{guardian_name}}': 'guardian_name',
    '{{current_address}}': 'current_address',
    '{{permanent_address}}': 'permanent_address',
    '{{aadhar_number}}': 'aadhar_number',
    '{{phone_number}}': 'phone',
};

export default function EditorPage() {
    const router = useRouter();
    const params = useParams();
    const searchParams = useSearchParams();
    const docId = params.id;
    const templateId = searchParams.get('templateId');

    const [title, setTitle] = useState('Untitled Document');
    const [content, setContent] = useState('');
    const [saving, setSaving] = useState(false);
    const [savedId, setSavedId] = useState(null);
    const [showClients, setShowClients] = useState(false);
    const [clients, setClients] = useState([]);
    const [clientSearch, setClientSearch] = useState('');
    const [clientsLoading, setClientsLoading] = useState(false);
    const [alert, setAlert] = useState(null);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const contentRef = useRef(content);
    contentRef.current = content;

    const showAlert = (type, msg) => {
        setAlert({ type, msg });
        setTimeout(() => setAlert(null), 3000);
    };

    // Load document or template
    useEffect(() => {
        const load = async () => {
            if (docId === 'new') {
                if (templateId) {
                    // Try built-in first
                    let t = getTemplateById(templateId);
                    if (!t) {
                        // Then try MongoDB templates
                        const remoteTemplates = await TemplateService.getTemplates();
                        t = remoteTemplates.find(rt => rt._id === templateId || rt.id === templateId);
                    }
                    if (t) {
                        setTitle(t.title || 'New Document');
                        setContent(t.content || '');
                    }
                }
            } else {
                try {
                    const allDocs = await DocumentService.getDocuments();
                    const doc = allDocs.find(d => d._id === docId || d.id === docId);
                    if (doc) {
                        setTitle(doc.title || 'Untitled');
                        setContent(doc.content || '');
                        setSavedId(doc._id || doc.id);
                    }
                } catch (err) {
                    showAlert('error', 'Failed to load document from Cloud.');
                }
            }
        };
        load();
    }, [docId, templateId]);

    const handleSave = useCallback(async () => {
        if (saving) return;
        setSaving(true);
        try {
            const docData = {
                id: savedId,
                title,
                content: contentRef.current,
                type: templateId || undefined,
            };
            const saved = await DocumentService.saveDocument(docData);
            setSavedId(saved._id || saved.id);
            // If it was a 'new' document, update the URL without refreshing
            if (docId === 'new' && (saved._id || saved.id)) {
                window.history.replaceState(null, '', `/editor/${saved._id || saved.id}`);
            }
            return saved;
        } catch (err) {
            showAlert('error', 'Auto-save failed.');
        } finally {
            setSaving(false);
        }
    }, [savedId, title, templateId, docId, saving]);

    // Auto-save every 10s
    useEffect(() => {
        const interval = setInterval(handleSave, 10000);
        return () => clearInterval(interval);
    }, [handleSave]);

    const handleExportPDF = () => {
        const printWin = window.open('', '_blank');
        printWin.document.write(`<!DOCTYPE html><html><head>
      <title>${title}</title>
      <style>
        body { font-family: 'Times New Roman', serif; padding: 60px; max-width: 800px; margin: 0 auto; font-size: 13pt; line-height: 1.8; color: #000; }
        h1,h2,h3 { font-weight: bold; margin: 16px 0 8px; }
        p { margin: 8px 0; }
        ol,ul { padding-left: 24px; margin: 8px 0; }
        li { margin-bottom: 6px; }
        strong { font-weight: bold; }
        hr { border: 1px solid #000; margin: 16px 0; }
        @media print { body { padding: 20px; } }
      </style>
    </head><body>${contentRef.current}</body></html>`);
        printWin.document.close();
        printWin.focus();
        setTimeout(() => printWin.print(), 400);
    };

    const loadClients = async () => {
        setClientsLoading(true);
        try {
            const data = await ClientService.getClients();
            setClients(data);
        } catch {
            showAlert('error', 'Could not load clients. Is the backend running?');
        } finally {
            setClientsLoading(false);
        }
    };

    const openClientPanel = () => {
        setShowClients(true);
        loadClients();
    };

    const handleSelectClient = (client) => {
        let html = contentRef.current;
        let count = 0;
        Object.entries(CLIENT_PLACEHOLDERS).forEach(([token, field]) => {
            const val = client[field];
            if (val) {
                const regex = new RegExp(token.replace(/[{}]/g, '\\$&'), 'gi');
                if (regex.test(html)) count++;
                html = html.replace(regex, val);
            }
        });
        setContent(html);
        setShowClients(false);
        if (count === 0) {
            showAlert('error', 'No matching placeholders found in this document.');
        } else {
            showAlert('success', `Filled ${count} placeholder(s) for ${client.name || 'client'}.`);
        }
    };

    const filteredClients = clients.filter(c =>
        (c.name || '').toLowerCase().includes(clientSearch.toLowerCase()) ||
        (c.aadhar_number || '').includes(clientSearch)
    );

    return (
        <div className="app-shell">
            <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
            <div className="main-content">
                <div className="top-bar">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <button className="mobile-toggle" onClick={() => setSidebarOpen(true)}>☰</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => { handleSave(); router.push('/'); }}>← Back</button>
                        <input
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                            style={{
                                border: 'none',
                                outline: 'none',
                                fontSize: 16,
                                fontWeight: 600,
                                background: 'transparent',
                                color: 'var(--text)',
                                minWidth: 100,
                                flex: 1
                            }}
                            placeholder="Document title..."
                        />
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                        {alert && (
                            <div className={`alert alert-${alert.type}`} style={{ marginBottom: 0, padding: '6px 12px' }}>
                                {alert.msg}
                            </div>
                        )}
                        <button className="btn btn-ghost btn-sm" onClick={openClientPanel}>👤 Fill Client</button>
                        <button className="btn btn-secondary btn-sm" onClick={handleExportPDF}>🖨 Export PDF</button>
                        <button className="btn btn-primary btn-sm" onClick={handleSave} disabled={saving}>
                            {saving ? 'Saving…' : '💾 Save'}
                        </button>
                    </div>
                </div>

                <div style={{ flex: 1, overflow: 'auto', padding: '0 0 40px', background: 'var(--bg)' }}>
                    <div className="editor-container" style={{ maxWidth: 860, margin: '24px auto', background: '#fff', borderRadius: 10, boxShadow: 'var(--shadow)', minHeight: 'calc(100vh - 150px)', overflow: 'hidden' }}>
                        <QuillEditor value={content} onChange={setContent} />
                    </div>
                </div>
            </div>

            {/* Client Selector Panel */}
            {showClients && (
                <div className="modal-overlay" onClick={() => setShowClients(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-title">👤 Select Client to Auto-Fill</div>
                        <div className="search-wrap" style={{ marginBottom: 14 }}>
                            <span className="search-icon">🔍</span>
                            <input
                                className="form-input"
                                style={{ width: '100%' }}
                                placeholder="Search by name or Aadhaar..."
                                value={clientSearch}
                                onChange={e => setClientSearch(e.target.value)}
                                autoFocus
                            />
                        </div>
                        <div style={{ maxHeight: 320, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {clientsLoading ? <p style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>Loading…</p> :
                                filteredClients.length === 0 ? <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No clients found.</p> :
                                    filteredClients.map(c => (
                                        <div
                                            key={c._id || c.id}
                                            onClick={() => handleSelectClient(c)}
                                            style={{ padding: '10px 14px', border: '1.5px solid var(--border)', borderRadius: 8, cursor: 'pointer', transition: 'all 0.15s' }}
                                            onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--primary)'; e.currentTarget.style.background = 'var(--primary-light)'; }}
                                            onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = ''; }}
                                        >
                                            <div style={{ fontWeight: 600, fontSize: 14 }}>{c.name}</div>
                                            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                                                {c.phone && <span style={{ marginRight: 10 }}>📱 {c.phone}</span>}
                                                {c.aadhar_number && <span>🪪 {c.aadhar_number}</span>}
                                            </div>
                                        </div>
                                    ))
                            }
                        </div>
                        <div className="modal-actions">
                            <button className="btn btn-ghost" onClick={() => setShowClients(false)}>Cancel</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
