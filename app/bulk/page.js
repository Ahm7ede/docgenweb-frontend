'use client';
import { useState, useRef } from 'react';
import Sidebar from '@/app/components/Sidebar';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

const NOTICE_FIELDS = [
    'advocate_name', 'advocate_address', 'advocate_contact', 'notice_date',
    'recipient_name', 'recipient_address', 'client_name', 'current_address',
    'loan_date', 'loan_amount', 'cheque_number', 'cheque_date',
    'cheque_amount', 'cheque_bank', 'cheque_branch', 'presenting_bank',
    'presentation_date', 'dishonour_date', 'dishonour_reason', 'cheque_amount_words'
];

function generateNoticeHTML(row) {
    return `<!DOCTYPE html><html><head><style>
    body{font-family:Arial,sans-serif;padding:40px;color:#333;line-height:1.7;font-size:13pt}
    p{margin-bottom:10px}ol{padding-left:20px}li{margin-bottom:8px}
  </style></head><body>
  <p><strong>${row.advocate_name || '[advocate_name]'}</strong><br/>Advocate<br/>
  ${row.advocate_address || '[advocate_address]'}<br/>${row.advocate_contact || '[advocate_contact]'}</p>
  <p>Date: <strong>${row.notice_date || '[notice_date]'}</strong></p>
  <p>To,<br/><strong>${row.recipient_name || '[recipient_name]'}</strong>,<br/>
  <strong>${row.recipient_address || '[recipient_address]'}</strong></p>
  <p><strong>Subject: LEGAL NOTICE UNDER SECTION 138 OF THE NEGOTIABLE INSTRUMENTS ACT, 1881</strong></p>
  <p>Sir/Madam,</p>
  <p>Under instructions from and on behalf of my client <strong>${row.client_name || '[client_name]'}</strong>, 
  having its address at <strong>${row.current_address || '[current_address]'}</strong>, I hereby issue you the following legal notice:</p>
  <ol>
    <li>That you had obtained a loan/financial assistance from my client on <strong>${row.loan_date || '[loan_date]'}</strong> 
    amounting to Rs. <strong>${row.loan_amount || '[loan_amount]'}</strong>.</li>
    <li>You issued a cheque bearing number <strong>${row.cheque_number || '[cheque_number]'}</strong> dated 
    <strong>${row.cheque_date || '[cheque_date]'}</strong> for Rs. <strong>${row.cheque_amount || '[cheque_amount]'}</strong> 
    drawn on <strong>${row.cheque_bank || '[cheque_bank]'}</strong>, <strong>${row.cheque_branch || '[cheque_branch]'}</strong>.</li>
    <li>The cheque was presented through <strong>${row.presenting_bank || '[presenting_bank]'}</strong> on 
    <strong>${row.presentation_date || '[presentation_date]'}</strong>.</li>
    <li>The cheque was dishonoured on <strong>${row.dishonour_date || '[dishonour_date]'}</strong> with reason: 
    "<strong>${row.dishonour_reason || '[dishonour_reason]'}</strong>".</li>
    <li>You are called upon to pay Rs. <strong>${row.cheque_amount || '[cheque_amount]'}</strong> 
    (Rupees <strong>${row.cheque_amount_words || '[cheque_amount_words]'}</strong>) within <strong>15 days</strong> from date of receipt.</li>
    <li>Failure to comply will invite criminal proceedings under Section 138 NI Act.</li>
  </ol>
  <p>Yours faithfully,<br/><strong>${row.advocate_name || '[advocate_name]'}</strong><br/>Advocate</p>
  </body></html>`;
}

function downloadSampleCSV() {
    const headers = NOTICE_FIELDS.join(',');
    const sample = ['John Doe', '123 Legal St', '9876543210', '2026-04-04',
        'Jane Smith', '456 Default Lane', 'ABC Corp', '789 Business Parkway',
        '2025-01-01', '50000', '123456', '2025-12-01',
        '50000', 'State Bank', 'Main Branch', 'City Bank',
        '2025-12-05', '2025-12-10', 'Insufficient Funds', 'Fifty Thousand Only'].join(',');
    const csv = headers + '\n' + sample;
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'bulk_notice_template.csv'; a.click();
    URL.revokeObjectURL(url);
}

