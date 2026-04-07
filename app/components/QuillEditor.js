'use client';
import { useEffect, useRef } from 'react';
import 'quill/dist/quill.snow.css';
import Quill from 'quill';

const TOOLBAR = [
    [{ header: [1, 2, 3, false] }],
    [{ font: [] }],
    [{ size: ['small', false, 'large', 'huge'] }],
    ['bold', 'italic', 'underline', 'strike'],
    [{ color: [] }, { background: [] }],
    [{ list: 'ordered' }, { list: 'bullet' }],
    [{ align: [] }],
    ['link', 'clean'],
];

export default function QuillEditor({ value, onChange }) {
    const containerRef = useRef(null);
    const quillRef = useRef(null);
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;
    const isUpdating = useRef(false);

    useEffect(() => {
        if (quillRef.current || !containerRef.current) return;

        const q = new Quill(containerRef.current, {
            theme: 'snow',
            modules: { toolbar: TOOLBAR },
            placeholder: 'Start typing your legal document…',
        });

        q.clipboard.dangerouslyPasteHTML(value || '');

        q.on('text-change', () => {
            if (isUpdating.current) return;
            onChangeRef.current(q.root.innerHTML);
        });

        quillRef.current = q;
    }, []); // eslint-disable-line

    useEffect(() => {
        const q = quillRef.current;
        if (!q) return;
        if (q.root.innerHTML === value) return;
        isUpdating.current = true;
        const sel = q.getSelection();
        q.clipboard.dangerouslyPasteHTML(value || '');
        if (sel) q.setSelection(sel.index, sel.length);
        isUpdating.current = false;
    }, [value]);

    return (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div ref={containerRef} style={{ minHeight: 600, fontSize: '14pt', fontFamily: 'inherit' }} />
        </div>
    );
}
