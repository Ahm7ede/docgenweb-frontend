'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const navItems = [
    { href: '/', icon: '📄', label: 'Documents' },
    { href: '/clients', icon: '👥', label: 'Clients' },
    { href: '/templates', icon: '📋', label: 'Templates' },
    { href: '/bulk', icon: '⚡', label: 'Bulk Generator' },
];

export default function Sidebar({ isOpen, onClose }) {
    const pathname = usePathname();

    return (
        <>
            {/* Mobile Overlay */}
            {isOpen && (
                <div
                    className="modal-overlay"
                    style={{ zIndex: 999 }}
                    onClick={onClose}
                />
            )}

            <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
                <div className="sidebar-brand">
                    <div className="sidebar-brand-icon">D</div>
                    <div>
                        <div className="sidebar-brand-name">DocGen</div>
                        <div className="sidebar-brand-sub">Legal Document Suite</div>
                    </div>
                    {/* Close button for mobile */}
                    <button className="mobile-toggle" onClick={onClose} style={{ marginLeft: 'auto', color: '#fff' }}>✕</button>
                </div>

                <div className="sidebar-section-label">Navigation</div>

                <nav className="sidebar-nav">
                    {navItems.map(item => {
                        const isActive = item.href === '/'
                            ? pathname === '/'
                            : pathname.startsWith(item.href);
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={`nav-item ${isActive ? 'active' : ''}`}
                                onClick={onClose}
                            >
                                <span className="nav-icon">{item.icon}</span>
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>
            </aside>
        </>
    );
}
