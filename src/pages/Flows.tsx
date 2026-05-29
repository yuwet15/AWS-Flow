import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Plus,
  Trash2,
  ExternalLink,
  Pencil,
  Check,
  X,
  GitBranch,
} from 'lucide-react';
import { getFlows, createFlow, deleteFlow, updateFlow, getFlow } from '../api';
import type { FlowSummary } from '../types';

export default function Flows() {
  const [flows, setFlows] = useState<FlowSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<FlowSummary | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    void loadFlows();
  }, []);

  async function loadFlows() {
    try {
      const data = await getFlows();
      setFlows(data);
    } catch {
      toast.error('Failed to load flows');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate() {
    setCreating(true);
    try {
      const newFlow = await createFlow({
        name: 'New Flow',
        description: '',
        nodes: [],
        edges: [],
      });
      toast.success('Flow created');
      navigate(`/flows/${newFlow.id}`);
    } catch {
      toast.error('Failed to create flow');
      setCreating(false);
    }
  }

  function startRename(flow: FlowSummary) {
    setRenamingId(flow.id);
    setRenameValue(flow.name);
  }

  async function confirmRename(flow: FlowSummary) {
    if (!renameValue.trim()) return;
    try {
      const full = await getFlow(flow.id);
      const updated = await updateFlow(flow.id, {
        ...full,
        name: renameValue.trim(),
      });
      setFlows((prev) =>
        prev.map((f) =>
          f.id === flow.id
            ? { ...f, name: updated.name, updatedAt: updated.updatedAt }
            : f
        )
      );
      toast.success('Flow renamed');
    } catch {
      toast.error('Failed to rename flow');
    } finally {
      setRenamingId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteFlow(deleteTarget.id);
      setFlows((prev) => prev.filter((f) => f.id !== deleteTarget.id));
      toast.success('Flow deleted');
    } catch {
      toast.error('Failed to delete flow');
    } finally {
      setDeleteTarget(null);
    }
  }

  if (loading) {
    return <div className="p-8 text-gray-400 dark:text-gray-500">Loading...</div>;
  }

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
          Architecture Flows
        </h1>
        <button
          onClick={() => { void handleCreate(); }}
          disabled={creating}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <Plus size={16} />
          {creating ? 'Creating...' : 'New Flow'}
        </button>
      </div>

      {flows.length === 0 && (
        <div className="text-center py-16 text-gray-400 dark:text-gray-600">
          <GitBranch size={40} className="mx-auto mb-3 opacity-40" />
          <p className="text-sm">No flows yet. Create your first flow.</p>
        </div>
      )}

      <div className="space-y-2">
        {flows.map((flow) => (
          <FlowRow
            key={flow.id}
            flow={flow}
            isRenaming={renamingId === flow.id}
            renameValue={renameValue}
            onRenameChange={setRenameValue}
            onStartRename={() => startRename(flow)}
            onConfirmRename={() => { void confirmRename(flow); }}
            onCancelRename={() => setRenamingId(null)}
            onDelete={() => setDeleteTarget(flow)}
            onOpen={() => navigate(`/flows/${flow.id}`)}
          />
        ))}
      </div>

      {deleteTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 max-w-sm w-full mx-4 shadow-xl">
            <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-2">
              Delete Flow
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
              Are you sure you want to delete{' '}
              <span className="font-medium text-gray-900 dark:text-gray-100">
                {deleteTarget.name}
              </span>
              ? This action cannot be undone.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => { void confirmDelete(); }}
                className="px-4 py-2 text-sm bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface FlowRowProps {
  flow: FlowSummary;
  isRenaming: boolean;
  renameValue: string;
  onRenameChange: (v: string) => void;
  onStartRename: () => void;
  onConfirmRename: () => void;
  onCancelRename: () => void;
  onDelete: () => void;
  onOpen: () => void;
}

function FlowRow({
  flow,
  isRenaming,
  renameValue,
  onRenameChange,
  onStartRename,
  onConfirmRename,
  onCancelRename,
  onDelete,
  onOpen,
}: FlowRowProps) {
  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') onConfirmRename();
    if (e.key === 'Escape') onCancelRename();
  }

  return (
    <div className="flex items-center gap-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-4 py-3">
      <GitBranch size={16} className="text-blue-500 flex-shrink-0" />

      <div className="flex-1 min-w-0">
        {isRenaming ? (
          <div className="flex items-center gap-2">
            <input
              autoFocus
              value={renameValue}
              onChange={(e) => onRenameChange(e.target.value)}
              onKeyDown={handleKeyDown}
              className="border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 rounded px-2 py-0.5 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button onClick={onConfirmRename} className="text-green-500 hover:text-green-700">
              <Check size={15} />
            </button>
            <button onClick={onCancelRename} className="text-gray-400 hover:text-gray-600">
              <X size={15} />
            </button>
          </div>
        ) : (
          <div className="font-medium text-gray-900 dark:text-gray-100 truncate">
            {flow.name}
          </div>
        )}
        {!isRenaming && flow.description && (
          <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
            {flow.description}
          </div>
        )}
      </div>

      <div className="flex items-center gap-4 text-xs text-gray-400 dark:text-gray-500 flex-shrink-0">
        <span>{flow.nodeCount} nodes</span>
        <span>{formatDate(flow.updatedAt)}</span>
      </div>

      <div className="flex items-center gap-1 flex-shrink-0">
        <button
          onClick={onStartRename}
          className="p-1.5 text-gray-400 hover:text-blue-500 transition-colors"
          title="Rename"
        >
          <Pencil size={14} />
        </button>
        <button
          onClick={onDelete}
          className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
          title="Delete"
        >
          <Trash2 size={14} />
        </button>
        <button
          onClick={onOpen}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-md transition-colors"
        >
          <ExternalLink size={12} />
          Open
        </button>
      </div>
    </div>
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
