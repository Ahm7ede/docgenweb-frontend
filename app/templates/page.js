'use client';
import { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import Sidebar from '@/app/components/Sidebar';
import { DocumentService } from '@/lib/storage';
import { getTemplateList } from '@/lib/templates';
import { TemplateService } from '@/lib/templateService';

const QuillEditor = dynamic(() => import('@/app/components/QuillEditor'), { ssr: false });

export default function TemplatesPage() {
    const [templates, setTemplates] = useState([]);
    const [selected, setSelected] = useState(null);
    const [content, setContent] = useState('');
    const [templateName, setTemplateName] = useState('');
    const [aiLoading, setAiLoading] = useState(false);
    const [alert, setAlert] = useState(null);
    const [listVisible, setListVisible] = useState(true);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const contentRef = useRef(content);
    contentRef.current = content;

    useEffect(() => {
        const loadAndSync = async () => {
            const remoteTemplates = await TemplateService.getTemplates();
            const localCustomTemplates = DocumentService.getCustomTemplates();
            const hardcodedTemplates = getTemplateList();

            let needsReFetch = false;

            // 1. Sync Hardcoded (Built-in) Templates
            for (const hb of hardcodedTemplates) {
                const exists = remoteTemplates.find(rt => rt.id === hb.id || rt.title === hb.title);
                if (!exists) {
                    console.log(`Syncing built-in template: ${hb.title}`);
                    await TemplateService.saveTemplate({ ...hb, category: 'system' });
                    needsReFetch = true;
                }
            }

            // 2. Sync Local Custom Templates (from localStorage)
            if (localCustomTemplates.length > 0) {
                for (const local of localCustomTemplates) {
                    const exists = remoteTemplates.find(rt => rt.id === local.id || rt.title === local.title);
                    if (!exists) {
                        console.log(`Syncing local custom template: ${local.title}`);
                        await TemplateService.saveTemplate({ ...local, category: 'custom' });
                        needsReFetch = true;
                    }
                }
            }

            const finalTemplates = needsReFetch ? await TemplateService.getTemplates() : remoteTemplates;
            setTemplates(finalTemplates);
        };
        loadAndSync();
    }, []);

    const showAlert = (type, msg) => {
        setAlert({ type, msg });
        setTimeout(() => setAlert(null), 3500);
    };

    const handleSelectTemplate = (t) => {
        setSelected(t);
        setContent(t.content || '');
        setTemplateName(t.title || '');
        setListVisible(false);
    };

    const handleNew = () => {
        setSelected(null);
        setContent('');
        setTemplateName('New Template');
        setListVisible(false);
    };

    const handleImport = async () => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.docx,.txt';
        input.onchange = async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            try {
                if (file.name.endsWith('.txt')) {
                    const text = await file.text();
                    setContent(`<p>${text.replace(/\n/g, '</p><p>')}</p>`);
                    setTemplateName(file.name.replace('.txt', ''));
                    showAlert('success', 'Text file imported.');
                } else if (file.name.endsWith('.docx')) {
                    const mammoth = await import('mammoth');
                    const arrayBuffer = await file.arrayBuffer();
                    const result = await mammoth.convertToHtml({ arrayBuffer });
                    let html = result.value;
                    html = html.replace(/\[([^\]]+)\]/g, '{{$1}}');
                    html = html.replace(/_{3,}/g, '{{fill_out}}');
                    setContent(html);
                    setTemplateName(file.name.replace('.docx', ''));
                    showAlert('success', 'DOCX imported successfully.');
                }
            } catch (err) {
                showAlert('error', `Import failed: ${err.message}`);
            }
        };
        input.click();
    };

    const handleAIRefine = async () => {
        const currentContent = contentRef.current;
        if (!currentContent.trim()) { showAlert('error', 'No content to refine.'); return; }
        setAiLoading(true);
        try {
            const res = await fetch('/api/ai-refine', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: currentContent })
            });
            if (!res.ok) throw new Error('Network response was not ok');
            const data = await res.json();
            if (data.error) throw new Error(data.error);
            if (!data.result) throw new Error('AI returned an empty result');
            setContent(data.result);
            showAlert('success', 'AI refinement complete. Placeholders tagged.');
        } catch (err) {
            showAlert('error', `AI failed: ${err.message}`);
        } finally {
            setAiLoading(false);
        }
    };

    const handleSave = async () => {
        if (!templateName.trim()) { showAlert('error', 'Template name required'); return; }
        try {
            const templateToSave = {
                id: selected?.id || selected?._id,
                title: templateName,
                content: contentRef.current,
                icon: '📝',
                subtitle: 'Custom Template'
            };
            const saved = await TemplateService.saveTemplate(templateToSave);
            setSelected(saved);
            const allTemplates = await TemplateService.getTemplates();
            setTemplates(allTemplates);
            showAlert('success', 'Template saved to Cloud!');
        } catch (err) {
            showAlert('error', `Save failed: ${err.message}`);
        }
    };

    const handleDeleteCustom = async (id, e) => {
        e.stopPropagation();
        if (!confirm('Delete this template permanently?')) return;
        try {
            await TemplateService.deleteTemplate(id);
            const allTemplates = await TemplateService.getTemplates();
            setTemplates(allTemplates);
            if (selected?.id === id || selected?._id === id) { setSelected(null); setContent(''); setTemplateName(''); }
            showAlert('success', 'Template deleted.');
        } catch (err) {
            showAlert('error', `Delete failed: ${err.message}`);
        }
    };

    return (
        <div className="app-shell">
            <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
            <div className="main-content">
                <div className="top-bar">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <button className="mobile-toggle" onClick={() => setSidebarOpen(true)}>☰</button>
                        <span className="top-bar-title">Templates</span>
                    </div>
                    <div className="btn-group">
                        <button className="btn btn-secondary btn-sm" onClick={handleAIRefine} disabled={aiLoading}>
                            {aiLoading ? '⏳ Refining…' : '✨ Refine with AI'}
                        </button>
                        <button className="btn btn-primary btn-sm" onClick={handleSave}>💾 Save Template</button>
                    </div>
                </div>
                <div style={{ display: 'flex', height: 'calc(100vh - var(--header-height))', overflow: 'hidden' }}>
                    {/* Template List */}
                    {listVisible && (
                        <div style={{ width: 240, borderRight: '1px solid var(--border)', overflowY: 'auto', background: 'var(--surface)', padding: '12px 8px', flexShrink: 0 }}>
                            {alert && <div className={`alert alert-${alert.type}`} style={{ margin: '0 4px 12px', fontSize: 12 }}>{alert.msg}</div>}
                            <button className="btn btn-primary" style={{ width: '100%', marginBottom: 12 }} onClick={handleNew}>＋ New Template</button>

                            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '4px 8px 6px' }}>Template Library</div>
                            {templates.map(t => (
                                <div key={t._id || t.id} onClick={() => handleSelectTemplate(t)}
                                    style={{ padding: '8px 10px', borderRadius: 7, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: selected?._id === (t._id || t.id) || selected?.id === (t._id || t.id) ? 'var(--primary-light)' : 'transparent', marginBottom: 2 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <span>{t.icon || '📝'}</span>
                                        <div>
                                            <div style={{ fontSize: 13, fontWeight: 500, color: selected?._id === (t._id || t.id) || selected?.id === (t._id || t.id) ? 'var(--primary)' : 'var(--text)' }}>{t.title}</div>
                                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{t.subtitle}</div>
                                        </div>
                                    </div>
                                    <button className="btn btn-danger btn-sm" style={{ padding: '2px 6px', fontSize: 10, opacity: 0.6 }} onClick={(e) => handleDeleteCustom(t._id || t.id, e)}>✕</button>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Editor Area */}
                    <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
                        {selected || content || templateName ? (
                            <>
                                <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', background: 'var(--surface)', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                                    {!listVisible && (
                                        <button className="btn btn-ghost btn-sm" onClick={() => setListVisible(true)}>
                                            ◀ Templates
                                        </button>
                                    )}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '1 1 200px' }}>
                                        <input className="form-input" value={templateName} onChange={e => setTemplateName(e.target.value)}
                                            placeholder="Template name..." style={{ width: '100%' }} />
                                        <span className="badge badge-primary" style={{ flexShrink: 0 }}>{selected ? 'Editing' : 'New'}</span>
                                    </div>
                                    {!selected && (
                                        <button className="btn btn-ghost btn-sm" onClick={handleImport} style={{ flexShrink: 0 }}>
                                            📁 Import .docx
                                        </button>
                                    )}
                                </div>
                                <div style={{ flex: 1, padding: '20px', overflow: 'auto', background: 'var(--bg)' }}>
                                    <div style={{ maxWidth: 800, margin: '0 auto', background: '#fff', borderRadius: 10, boxShadow: 'var(--shadow)', overflow: 'hidden' }}>
                                        <QuillEditor value={content} onChange={setContent} />
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="empty-state" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                                <div className="empty-state-icon">📋</div>
                                <h3>Select a template to preview or edit</h3>
                                <p>Or create a new one and import a .docx file</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