export default function BulkPage() {
    const [rows, setRows] = useState([]);
    const [fileName, setFileName] = useState('');
    const [processing, setProcessing] = useState(false);
    const [progress, setProgress] = useState(0);
    const [alert, setAlert] = useState(null);
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const showAlert = (type, msg) => { setAlert({ type, msg }); setTimeout(() => setAlert(null), 4000); };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setFileName(file.name);
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const wb = XLSX.read(ev.target.result, { type: 'binary' });
                const ws = wb.Sheets[wb.SheetNames[0]];
                const data = XLSX.utils.sheet_to_json(ws, { header: 1 });
                if (data.length < 2) { showAlert('error', 'File is empty or has no data rows.'); return; }
                const headers = data[0];
                const parsedRows = data.slice(1).map(row => {
                    const obj = {};
                    headers.forEach((h, i) => { obj[h] = row[i] || ''; });
                    return obj;
                });
                setRows(parsedRows);
                showAlert('success', `Parsed ${parsedRows.length} rows successfully.`);
            } catch (err) {
                showAlert('error', `Parse error: ${err.message}`);
            }
        };
        reader.readAsBinaryString(file);
    };

    const handleGenerate = async () => {
        if (rows.length === 0) return;
        setProcessing(true);
        setProgress(0);
        for (let i = 0; i < rows.length; i++) {
            const html = generateNoticeHTML(rows[i]);
            const win = window.open('', `_notice_${i}`);
            win.document.write(html);
            win.document.close();
            setTimeout(() => win.print(), 500);
            setProgress(Math.round(((i + 1) / rows.length) * 100));
            await new Promise(r => setTimeout(r, 300));
        }
        setProcessing(false);
        showAlert('success', `Generated ${rows.length} notice(s). Check your browser tabs.`);
    };

    const handleDownloadAll = () => {
        if (rows.length === 0) return;
        const allHtml = rows.map(row => {
            const content = generateNoticeHTML(row);
            const bodyMatch = content.match(/<body>([\s\S]*)<\/body>/);
            const body = bodyMatch ? bodyMatch[1] : content;
            return `<div style="page-break-after: always;">${body}</div>`;
        }).join('');

        const win = window.open('', '_blank');
        win.document.write(`<!DOCTYPE html><html><head><style>
            body{font-family:Arial,sans-serif;padding:40px;color:#333;line-height:1.7;font-size:13pt}
            p{margin-bottom:10px}ol{padding-left:20px}li{margin-bottom:8px}
            @media print { .no-print { display: none; } }
        </style></head><body>${allHtml}</body></html>`);
        win.document.close();
        setTimeout(() => win.print(), 500);
    };

    const handleDownloadZip = async () => {
        if (rows.length === 0) return;
        setProcessing(true);
        setProgress(0);
        const zip = new JSZip();

        // Create hidden rendering container
        const container = document.createElement('div');
        container.style.position = 'absolute';
        container.style.left = '-9999px';
        container.style.top = '-9999px';
        container.style.width = '800px';
        document.body.appendChild(container);

        try {
            for (let i = 0; i < rows.length; i++) {
                const row = rows[i];
                const html = generateNoticeHTML(row);
                container.innerHTML = html;

                // Use html2canvas to capture the rendered HTML
                const canvas = await html2canvas(container, {
                    scale: 2,
                    useCORS: true,
                    logging: false
                });

                const imgData = canvas.toDataURL('image/png');
                const pdf = new jsPDF('p', 'mm', 'a4');
                const imgProps = pdf.getImageProperties(imgData);
                const pdfWidth = pdf.internal.pageSize.getWidth();
                const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

                pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
                const pdfBlob = pdf.output('blob');

                const safeName = (row.recipient_name || `notice_${i + 1}`).replace(/[^a-z0-9]/gi, '_').toLowerCase();
                zip.file(`${safeName}.pdf`, pdfBlob);

                setProgress(Math.round(((i + 1) / rows.length) * 100));
            }

            const content = await zip.generateAsync({ type: 'blob' });
            const url = URL.createObjectURL(content);
            const a = document.createElement('a');
            a.href = url;
            a.download = `bulk_notices_${new Date().getTime()}.zip`;
            a.click();
            URL.revokeObjectURL(url);
            showAlert('success', `ZIP file with ${rows.length} PDFs generated successfully!`);
        } catch (err) {
            console.error('ZIP Error:', err);
            showAlert('error', `ZIP generation failed: ${err.message}`);
        } finally {
            document.body.removeChild(container);
            setProcessing(false);
        }
    };

    const handleDownloadSingle = (row) => {
        const html = generateNoticeHTML(row);
        const win = window.open('', '_blank');
        win.document.write(html);
        win.document.close();
        setTimeout(() => win.print(), 500);
    };

    return (
        <div className="app-shell">
            <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
            <div className="main-content">
                <div className="top-bar">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <button className="mobile-toggle" onClick={() => setSidebarOpen(true)}>☰</button>
                        <span className="top-bar-title">Bulk Notice Generator</span>
                    </div>
                    <button className="btn btn-ghost btn-sm" onClick={downloadSampleCSV}>⬇ Download Template CSV</button>
                </div>
                <div className="page-body">
                    {alert && <div className={`alert alert-${alert.type}`}>{alert.msg}</div>}

                    {/* Upload Zone */}
                    <div style={{ border: '2px dashed var(--border)', borderRadius: 12, padding: 40, textAlign: 'center', marginBottom: 24, background: rows.length > 0 ? 'var(--success-light)' : 'var(--surface)', cursor: 'pointer', transition: 'all 0.2s' }}
                        onClick={() => document.getElementById('fileInput').click()}>
                        <input id="fileInput" type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={handleFileUpload} />
                        <div style={{ fontSize: 40, marginBottom: 12 }}>{rows.length > 0 ? '✅' : '📊'}</div>
                        <div style={{ fontWeight: 600, fontSize: 15 }}>
                            {rows.length > 0 ? `${fileName} — ${rows.length} row(s) ready` : 'Click to upload Excel or CSV file'}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 5 }}>
                            Each row generates one Section 138 legal notice
                        </div>
                    </div>

                    <div className="btn-group" style={{ marginBottom: 24 }}>
                        <button className="btn btn-primary btn-lg" onClick={handleGenerate} disabled={rows.length === 0 || processing} style={{ flex: 1 }}>
                            {processing ? `⏳ Processing… ${progress}%` : `📄 Separate Tabs`}
                        </button>
                        <button className="btn btn-secondary btn-lg" onClick={handleDownloadAll} disabled={rows.length === 0 || processing} style={{ flex: 1 }}>
                            🖨 Single PDF
                        </button>
                        <button className="btn btn-dark btn-lg" onClick={handleDownloadZip} disabled={rows.length === 0 || processing} style={{ flex: 1, background: '#333', color: '#fff' }}>
                            {processing ? `⏳ ZIPing… ${progress}%` : `🗜 Download ZIP`}
                        </button>
                    </div>

                    {processing && (
                        <div style={{ background: 'var(--surface2)', borderRadius: 99, height: 6, overflow: 'hidden', marginBottom: 24 }}>
                            <div style={{ height: '100%', background: 'var(--primary)', width: `${progress}%`, transition: 'width 0.3s', borderRadius: 99 }} />
                        </div>
                    )}

                    {/* Preview Table */}
                    {rows.length > 0 && (
                        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', fontWeight: 600, fontSize: 14 }}>
                                Preview — {rows.length} rows
                            </div>
                            <div style={{ overflowX: 'auto' }}>
                                <table className="data-table">
                                    <thead>
                                        <tr>
                                            <th>#</th>
                                            {Object.keys(rows[0]).slice(0, 6).map(h => <th key={h}>{h}</th>)}
                                            <th>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {rows.slice(0, 50).map((row, i) => (
                                            <tr key={i}>
                                                <td style={{ color: 'var(--text-muted)' }}>{i + 1}</td>
                                                {Object.values(row).slice(0, 6).map((v, j) => <td key={j}>{String(v || '—')}</td>)}
                                                <td>
                                                    <button className="btn btn-ghost btn-sm" onClick={() => handleDownloadSingle(row)}>⬇ Download</button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {rows.length > 50 && <div style={{ padding: '10px 18px', fontSize: 12, color: 'var(--text-secondary)' }}>…and {rows.length - 50} more rows</div>}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
