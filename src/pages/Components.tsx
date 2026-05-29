import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Plus,
  Pencil,
  Trash2,
  Zap,
  Settings,
  Layers,
  ChevronDown,
  ChevronRight,
  X,
  Check,
} from 'lucide-react';
import {
  getComponents,
  createComponent,
  updateComponent,
  deleteComponent,
  getFlows,
  getServices,
  createService,
  getEnvNames,
  setEnvName,
  deleteEnvName,
  getEnvironments,
} from '../api';
import type { AWSComponent, ComponentKind, FlowSummary, Environment } from '../types';

type FormData = {
  kind: ComponentKind;
  name: string;
  service: string;
  awsFunctionName: string;
  description: string;
};

const emptyForm: FormData = {
  kind: 'lambda',
  name: '',
  service: '',
  awsFunctionName: '',
  description: '',
};

export default function Components() {
  const [components, setComponents] = useState<AWSComponent[]>([]);
  const [flows, setFlows] = useState<FlowSummary[]>([]);
  const [services, setServices] = useState<string[]>([]);
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormData>(emptyForm);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [deleteTarget, setDeleteTarget] = useState<AWSComponent | null>(null);
  // envOverrides[envId][compId] = name
  const [envOverrides, setEnvOverrides] = useState<Record<string, Record<string, string>>>({});

  useEffect(() => {
    void loadAll();
  }, []);

  async function loadAll() {
    try {
      const [c, f, svcs, envs] = await Promise.all([
        getComponents(),
        getFlows(),
        getServices(),
        getEnvironments(),
      ]);
      setComponents(c);
      setFlows(f);
      setServices(svcs);
      setEnvironments(envs);
    } catch {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  }

  async function loadEnvOverridesForComponent(compId: string) {
    const entries = await Promise.all(
      environments.map(async (env) => {
        try {
          const names = await getEnvNames(env.id);
          return [env.id, names] as const;
        } catch {
          return [env.id, {}] as const;
        }
      })
    );
    const merged: Record<string, Record<string, string>> = {};
    for (const [envId, names] of entries) {
      merged[envId] = names;
    }
    setEnvOverrides(merged);
    return merged;
  }

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setEnvOverrides({});
    setShowForm(true);
  }

  function openEdit(comp: AWSComponent) {
    setEditingId(comp.id);
    setForm({
      kind: comp.kind,
      name: comp.name,
      service: comp.service,
      awsFunctionName: comp.awsFunctionName ?? '',
      description: comp.description ?? '',
    });
    setEnvOverrides({});
    setShowForm(true);
    void loadEnvOverridesForComponent(comp.id);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      let savedId: string;
      if (editingId) {
        const updated = await updateComponent(editingId, form);
        setComponents((prev) => prev.map((c) => (c.id === editingId ? updated : c)));
        savedId = editingId;
        toast.success('Component updated');
      } else {
        const created = await createComponent(form);
        setComponents((prev) => [...prev, created]);
        savedId = created.id;
        toast.success('Component created');
      }

      // Save per-env name overrides (always, regardless of awsFunctionName template)
      await Promise.all(
        environments.map(async (env) => {
          const envMap = envOverrides[env.id] ?? {};
          // __pending__ = user-typed value (takes priority over server-loaded value)
          const overrideName = envMap['__pending__'] ?? envMap[savedId] ?? '';
          if (overrideName.trim()) {
            await setEnvName(env.id, savedId, overrideName.trim());
          } else {
            await deleteEnvName(env.id, savedId);
          }
        })
      );

      setShowForm(false);
    } catch {
      toast.error('Failed to save component');
    }
  }

  function requestDelete(comp: AWSComponent) {
    setDeleteTarget(comp);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteComponent(deleteTarget.id);
      setComponents((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      toast.success('Component deleted');
    } catch {
      toast.error('Failed to delete component');
    } finally {
      setDeleteTarget(null);
    }
  }

  function toggleSection(kind: string) {
    setCollapsed((prev) => ({ ...prev, [kind]: !prev[kind] }));
  }

  const lambdas = components.filter((c) => c.kind === 'lambda');
  const workers = components.filter((c) => c.kind === 'worker');
  const sqsQueues = components.filter((c) => c.kind === 'sqs');

  const usedInFlows = (comp: AWSComponent): string[] => {
    return flows
      .filter((f) => (f.componentIds ?? []).includes(comp.id))
      .map((f) => f.name);
  };

  if (loading) {
    return <div className="p-8 text-gray-400 dark:text-gray-500">Loading...</div>;
  }

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
          AWS Components
        </h1>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <Plus size={16} />
          New Component
        </button>
      </div>

      {showForm && (
        <ComponentForm
          form={form}
          setForm={setForm}
          editingId={editingId}
          services={services}
          setServices={setServices}
          environments={environments}
          envOverrides={envOverrides}
          setEnvOverrides={setEnvOverrides}
          onSubmit={(e) => { void handleSubmit(e); }}
          onCancel={() => setShowForm(false)}
        />
      )}

      <ComponentSection
        title="Lambdas"
        kind="lambda"
        items={lambdas}
        collapsed={!!collapsed['lambda']}
        onToggle={() => toggleSection('lambda')}
        onEdit={openEdit}
        onDelete={requestDelete}
        badgeClass="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
        icon={<Zap size={14} />}
      />

      <ComponentSection
        title="Workers"
        kind="worker"
        items={workers}
        collapsed={!!collapsed['worker']}
        onToggle={() => toggleSection('worker')}
        onEdit={openEdit}
        onDelete={requestDelete}
        badgeClass="bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200"
        icon={<Settings size={14} />}
      />

      <ComponentSection
        title="SQS Queues"
        kind="sqs"
        items={sqsQueues}
        collapsed={!!collapsed['sqs']}
        onToggle={() => toggleSection('sqs')}
        onEdit={openEdit}
        onDelete={requestDelete}
        badgeClass="bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
        icon={<Layers size={14} />}
      />

      {deleteTarget && (
        <DeleteModal
          component={deleteTarget}
          flowsUsing={usedInFlows(deleteTarget)}
          onConfirm={() => { void confirmDelete(); }}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}

interface ComponentFormProps {
  form: FormData;
  setForm: (f: FormData) => void;
  editingId: string | null;
  services: string[];
  setServices: (s: string[]) => void;
  environments: Environment[];
  envOverrides: Record<string, Record<string, string>>;
  setEnvOverrides: (v: Record<string, Record<string, string>>) => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}

function ComponentForm({
  form,
  setForm,
  editingId,
  services,
  setServices,
  environments,
  envOverrides,
  setEnvOverrides,
  onSubmit,
  onCancel,
}: ComponentFormProps) {
  const [addingService, setAddingService] = useState(false);
  const [newServiceName, setNewServiceName] = useState('');

  async function handleAddService() {
    if (!newServiceName.trim()) return;
    try {
      const updated = await createService(newServiceName.trim());
      setServices(updated);
      setForm({ ...form, service: newServiceName.trim() });
      setAddingService(false);
      setNewServiceName('');
    } catch {
      toast.error('Servicio ya existe o error al crear');
    }
  }

  // If editing a component whose service isn't in the list, include it temporarily
  const serviceOptions = services.includes(form.service) || !form.service
    ? services
    : [form.service, ...services].sort();

  function handleSelectChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const val = e.target.value;
    if (val === '__new__') {
      setAddingService(true);
      setForm({ ...form, service: '' });
    } else {
      setForm({ ...form, service: val });
      setAddingService(false);
    }
  }

  // The form always stores user input under '__pending__' so it is consistent
  // across both create and edit flows. The parent handleSubmit reads '__pending__'
  // as a fallback when the real compId key is absent.
  function setEnvOverrideName(envId: string, name: string) {
    setEnvOverrides({
      ...envOverrides,
      [envId]: {
        ...(envOverrides[envId] ?? {}),
        __pending__: name,
      },
    });
  }

  function getEnvOverrideName(envId: string): string {
    const envMap = envOverrides[envId] ?? {};
    // Prefer user input (__pending__); fall back to server-loaded value keyed by compId
    if (envMap['__pending__'] !== undefined) return envMap['__pending__'];
    if (editingId && envMap[editingId] !== undefined) return envMap[editingId];
    return '';
  }

  const selectValue = addingService ? '__new__' : form.service;

  return (
    <form
      onSubmit={onSubmit}
      className="mb-6 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-5 space-y-4"
    >
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">
          {editingId ? 'Edit Component' : 'New Component'}
        </h2>
        <button type="button" onClick={onCancel}>
          <X size={18} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
            Kind *
          </label>
          <select
            required
            value={form.kind}
            onChange={(e) => setForm({ ...form, kind: e.target.value as ComponentKind })}
            className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="lambda">Lambda</option>
            <option value="worker">Worker</option>
            <option value="sqs">SQS Queue</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
            Name *
          </label>
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. process-payment"
            className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
            Service *
          </label>
          {addingService ? (
            <div className="flex items-center gap-2">
              <input
                autoFocus
                value={newServiceName}
                onChange={(e) => setNewServiceName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void handleAddService(); } }}
                placeholder="e.g. payments"
                className="flex-1 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => { void handleAddService(); }}
                className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg transition-colors"
              >
                <Check size={14} />
              </button>
              <button
                type="button"
                onClick={() => { setAddingService(false); setNewServiceName(''); }}
                className="px-3 py-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-lg transition-colors"
              >
                <X size={14} />
              </button>
            </div>
          ) : (
            <select
              required
              value={selectValue}
              onChange={handleSelectChange}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- Seleccionar servicio --</option>
              {serviceOptions.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
              <option value="__new__">+ Agregar nuevo...</option>
            </select>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
            Nombre de funcion AWS
          </label>
          <input
            type="text"
            value={form.awsFunctionName}
            onChange={(e) => setForm({ ...form, awsFunctionName: e.target.value })}
            placeholder="purchase-order-v2-{env} o nombre-especifico"
            className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
          />
          <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
            Opcional. Usa <code className="font-mono bg-gray-100 dark:bg-gray-700 px-1 rounded">{'{env}'}</code> para reemplazar con el envKey del entorno. Los nombres por entorno tienen prioridad.
          </p>
        </div>
      </div>

      {/* Per-environment name overrides (priority over awsFunctionName template) */}
      {environments.length > 0 && (
        <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-3 space-y-2 bg-gray-50 dark:bg-gray-800">
          <p className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-2">
            Nombres por entorno
          </p>
          {environments.map((env) => (
            <div key={env.id} className="flex items-center gap-3">
              <span className="text-xs font-mono text-gray-500 dark:text-gray-400 w-20 shrink-0">
                {env.envKey}
              </span>
              <input
                type="text"
                value={getEnvOverrideName(env.id)}
                onChange={(e) => setEnvOverrideName(env.id, e.target.value)}
                placeholder={`Nombre en ${env.name}`}
                className="flex-1 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-2 py-1.5 text-xs text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
            </div>
          ))}
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
          Description
        </label>
        <textarea
          rows={2}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="What does this component do?"
          className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />
      </div>

      <div className="flex items-center gap-2 pt-1">
        <button
          type="submit"
          className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <Check size={15} />
          {editingId ? 'Update' : 'Create'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

interface ComponentSectionProps {
  title: string;
  kind: ComponentKind;
  items: AWSComponent[];
  collapsed: boolean;
  onToggle: () => void;
  onEdit: (c: AWSComponent) => void;
  onDelete: (c: AWSComponent) => void;
  badgeClass: string;
  icon: React.ReactNode;
}

function ComponentSection({
  title,
  items,
  collapsed,
  onToggle,
  onEdit,
  onDelete,
  badgeClass,
  icon,
}: ComponentSectionProps) {
  return (
    <div className="mb-6">
      <button
        onClick={onToggle}
        className="flex items-center gap-2 w-full text-left mb-3 group"
      >
        {collapsed ? (
          <ChevronRight size={16} className="text-gray-400" />
        ) : (
          <ChevronDown size={16} className="text-gray-400" />
        )}
        <h2 className="text-base font-semibold text-gray-800 dark:text-gray-200">
          {title}
        </h2>
        <span className="ml-1 text-xs text-gray-500 dark:text-gray-400 font-normal">
          ({items.length})
        </span>
      </button>

      {!collapsed && (
        <div className="space-y-2">
          {items.length === 0 && (
            <p className="text-sm text-gray-400 dark:text-gray-600 pl-6">
              No {title.toLowerCase()} yet.
            </p>
          )}
          {items.map((comp) => (
            <ComponentCard
              key={comp.id}
              component={comp}
              badgeClass={badgeClass}
              icon={icon}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface ComponentCardProps {
  component: AWSComponent;
  badgeClass: string;
  icon: React.ReactNode;
  onEdit: (c: AWSComponent) => void;
  onDelete: (c: AWSComponent) => void;
}

function ComponentCard({ component, badgeClass, icon, onEdit, onDelete }: ComponentCardProps) {
  return (
    <div className="flex items-start justify-between bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-4 py-3">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${badgeClass}`}>
            {icon}
            {component.kind}
          </span>
          <span className="font-medium text-gray-900 dark:text-gray-100 truncate">
            {component.name}
          </span>
        </div>
        <div className="text-xs text-gray-500 dark:text-gray-400">
          Service: <span className="font-medium">{component.service}</span>
        </div>
        {component.description && (
          <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate max-w-lg">
            {component.description}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 ml-4 flex-shrink-0">
        <button
          onClick={() => onEdit(component)}
          className="p-1.5 text-gray-400 hover:text-blue-500 transition-colors"
          title="Edit"
        >
          <Pencil size={15} />
        </button>
        <button
          onClick={() => onDelete(component)}
          className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
          title="Delete"
        >
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  );
}

interface DeleteModalProps {
  component: AWSComponent;
  flowsUsing: string[];
  onConfirm: () => void;
  onCancel: () => void;
}

function DeleteModal({ component, flowsUsing, onConfirm, onCancel }: DeleteModalProps) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 max-w-md w-full mx-4 shadow-xl">
        <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-2">
          Delete Component
        </h3>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
          Are you sure you want to delete{' '}
          <span className="font-medium text-gray-900 dark:text-gray-100">
            {component.name}
          </span>
          ?
        </p>
        {flowsUsing.length > 0 && (
          <div className="bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3 mb-4 text-sm">
            <p className="font-medium text-yellow-800 dark:text-yellow-200 mb-1">
              Warning: Used in flows
            </p>
            <ul className="list-disc list-inside text-yellow-700 dark:text-yellow-300">
              {flowsUsing.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex gap-2 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 text-sm bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg transition-colors"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
