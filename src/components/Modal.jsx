import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export default function Modal({ title, onClose, children, size = 'md' }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  function onKeyDown(e) {
    if (e.key === 'Escape') { closeRef.current(); return; }
    if (e.key !== 'Tab') return;
    const nodes = [...ref.current.querySelectorAll('button, [href], input, select, textarea')]
      .filter((n) => !n.disabled);
    if (!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-ink-950/55 sm:items-center sm:p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={onKeyDown}
        className={`max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-[14px] bg-white shadow-2xl outline-none
          sm:max-h-[90dvh] sm:rounded-[10px] ${size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-3.5 sm:px-5 sm:py-4">
          <h2 className="text-lg font-semibold text-ink-900 sm:text-xl">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="-mr-1.5 rounded-md p-2 text-muted hover:bg-surface hover:text-ink-900"
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}