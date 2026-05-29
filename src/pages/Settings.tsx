import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Save, Plus, Pencil, Trash2, X, Check } from 'lucide-react';
import { getConfig, updateConfig, getEnvironments, createEnvironment, updateEnvironment, deleteEnvironment } from '../api';
import type { GlobalConfig, Environment } from '../types';
import { useEnv } from '../App';

type EnvFormData = {
  name: string;
  envKey: string;
  awsRegion: string;
  awsAccountId: string;
};

const emptyEnvForm: EnvFormData = {
  name: '',
  envKey: '',
  awsRegion: 'sa-east-1',
  awsAccountId: '',
};

export default function Settings() {
  const { reloadEnvironments } = useEnv();

  const [config, setConfig] = useState<GlobalConfig>({
    proxyBaseUrl: '',
    apiGatewayBaseUrl: '',
    activeEnvironmentId: null,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [showEnvForm, setShowEnvForm] = useState(false);
  const [editingEnvId, setEditingEnvId] = useState<string | null>(null);
  const [envForm, setEnvForm] = useState<EnvFormData>(emptyEnvForm);
  const [envSaving, setEnvSaving] = useState(false);
  const [deleteEnvTarget, setDeleteEnvTarget] = useState<Environment | null>(null);

  useEffect(() => {
    async function loadAll() {
      try {
        const [cfg, envs] = await Promise.all([getConfig(), getEnvironments()]);
        setConfig(cfg);
        setEnvironments(envs);
      } catch {
        toast.error('Failed to load config');
      } finally {
        setLoading(false);
      }
    }
    void loadAll();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateConfig(config);
      toast.success('Settings saved');
    } catch {
      toast.error('Failed to save settings');
    } finally {
      setSaving(false);
    }
  }

  function openCreateEnv() {
    setEditingEnvId(null);
    setEnvForm(emptyEnvForm);
    setShowEnvForm(true);
  }

  function openEditEnv(env: Environment) {
    setEditingEnvId(env.id);
    setEnvForm({
      name: env.name,
      envKey: env.envKey,
      awsRegion: env.awsRegion,
      awsAccountId: env.awsAccountId,
    });
    setShowEnvForm(true);
  }

  async function handleEnvSubmit(e: React.FormEvent) {
    e.preventDefault();
    setEnvSaving(true);
    try {
      if (editingEnvId) {
        const updated = await updateEnvironment(editingEnvId, envForm);
        setEnvironments((prev) => prev.map((en) => (en.id === editingEnvId ? updated : en)));
        toast.success('Environment updated');
      } else {
        const created = await createEnvironment(envForm);
        setEnvironments((prev) => [...prev, created]);
        toast.success('Environment created');
      }
      reloadEnvironments();
      setShowEnvForm(false);
    } catch {
      toast.error('Failed to save environment');
    } finally {
      setEnvSaving(false);
    }
  }

  async function confirmDeleteEnv() {
    if (!deleteEnvTarget) return;
    try {
      await deleteEnvironment(deleteEnvTarget.id);
      setEnvironments((prev) => prev.filter((en) => en.id !== deleteEnvTarget.id));
      reloadEnvironments();
      toast.success('Environment deleted');
    } catch {
      toast.error('Failed to delete environment');
    } finally {
      setDeleteEnvTarget(null);
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-gray-400 dark:text-gray-500">Loading...</div>
    );
  }

  return (
    <div className="p-8 max-w-2xl mx-auto space-y-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
        Settings
      </h1>

      {/* General config */}
      <form
        onSubmit={(e) => { void handleSave(e); }}
        className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 space-y-5"
      >
        <h2 className="text-base font-semibold text-gray-800 dark:text-gray-200">General</h2>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Proxy Base URL
          </label>
          <input
            type="url"
            value={config.proxyBaseUrl}
            onChange={(e) => setConfig({ ...config, proxyBaseUrl: e.target.value })}
            placeholder="https://proxy.example.com"
            className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            Base URL used to build full proxy endpoint URLs in flow diagrams.
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            API Gateway Base URL
          </label>
          <input
            type="url"
            value={config.apiGatewayBaseUrl}
            onChange={(e) => setConfig({ ...config, apiGatewayBaseUrl: e.target.value })}
            placeholder="https://api.example.com"
            className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            Base URL used to build full API Gateway endpoint URLs in flow diagrams.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <Save size={16} />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>

      {/* Environments */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-gray-800 dark:text-gray-200">Entornos</h2>
          <button
            onClick={openCreateEnv}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg transition-colors"
          >
            <Plus size={14} />
            Nuevo entorno
          </button>
        </div>

        {showEnvForm && (
          <form
            onSubmit={(e) => { void handleEnvSubmit(e); }}
            className="mb-4 border border-gray-200 dark:border-gray-700 rounded-lg p-4 space-y-3 bg-gray-50 dark:bg-gray-800"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm font-medium text-gray-800 dark:text-gray-200">
                {editingEnvId ? 'Editar entorno' : 'Nuevo entorno'}
              </span>
              <button type="button" onClick={() => setShowEnvForm(false)}>
                <X size={16} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                  Nombre *
                </label>
                <input
                  required
                  value={envForm.name}
                  onChange={(e) => setEnvForm({ ...envForm, name: e.target.value })}
                  placeholder="Production"
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                  Env Key *
                </label>
                <input
                  required
                  value={envForm.envKey}
                  onChange={(e) => setEnvForm({ ...envForm, envKey: e.target.value })}
                  placeholder="prod"
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
                <p className="mt-0.5 text-xs text-gray-400">
                  Reemplaza {'{env}'} en nombres de funcion
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                  AWS Region *
                </label>
                <input
                  required
                  value={envForm.awsRegion}
                  onChange={(e) => setEnvForm({ ...envForm, awsRegion: e.target.value })}
                  placeholder="sa-east-1"
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                  AWS Account ID *
                </label>
                <input
                  required
                  value={envForm.awsAccountId}
                  onChange={(e) => setEnvForm({ ...envForm, awsAccountId: e.target.value })}
                  placeholder="123456789012"
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={envSaving}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-medium rounded-lg transition-colors"
              >
                <Check size={14} />
                {editingEnvId ? 'Actualizar' : 'Crear'}
              </button>
              <button
                type="button"
                onClick={() => setShowEnvForm(false)}
                className="px-3 py-1.5 text-xs text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        {environments.length === 0 ? (
          <p className="text-sm text-gray-400 dark:text-gray-600">
            No hay entornos. Crea uno para empezar.
          </p>
        ) : (
          <div className="space-y-2">
            {environments.map((env) => (
              <div
                key={env.id}
                className="flex items-center justify-between bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-3"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="font-medium text-gray-900 dark:text-gray-100 text-sm">
                      {env.name}
                    </span>
                    <span className="text-xs font-mono bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 rounded">
                      {env.envKey}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 font-mono">
                    {env.awsRegion} &middot; {env.awsAccountId}
                  </div>
                </div>
                <div className="flex items-center gap-1 ml-3">
                  <button
                    onClick={() => openEditEnv(env)}
                    className="p-1.5 text-gray-400 hover:text-blue-500 transition-colors"
                    title="Editar"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    onClick={() => setDeleteEnvTarget(env)}
                    className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
                    title="Eliminar"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Delete environment confirm modal */}
      {deleteEnvTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 max-w-sm w-full mx-4 shadow-xl">
            <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-2">
              Eliminar entorno
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
              ¿Eliminar{' '}
              <span className="font-medium text-gray-900 dark:text-gray-100">
                {deleteEnvTarget.name}
              </span>
              ? Esta accion eliminara tambien los nombres de componentes para este entorno.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setDeleteEnvTarget(null)}
                className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={() => { void confirmDeleteEnv(); }}
                className="px-4 py-2 text-sm bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg transition-colors"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
