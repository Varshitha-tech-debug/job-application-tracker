/**
 * src/components/ConfirmModal.jsx
 *
 * A proper delete-confirmation modal — replaces the ugly browser window.confirm().
 * Props:
 *   message   — the question to display (string)
 *   onConfirm — called when user clicks "Delete"
 *   onCancel  — called when user clicks "Cancel" or the overlay
 *   isLoading — shows a spinner on the confirm button while async op runs
 */

import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';

export default function ConfirmModal({ message, onConfirm, onCancel, isLoading = false }) {
  // Close on Escape key
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onCancel]);

  return (
    <div
      className="modal-overlay"
      onClick={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div className="modal" style={{ maxWidth: 400 }}>
        {/* Icon */}
        <div style={{
          display:        'flex',
          alignItems:     'center',
          justifyContent: 'center',
          width:          '48px',
          height:         '48px',
          borderRadius:   '50%',
          background:     'color-mix(in srgb, var(--danger) 12%, transparent)',
          margin:         '0 auto 1.25rem',
        }}>
          <AlertTriangle size={22} color="var(--danger)" />
        </div>

        {/* Title */}
        <h3 style={{
          textAlign:    'center',
          marginBottom: '0.5rem',
          fontSize:     '1.05rem',
        }}>
          Are you sure?
        </h3>

        {/* Message */}
        <p style={{
          textAlign:    'center',
          color:        'var(--text-secondary)',
          fontSize:     '0.875rem',
          marginBottom: '1.5rem',
          lineHeight:   1.5,
        }}>
          {message}
        </p>

        {/* Actions */}
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
          <button
            className="btn btn-ghost"
            onClick={onCancel}
            disabled={isLoading}
            style={{ minWidth: 100 }}
          >
            Cancel
          </button>
          <button
            className="btn btn-danger"
            onClick={onConfirm}
            disabled={isLoading}
            style={{ minWidth: 100 }}
          >
            {isLoading ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
