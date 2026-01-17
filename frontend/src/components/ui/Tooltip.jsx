
import { useState } from 'react';

/**
 * Simple Tooltip Component
 */
export default function Tooltip({ children, content, className = '' }) {
    const [show, setShow] = useState(false);

    return (
        <div className={`relative flex items-center ${className}`}
            onMouseEnter={() => setShow(true)}
            onMouseLeave={() => setShow(false)}>
            {children}
            {show && (
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs text-white bg-slate-800 rounded shadow-lg whitespace-nowrap z-[9999] animate-fade-in-up pointer-events-none">
                    {content}
                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-800"></div>
                </div>
            )}
        </div>
    );
}
