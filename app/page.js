'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from './components/Sidebar';
import { DocumentService as LocalStorageService } from '@/lib/storage';
import { DocumentService } from '@/lib/documentService';
import { TemplateService } from '@/lib/templateService';
import { getTemplateList } from '@/lib/templates';

function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric'
  });
}

export default function HomePage() {
  const router = useRouter();
  const [documents, setDocuments] = useState([]);
  const [showPicker, setShowPicker] = useState(false);
  const [customTemplates, setCustomTemplates] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      const remoteDocs = await DocumentService.getDocuments();
      const localDocs = LocalStorageService.getDocuments();

      // Migration: Sync local docs to MongoDB if they don't exist
      if (localDocs.length > 0) {
        console.log('Migrating local documents to MongoDB...');
        for (const doc of localDocs) {
          const exists = remoteDocs.find(rd => rd.id === doc.id || rd.title === doc.title);
          if (!exists) {
            await DocumentService.saveDocument(doc);
          }
        }
      }

      const finalDocs = await DocumentService.getDocuments();
      setDocuments(finalDocs);

      const remoteTemplates = await TemplateService.getTemplates();
      setCustomTemplates(remoteTemplates);
    };
    loadData();
  }, []);

  const handleNewFromTemplate = (templateId) => {
    setShowPicker(false);
    router.push(`/editor/new?templateId=${templateId}`);
  };

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    if (confirm('Delete this document permanently from Cloud?')) {
      await DocumentService.deleteDocument(id);
      const updatedDocs = await DocumentService.getDocuments();
      setDocuments(updatedDocs);
    }
  };

  const handleDownloadPDF = (doc, e) => {
    e.stopPropagation();
    const printWin = window.open('', '_blank');
    printWin.document.write(`<!DOCTYPE html><html><head>
      <title>${doc.title || 'Document'}</title>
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
    </head><body>${doc.content || ''}</body></html>`);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => printWin.print(), 400);
  };

  const builtInTemplates = getTemplateList();
  const allTemplates = [...builtInTemplates, ...customTemplates];

  const [isHydrated, setIsHydrated] = useState(false);
  useEffect(() => setIsHydrated(true), []);

  return (
    <div className="app-shell">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="main-content">
        <div className="top-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button className="mobile-toggle" onClick={() => setSidebarOpen(true)}>☰</button>
            <span className="top-bar-title">Documents {isHydrated ? '✅' : '⏳'}</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => alert('JS is working on this device!')}
              style={{ padding: '4px 8px', fontSize: '10px' }}
            >
              Test JS
            </button>
            <button className="btn btn-primary" onClick={() => setShowPicker(true)}>
              ＋ New Document
            </button>
          </div>
        </div>
        <div className="page-body">
          {documents.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">📄</div>
              <h3>No documents yet</h3>
              <p>Click "New Document" to create one from a template.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
              {documents.map(doc => (
                <div
                  key={doc._id || doc.id}
                  className="card"
                  onClick={() => router.push(`/editor/${doc._id || doc.id}`)}
                  style={{ cursor: 'pointer', position: 'relative' }}
                >
                  <div style={{ fontSize: 28, marginBottom: 10 }}>📄</div>
                  <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {doc.title || 'Untitled Document'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    {doc.type && <span className="badge badge-primary" style={{ marginRight: 6 }}>{doc.type}</span>}
                    Modified {formatDate(doc.updatedAt)}
                  </div>
                  <div style={{ position: 'absolute', top: 12, right: 12, display: 'flex', gap: 6 }}>
                    <button
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '4px 8px', fontSize: 10, opacity: 0, transition: 'opacity 0.15s' }}
                      onClick={(e) => handleDownloadPDF(doc, e)}
                      onMouseEnter={e => e.currentTarget.style.opacity = 1}
                      onMouseLeave={e => e.currentTarget.style.opacity = 0}
                    >📄 PDF</button>
                    <button
                      className="btn btn-danger btn-sm"
                      style={{ padding: '4px 8px', fontSize: 10, opacity: 0, transition: 'opacity 0.15s' }}
                      onClick={(e) => handleDelete(doc._id || doc.id, e)}
                      onMouseEnter={e => e.currentTarget.style.opacity = 1}
                      onMouseLeave={e => e.currentTarget.style.opacity = 0}
                    >🗑</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showPicker && (
        <div className="modal-overlay" onClick={() => setShowPicker(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-title">Choose a Template</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, maxHeight: 400, overflowY: 'auto' }}>
              {allTemplates.map(t => (
                <div
                  key={t._id || t.id}
                  onClick={() => handleNewFromTemplate(t._id || t.id)}
                  style={{
                    padding: '14px',
                    border: '1.5px solid var(--border)',
                    borderRadius: 8,
                    cursor: 'pointer',
                    transition: 'all 0.15s'
                  }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--primary)'; e.currentTarget.style.background = 'var(--primary-light)'; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = ''; }}
                >
                  <div style={{ fontSize: 22, marginBottom: 5 }}>{t.icon || '📄'}</div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{t.title}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>{t.subtitle}</div>
                </div>
              ))}
            </div>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setShowPicker(false)}>Cancel</button>
              <button className="btn btn-secondary" onClick={() => { setShowPicker(false); router.push('/editor/new'); }}>Blank Document</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
