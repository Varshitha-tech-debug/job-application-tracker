/**
 * src/pages/Board.jsx
 * Kanban board — drag-and-drop status columns using @hello-pangea/dnd
 */
import { useState, useEffect, useCallback } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { Plus, ExternalLink, Pencil, Trash2, RefreshCw } from 'lucide-react';
import { getApplications, updateApplication, deleteApplication } from '../api';
import ApplicationModal from '../components/ApplicationModal';
import ConfirmModal from '../components/ConfirmModal';
import { useToast } from '../context/ToastContext';

const COLUMNS = [
  { id: 'applied',   label: 'Applied',    color: 'var(--info)'    },
  { id: 'oa_test',   label: 'OA / Test',  color: 'var(--warning)' },
  { id: 'interview', label: 'Interview',  color: 'var(--accent)'  },
  { id: 'offer',     label: 'Offer',      color: 'var(--success)' },
  { id: 'rejected',  label: 'Rejected',   color: 'var(--danger)'  },
];

function formatDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-IN', { day:'numeric', month:'short' });
}

export default function Board() {
  const [apps,      setApps]      = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [modal,     setModal]     = useState(null); // null | 'add' | app object (edit)
  const [confirmId, setConfirmId] = useState(null); // id of app pending deletion
  const [deleting,  setDeleting]  = useState(false);
  const [error,     setError]     = useState('');
  const { toast } = useToast();

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getApplications();
      setApps(res.data.applications);
    } catch { setError('Failed to load applications'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Group apps by status for column rendering
  const byStatus = COLUMNS.reduce((acc, col) => {
    acc[col.id] = apps.filter(a => a.status === col.id);
    return acc;
  }, {});

  const handleDragEnd = async (result) => {
    const { source, destination, draggableId } = result;
    if (!destination) return;
    if (source.droppableId === destination.droppableId && source.index === destination.index) return;

    const newStatus = destination.droppableId;
    const appId     = Number(draggableId);
    const oldStatus = source.droppableId;

    // Optimistic update
    setApps(prev => prev.map(a => a.id === appId ? { ...a, status: newStatus } : a));

    try {
      await updateApplication(appId, { status: newStatus });
      toast.success(`Moved to ${COLUMNS.find(c => c.id === newStatus)?.label}`);
    } catch {
      // Rollback on failure
      setApps(prev => prev.map(a => a.id === appId ? { ...a, status: oldStatus } : a));
      toast.error('Failed to update status — changes reverted');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!confirmId) return;
    setDeleting(true);
    const prevApps = apps;
    setApps(prev => prev.filter(a => a.id !== confirmId));
    try {
      await deleteApplication(confirmId);
      toast.success('Application deleted');
    } catch {
      setApps(prevApps);
      toast.error('Delete failed — please try again');
    } finally {
      setDeleting(false);
      setConfirmId(null);
    }
  };

  if (loading) return (
    <div>
      <div className="page-header">
        <div className="page-title-group"><h1>Applications</h1></div>
      </div>
      <div className="kanban-board">
        {COLUMNS.map(col => (
          <div key={col.id} className="kanban-col">
            <div className="kanban-col-header"><span className="kanban-col-title" style={{color:col.color}}>{col.label}</span></div>
            {[1,2].map(i => <div key={i} className="skeleton" style={{height:80,marginBottom:12}}/>)}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h1>Applications</h1>
          <p className="page-subtitle">{apps.length} application{apps.length !== 1 ? 's' : ''} tracked · drag cards to update status</p>
        </div>
        <div style={{display:'flex',gap:'0.75rem'}}>
          <button className="btn btn-ghost" onClick={load}><RefreshCw size={15}/> Refresh</button>
          <button className="btn btn-primary" onClick={() => setModal('add')}><Plus size={16}/> Add Application</button>
        </div>
      </div>

      {error && <div className="banner banner-error">{error}</div>}

      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="kanban-board">
          {COLUMNS.map(col => (
            <Droppable key={col.id} droppableId={col.id}>
              {(provided, snapshot) => (
                <div
                  className="kanban-col"
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  style={{
                    ...snapshot.isDraggingOver
                      ? { borderColor: col.color, background: `color-mix(in srgb, ${col.color} 6%, var(--bg-surface))` }
                      : {},
                    transition: 'border-color 0.2s, background 0.2s',
                  }}
                >
                  <div className="kanban-col-header">
                    <span className="kanban-col-title" style={{color: col.color}}>{col.label}</span>
                    <span className="kanban-count">{byStatus[col.id].length}</span>
                  </div>

                  {byStatus[col.id].length === 0 && (
                    <div className="empty-state" style={{padding:'2rem 0.5rem'}}>
                      <p>Drop here</p>
                    </div>
                  )}

                  {byStatus[col.id].map((app, index) => (
                    <Draggable key={app.id} draggableId={String(app.id)} index={index}>
                      {(prov, snap) => (
                        <div
                          className="kanban-card"
                          ref={prov.innerRef}
                          {...prov.draggableProps}
                          {...prov.dragHandleProps}
                          style={{
                            ...prov.draggableProps.style,
                            ...(snap.isDragging ? { boxShadow: '0 8px 32px rgba(0,0,0,0.5)', opacity: 0.95 } : {}),
                          }}
                        >
                          <div className="kanban-card-company">{app.company}</div>
                          <div className="kanban-card-role">{app.role}</div>
                          <div className="kanban-card-date">Applied {formatDate(app.applied_date)}</div>
                          {app.notes && (
                            <div style={{fontSize:'0.75rem',color:'var(--text-muted)',marginTop:'0.4rem',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                              📝 {app.notes}
                            </div>
                          )}
                          <div className="kanban-card-actions">
                            {app.job_url && (
                              <a href={app.job_url} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm" title="Open job link">
                                <ExternalLink size={12}/>
                              </a>
                            )}
                            <button className="btn btn-ghost btn-sm" onClick={() => setModal(app)} title="Edit">
                              <Pencil size={12}/>
                            </button>
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => setConfirmId(app.id)}
                              title="Delete"
                            >
                              <Trash2 size={12}/>
                            </button>
                          </div>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          ))}
        </div>
      </DragDropContext>

      {modal && (
        <ApplicationModal
          app={modal === 'add' ? null : modal}
          onClose={() => setModal(null)}
          onSaved={() => { load(); toast.success(modal === 'add' ? 'Application added!' : 'Application updated!'); }}
        />
      )}

      {confirmId && (
        <ConfirmModal
          message="This will permanently delete the application and its entire status history."
          onConfirm={handleDeleteConfirm}
          onCancel={() => setConfirmId(null)}
          isLoading={deleting}
        />
      )}
    </div>
  );
}
