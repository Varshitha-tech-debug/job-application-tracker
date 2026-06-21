/**
 * src/context/ToastContext.jsx
 *
 * Provides a global toast notification system.
 * Usage in any component:
 *   const { toast } = useToast();
 *   toast.success('Application saved!');
 *   toast.error('Something went wrong');
 *   toast.info('Drag cards to update status');
 */

import { createContext, useContext, useState, useCallback } from 'react';

const ToastContext = createContext(null);

let idCounter = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'info', duration = 3500) => {
    const id = ++idCounter;
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, duration);
  }, []);

  const dismiss = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const toast = {
    success: (msg, dur) => addToast(msg, 'success', dur),
    error:   (msg, dur) => addToast(msg, 'error',   dur),
    info:    (msg, dur) => addToast(msg, 'info',     dur),
  };

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
};

// ── Toast Container & Item ────────────────────────────────────────────────────

const ICONS = {
  success: '✓',
  error:   '✕',
  info:    'ℹ',
};

const COLORS = {
  success: 'var(--success)',
  error:   'var(--danger)',
  info:    'var(--accent)',
};

function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div style={{
      position:      'fixed',
      bottom:        '1.5rem',
      right:         '1.5rem',
      zIndex:        9999,
      display:       'flex',
      flexDirection: 'column',
      gap:           '0.625rem',
      pointerEvents: 'none',
    }}>
      {toasts.map(t => (
        <ToastItem key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ToastItem({ toast, onDismiss }) {
  const color = COLORS[toast.type] || COLORS.info;
  const icon  = ICONS[toast.type]  || ICONS.info;

  return (
    <div
      style={{
        pointerEvents:   'all',
        display:         'flex',
        alignItems:      'center',
        gap:             '0.625rem',
        background:      'var(--bg-elevated)',
        border:          `1px solid ${color}40`,
        borderLeft:      `3px solid ${color}`,
        borderRadius:    '8px',
        padding:         '0.7rem 1rem',
        minWidth:        '260px',
        maxWidth:        '380px',
        boxShadow:       '0 4px 20px rgba(0,0,0,0.4)',
        animation:       'toast-in 0.25s ease',
        fontSize:        '0.875rem',
        color:           'var(--text-primary)',
      }}
    >
      {/* Icon badge */}
      <span style={{
        width:          '20px',
        height:         '20px',
        borderRadius:   '50%',
        background:     `${color}22`,
        color:          color,
        display:        'flex',
        alignItems:     'center',
        justifyContent: 'center',
        fontWeight:     700,
        fontSize:       '0.75rem',
        flexShrink:     0,
      }}>
        {icon}
      </span>

      <span style={{ flex: 1 }}>{toast.message}</span>

      <button
        onClick={() => onDismiss(toast.id)}
        style={{
          background: 'none',
          border:     'none',
          color:      'var(--text-muted)',
          cursor:     'pointer',
          padding:    '0 0 0 0.25rem',
          fontSize:   '1rem',
          lineHeight: 1,
          flexShrink: 0,
        }}
        aria-label="Dismiss notification"
      >
        ×
      </button>
    </div>
  );
}
