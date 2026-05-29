import {
  useEffect,
  useState,
  useCallback,
  useRef,
  useMemo,
} from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type Connection,
  type NodeTypes,
  BackgroundVariant,
  MarkerType,
  PanOnScrollMode,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useDebouncedCallback } from 'use-debounce';
import {
  Save,
  Monitor,
  Shield,
  Globe,
  Search,
  X,
  ChevronDown,
  ChevronRight,
  ArrowLeft,
  ExternalLink,
} from 'lucide-react';

import { getFlow, getComponents, getConfig, updateFlow } from '../api';
import type { Flow, FlowNode, FlowEdge, AWSComponent, GlobalConfig, InfraKind } from '../types';
import { useEnv } from '../App';
import { resolveAwsFunctionName, buildAwsUrl } from '../utils/buildAwsUrl';
import { ClientNode } from '../components/nodes/ClientNode';
import { ProxyNode } from '../components/nodes/ProxyNode';
import { ApiGatewayNode } from '../components/nodes/ApiGatewayNode';
import { LambdaNode } from '../components/nodes/LambdaNode';
import { WorkerNode } from '../components/nodes/WorkerNode';
import { SqsNode } from '../components/nodes/SqsNode';

// nodeTypes must be defined outside the component to avoid React Flow warnings
const nodeTypes: NodeTypes = {
  client: ClientNode,
  proxy: ProxyNode,
  apigateway: ApiGatewayNode,
  lambda: LambdaNode,
  worker: WorkerNode,
  sqs: SqsNode,
};

// Drag transfer types
const DRAG_INFRA = 'application/x-aws-infra';
const DRAG_COMPONENT = 'application/x-aws-component';

interface InfraModalState {
  kind: InfraKind;
  position: { x: number; y: number };
}

interface EdgeModalState {
  edge: Edge;
}

interface InfraLabelModalState {
  nodeId: string;
  currentLabel: string;
  kind: InfraKind;
}

// Convert our FlowNode format to React Flow node format
function toRFNode(
  fn: FlowNode,
  components: AWSComponent[],
  config: GlobalConfig,
  onLabelChange: (id: string, label: string) => void
): Node {
  if (fn.kind === 'infra') {
    const kind = fn.infraKind ?? 'client';
    return {
      id: fn.id,
      type: kind,
      position: fn.position,
      data: {
        infraKind: kind,
        infraLabel: fn.infraLabel ?? '',
        config,
        onLabelChange: (label: string) => onLabelChange(fn.id, label),
      },
    };
  }

  const component = components.find((c) => c.id === fn.componentId);
  const type = component?.kind ?? 'lambda';
  return {
    id: fn.id,
    type,
    position: fn.position,
    data: { component },
  };
}

// Convert our FlowEdge to React Flow edge format
function toRFEdge(fe: FlowEdge): Edge {
  return {
    id: fe.id,
    source: fe.source,
    target: fe.target,
    label: fe.condition ? `${fe.label ?? ''} [${fe.condition}]` : (fe.label ?? ''),
    markerEnd: { type: MarkerType.ArrowClosed },
    data: { condition: fe.condition, label: fe.label },
    style: { stroke: '#64748b', strokeWidth: 2 },
  };
}

// Convert React Flow node back to our FlowNode format
function fromRFNode(node: Node): FlowNode {
  const data = node.data as Record<string, unknown>;
  if (data.infraKind !== undefined) {
    return {
      id: node.id,
      kind: 'infra',
      infraKind: data.infraKind as InfraKind,
      infraLabel: (data.infraLabel as string) ?? '',
      position: node.position,
    };
  }
  const component = data.component as AWSComponent | undefined;
  return {
    id: node.id,
    kind: 'component',
    componentId: component?.id,
    position: node.position,
  };
}

// Convert React Flow edge back to our FlowEdge format
function fromRFEdge(edge: Edge): FlowEdge {
  const d = edge.data as { condition?: string; label?: string } | undefined;
  return {
    id: edge.id,
    source: edge.source,
    target: edge.target,
    condition: d?.condition,
    label: d?.label,
  };
}

let nodeIdCounter = 0;
function generateNodeId(): string {
  return `node-${Date.now()}-${++nodeIdCounter}`;
}

function generateEdgeId(): string {
  return `edge-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function FlowEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { activeEnv, envOverrides } = useEnv();

  const [flow, setFlow] = useState<Flow | null>(null);
  const [components, setComponents] = useState<AWSComponent[]>([]);
  const [config, setConfig] = useState<GlobalConfig>({ proxyBaseUrl: '', apiGatewayBaseUrl: '', activeEnvironmentId: null });
  const [loading, setLoading] = useState(true);

  const [rfNodes, setRfNodes, onNodesChange] = useNodesState<Node>([]);
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const [infraModal, setInfraModal] = useState<InfraModalState | null>(null);
  const [infraForm, setInfraForm] = useState({ method: 'GET', path: '/', label: '' });

  const [edgeModal, setEdgeModal] = useState<EdgeModalState | null>(null);
  const [edgeForm, setEdgeForm] = useState({ condition: '', label: '' });

  const [infraLabelModal, setInfraLabelModal] = useState<InfraLabelModalState | null>(null);
  const [infraLabelValue, setInfraLabelValue] = useState('');

  const [componentSearch, setComponentSearch] = useState('');
  const [collapsedServices, setCollapsedServices] = useState<Record<string, boolean>>({});

  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const reactFlowInstance = useRef<{ screenToFlowPosition: (pos: { x: number; y: number }) => { x: number; y: number } } | null>(null);

  const [saving, setSaving] = useState(false);
  const [flowName, setFlowName] = useState('');
  const [editingName, setEditingName] = useState(false);

  const handleLabelChange = useCallback((nodeId: string, label: string) => {
    setRfNodes((nds) =>
      nds.map((n) => {
        if (n.id !== nodeId) return n;
        return { ...n, data: { ...n.data, infraLabel: label } };
      })
    );
  }, [setRfNodes]);

  // Initial load
  useEffect(() => {
    if (!id) return;
    async function load() {
      try {
        const [flowData, comps, cfg] = await Promise.all([
          getFlow(id!),
          getComponents(),
          getConfig(),
        ]);
        setFlow(flowData);
        setFlowName(flowData.name);
        setComponents(comps);
        setConfig(cfg);

        const rfN = flowData.nodes.map((fn) =>
          toRFNode(fn, comps, cfg, (nodeId, label) => handleLabelChange(nodeId, label))
        );
        const rfE = flowData.edges.map(toRFEdge);
        setRfNodes(rfN);
        setRfEdges(rfE);
      } catch {
        toast.error('Failed to load flow');
        navigate('/flows');
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [id, navigate, setRfNodes, setRfEdges, handleLabelChange]);

  // Auto-save (debounced 1000ms)
  const autoSave = useDebouncedCallback(
    async (nodes: Node[], edges: Edge[], currentFlow: Flow, name: string) => {
      const flowNodes = nodes.map(fromRFNode);
      const flowEdges = edges.map(fromRFEdge);
      try {
        await updateFlow(currentFlow.id, {
          ...currentFlow,
          name,
          nodes: flowNodes,
          edges: flowEdges,
          createdAt: currentFlow.createdAt,
        });
      } catch {
        // Silent fail on auto-save; user can use manual save
      }
    },
    1000
  );

  useEffect(() => {
    if (!flow || loading) return;
    void autoSave(rfNodes, rfEdges, flow, flowName);
  }, [rfNodes, rfEdges, flow, flowName, loading, autoSave]);

  async function manualSave() {
    if (!flow) return;
    setSaving(true);
    try {
      const flowNodes = rfNodes.map(fromRFNode);
      const flowEdges = rfEdges.map(fromRFEdge);
      await updateFlow(flow.id, {
        ...flow,
        name: flowName,
        nodes: flowNodes,
        edges: flowEdges,
        createdAt: flow.createdAt,
      });
      toast.success('Flow saved');
    } catch {
      toast.error('Failed to save flow');
    } finally {
      setSaving(false);
    }
  }

  const onConnect = useCallback(
    (connection: Connection) => {
      const edge: Edge = {
        ...connection,
        id: generateEdgeId(),
        markerEnd: { type: MarkerType.ArrowClosed },
        style: { stroke: '#64748b', strokeWidth: 2 },
        data: { condition: '', label: '' },
      } as Edge;
      setRfEdges((eds) => addEdge(edge, eds));
    },
    [setRfEdges]
  );

  const onDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      if (!reactFlowWrapper.current || !reactFlowInstance.current) return;

      const position = reactFlowInstance.current.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const infraType = event.dataTransfer.getData(DRAG_INFRA) as InfraKind | '';
      const componentJson = event.dataTransfer.getData(DRAG_COMPONENT);

      if (infraType) {
        if (infraType === 'client') {
          const newNode: Node = {
            id: generateNodeId(),
            type: 'client',
            position,
            data: {
              infraKind: 'client',
              infraLabel: 'Client',
              config,
              onLabelChange: (label: string) => handleLabelChange(newNode.id, label),
            },
          };
          setRfNodes((nds) => [...nds, newNode]);
        } else {
          setInfraModal({ kind: infraType, position });
          setInfraForm({ method: 'GET', path: '/', label: '' });
        }
        return;
      }

      if (componentJson) {
        const component = JSON.parse(componentJson) as AWSComponent;
        const newNode: Node = {
          id: generateNodeId(),
          type: component.kind,
          position,
          data: { component },
        };
        setRfNodes((nds) => [...nds, newNode]);
      }
    },
    [config, setRfNodes, handleLabelChange]
  );

  function confirmInfraModal() {
    if (!infraModal) return;
    const label =
      infraModal.kind === 'client'
        ? infraForm.label || 'Client'
        : `${infraForm.method} ${infraForm.path}`;
    const newNode: Node = {
      id: generateNodeId(),
      type: infraModal.kind,
      position: infraModal.position,
      data: {
        infraKind: infraModal.kind,
        infraLabel: label,
        config,
        onLabelChange: (lbl: string) => handleLabelChange(newNode.id, lbl),
      },
    };
    setRfNodes((nds) => [...nds, newNode]);
    setInfraModal(null);
  }

  function onEdgeClick(_: React.MouseEvent, edge: Edge) {
    const d = edge.data as { condition?: string; label?: string } | undefined;
    setEdgeForm({ condition: d?.condition ?? '', label: d?.label ?? '' });
    setEdgeModal({ edge });
  }

  function confirmEdgeModal() {
    if (!edgeModal) return;
    setRfEdges((eds) =>
      eds.map((e) => {
        if (e.id !== edgeModal.edge.id) return e;
        const combinedLabel = edgeForm.condition
          ? `${edgeForm.label} [${edgeForm.condition}]`
          : edgeForm.label;
        return {
          ...e,
          label: combinedLabel,
          data: { condition: edgeForm.condition, label: edgeForm.label },
        };
      })
    );
    setEdgeModal(null);
  }

  function onNodeDoubleClick(_: React.MouseEvent, node: Node) {
    const data = node.data as Record<string, unknown>;
    if (data.infraKind && data.infraKind !== 'client') {
      setInfraLabelModal({
        nodeId: node.id,
        currentLabel: (data.infraLabel as string) ?? '',
        kind: data.infraKind as InfraKind,
      });
      setInfraLabelValue((data.infraLabel as string) ?? '');
    }
  }

  function confirmInfraLabelEdit() {
    if (!infraLabelModal) return;
    handleLabelChange(infraLabelModal.nodeId, infraLabelValue);
    setInfraLabelModal(null);
  }

  const onKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (
        document.activeElement &&
        ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)
      )
        return;
      setRfNodes((nds) => nds.filter((n) => !n.selected));
      setRfEdges((eds) => eds.filter((e) => !e.selected));
    }
  }, [setRfNodes, setRfEdges]);

  useEffect(() => {
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onKeyDown]);

  // Group components by service for the panel
  const filteredComponents = useMemo(() => {
    const q = componentSearch.toLowerCase();
    return components.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.service.toLowerCase().includes(q) ||
        c.kind.toLowerCase().includes(q)
    );
  }, [components, componentSearch]);

  const groupedByService = useMemo(() => {
    const map = new Map<string, AWSComponent[]>();
    for (const comp of filteredComponents) {
      if (!map.has(comp.service)) map.set(comp.service, []);
      map.get(comp.service)!.push(comp);
    }
    return map;
  }, [filteredComponents]);

  function toggleService(service: string) {
    setCollapsedServices((prev) => ({ ...prev, [service]: !prev[service] }));
  }

  const kindColor = (kind: string): string => {
    if (kind === 'lambda') return 'text-green-600 dark:text-green-400';
    if (kind === 'worker') return 'text-orange-600 dark:text-orange-400';
    return 'text-yellow-600 dark:text-yellow-400';
  };

  function kindBadgeColor(kind: string): string {
    if (kind === 'lambda') return 'bg-green-100 text-green-800 dark:bg-green-800 dark:text-green-100';
    if (kind === 'worker') return 'bg-orange-100 text-orange-800 dark:bg-orange-800 dark:text-orange-100';
    return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-800 dark:text-yellow-100';
  }

  const selectedComponentNode = useMemo(() => {
    const selected = rfNodes.filter((n) => n.selected);
    if (selected.length !== 1) return null;
    const node = selected[0];
    const comp = node.data?.component as AWSComponent | undefined;
    return comp ?? null;
  }, [rfNodes]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-56px)] text-gray-400">
        Loading flow...
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-56px)]">
      {/* Left Panel */}
      <div className="w-[280px] flex-shrink-0 border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex flex-col overflow-hidden">
        {/* Toolbar */}
        <div className="p-3 border-b border-gray-200 dark:border-gray-800 flex items-center gap-2">
          <button
            onClick={() => navigate('/flows')}
            className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
            title="Back to flows"
          >
            <ArrowLeft size={16} />
          </button>
          <div className="flex-1 text-xs text-gray-500 dark:text-gray-400 font-medium truncate">
            {flowName}
          </div>
        </div>

        {/* Infrastructure section */}
        <div className="p-3 border-b border-gray-200 dark:border-gray-800">
          <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
            Infrastructure
          </div>
          <div className="space-y-1.5">
            <DraggableInfra
              label="Client"
              infraKind="client"
              icon={<Monitor size={14} />}
              colorClass="bg-gray-100 dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200"
            />
            <DraggableInfra
              label="Proxy"
              infraKind="proxy"
              icon={<Shield size={14} />}
              colorClass="bg-slate-200 dark:bg-slate-700 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200"
            />
            <DraggableInfra
              label="API Gateway"
              infraKind="apigateway"
              icon={<Globe size={14} />}
              colorClass="bg-blue-100 dark:bg-blue-800 border-blue-300 dark:border-blue-600 text-blue-700 dark:text-blue-200"
            />
          </div>
        </div>

        {/* Components section */}
        <div className="flex-1 overflow-auto p-3">
          <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
            Components
          </div>

          {/* Search */}
          <div className="relative mb-2">
            <Search
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              value={componentSearch}
              onChange={(e) => setComponentSearch(e.target.value)}
              placeholder="Filter components..."
              className="w-full pl-7 pr-2 py-1.5 text-xs rounded-md border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Grouped components */}
          {Array.from(groupedByService.entries()).map(([service, comps]) => (
            <div key={service} className="mb-2">
              <button
                onClick={() => toggleService(service)}
                className="flex items-center gap-1 w-full text-left mb-1"
              >
                {collapsedServices[service] ? (
                  <ChevronRight size={12} className="text-gray-400" />
                ) : (
                  <ChevronDown size={12} className="text-gray-400" />
                )}
                <span className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                  {service}
                </span>
              </button>

              {!collapsedServices[service] && (
                <div className="space-y-1 pl-3">
                  {comps.map((comp) => (
                    <DraggableComponent key={comp.id} component={comp} colorClass={kindColor(comp.kind)} />
                  ))}
                </div>
              )}
            </div>
          ))}

          {filteredComponents.length === 0 && (
            <p className="text-xs text-gray-400 dark:text-gray-600 text-center mt-4">
              {components.length === 0
                ? 'No components yet. Add some in the Components page.'
                : 'No components match your search.'}
            </p>
          )}
        </div>
      </div>

      {/* Main canvas area */}
      <div className="flex-1 flex flex-col">
        {/* Top toolbar */}
        <div className="h-12 px-4 flex items-center gap-3 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
          {editingName ? (
            <input
              autoFocus
              value={flowName}
              onChange={(e) => setFlowName(e.target.value)}
              onBlur={() => setEditingName(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') setEditingName(false);
              }}
              className="flex-1 max-w-xs text-sm font-medium bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded px-2 py-1 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          ) : (
            <button
              className="flex-1 max-w-xs text-left text-sm font-medium text-gray-800 dark:text-gray-200 hover:text-blue-600 dark:hover:text-blue-400 truncate"
              onClick={() => setEditingName(true)}
              title="Click to rename"
            >
              {flowName}
            </button>
          )}

          <div className="flex items-center gap-3 text-xs text-gray-400 dark:text-gray-500">
            <span>{rfNodes.length} nodes</span>
            <span>{rfEdges.length} edges</span>
          </div>

          <button
            onClick={() => { void manualSave(); }}
            disabled={saving}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-medium rounded-md transition-colors"
          >
            <Save size={13} />
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>

        {/* React Flow canvas */}
        <div ref={reactFlowWrapper} className="flex-1 bg-gray-50 dark:bg-gray-950 relative">
          {selectedComponentNode && (
            <div className="absolute bottom-24 left-4 z-10 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg p-3 min-w-[200px]">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                  {selectedComponentNode.name}
                </span>
                <span className={`text-xs px-1.5 py-0.5 rounded font-mono uppercase ${kindBadgeColor(selectedComponentNode.kind)}`}>
                  {selectedComponentNode.kind}
                </span>
              </div>
              {selectedComponentNode.service && (
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                  {selectedComponentNode.service}
                </p>
              )}
              {(() => {
                const resolvedUrl = activeEnv
                  ? buildAwsUrl(
                      resolveAwsFunctionName(selectedComponentNode, activeEnv, envOverrides),
                      selectedComponentNode.kind,
                      activeEnv.awsRegion,
                      activeEnv.awsAccountId
                    )
                  : '';
                return resolvedUrl ? (
                  <a
                    href={resolvedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <ExternalLink size={12} />
                    Abrir en AWS Console
                  </a>
                ) : (
                  <p className="text-xs text-gray-400 italic">Sin URL de consola</p>
                );
              })()}
            </div>
          )}
          <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onDrop={onDrop}
            onDragOver={onDragOver}
            onEdgeClick={onEdgeClick}
            onNodeDoubleClick={onNodeDoubleClick}
            nodeTypes={nodeTypes}
            panOnScroll
            panOnScrollMode={PanOnScrollMode.Free}
            zoomOnScroll={false}
            fitView
            onInit={(instance) => {
              reactFlowInstance.current = instance;
            }}
            defaultEdgeOptions={{
              markerEnd: { type: MarkerType.ArrowClosed },
              style: { stroke: '#64748b', strokeWidth: 2 },
            }}
          >
            <Background variant={BackgroundVariant.Dots} gap={16} size={1} color="#94a3b8" />
            <Controls />
            <MiniMap
              nodeColor={(node) => {
                const type = node.type ?? '';
                if (type === 'lambda') return '#22c55e';
                if (type === 'worker') return '#f97316';
                if (type === 'sqs') return '#eab308';
                if (type === 'proxy') return '#64748b';
                if (type === 'apigateway') return '#3b82f6';
                return '#9ca3af';
              }}
              style={{ bottom: 12, right: 12 }}
            />
          </ReactFlow>
        </div>
      </div>

      {/* Infra drop modal (proxy / apigateway) */}
      {infraModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 max-w-sm w-full mx-4 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                {infraModal.kind === 'proxy' ? 'Proxy Endpoint' : 'API Gateway Endpoint'}
              </h3>
              <button onClick={() => setInfraModal(null)}>
                <X size={16} className="text-gray-400 hover:text-gray-600" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                  HTTP Method
                </label>
                <select
                  value={infraForm.method}
                  onChange={(e) => setInfraForm({ ...infraForm, method: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                  Path
                </label>
                <input
                  autoFocus
                  value={infraForm.path}
                  onChange={(e) => setInfraForm({ ...infraForm, path: e.target.value })}
                  placeholder="/example/path"
                  onKeyDown={(e) => { if (e.key === 'Enter') confirmInfraModal(); }}
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>
            </div>

            <div className="flex gap-2 justify-end mt-4">
              <button
                onClick={() => setInfraModal(null)}
                className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmInfraModal}
                className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edge edit modal */}
      {edgeModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 max-w-sm w-full mx-4 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                Edit Connection
              </h3>
              <button onClick={() => setEdgeModal(null)}>
                <X size={16} className="text-gray-400 hover:text-gray-600" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                  Label
                </label>
                <input
                  autoFocus
                  value={edgeForm.label}
                  onChange={(e) => setEdgeForm({ ...edgeForm, label: e.target.value })}
                  placeholder="e.g. success"
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                  Condition
                </label>
                <input
                  value={edgeForm.condition}
                  onChange={(e) => setEdgeForm({ ...edgeForm, condition: e.target.value })}
                  placeholder="e.g. status === 200"
                  onKeyDown={(e) => { if (e.key === 'Enter') confirmEdgeModal(); }}
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>
            </div>

            <div className="flex gap-2 justify-between mt-4">
              <button
                onClick={() => {
                  setRfEdges((eds) => eds.filter((e) => e.id !== edgeModal!.edge.id));
                  setEdgeModal(null);
                }}
                className="px-4 py-2 text-sm bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg transition-colors"
              >
                Eliminar
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => setEdgeModal(null)}
                  className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmEdgeModal}
                  className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors"
                >
                  Guardar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Infra label edit modal (double-click proxy/apigateway) */}
      {infraLabelModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 max-w-sm w-full mx-4 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                Edit{' '}
                {infraLabelModal.kind === 'proxy' ? 'Proxy' : 'API Gateway'} Label
              </h3>
              <button onClick={() => setInfraLabelModal(null)}>
                <X size={16} className="text-gray-400 hover:text-gray-600" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                Label (e.g. POST /payments)
              </label>
              <input
                autoFocus
                value={infraLabelValue}
                onChange={(e) => setInfraLabelValue(e.target.value)}
                placeholder="METHOD /path"
                onKeyDown={(e) => { if (e.key === 'Enter') confirmInfraLabelEdit(); }}
                className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
            </div>

            <div className="flex gap-2 justify-end mt-4">
              <button
                onClick={() => setInfraLabelModal(null)}
                className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmInfraLabelEdit}
                className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface DraggableInfraProps {
  label: string;
  infraKind: InfraKind;
  icon: React.ReactNode;
  colorClass: string;
}

function DraggableInfra({ label, infraKind, icon, colorClass }: DraggableInfraProps) {
  function onDragStart(e: React.DragEvent) {
    e.dataTransfer.setData(DRAG_INFRA, infraKind);
    e.dataTransfer.effectAllowed = 'move';
  }

  return (
    <div
      draggable
      onDragStart={onDragStart}
      className={`flex items-center gap-2 px-3 py-2 rounded-md border text-xs font-medium cursor-grab active:cursor-grabbing select-none ${colorClass}`}
    >
      {icon}
      {label}
    </div>
  );
}

interface DraggableComponentProps {
  component: AWSComponent;
  colorClass: string;
}

function DraggableComponent({ component, colorClass }: DraggableComponentProps) {
  function onDragStart(e: React.DragEvent) {
    e.dataTransfer.setData(DRAG_COMPONENT, JSON.stringify(component));
    e.dataTransfer.effectAllowed = 'move';
  }

  return (
    <div
      draggable
      onDragStart={onDragStart}
      className="flex items-center gap-2 px-2 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 cursor-grab active:cursor-grabbing select-none hover:border-blue-400 dark:hover:border-blue-500 transition-colors"
    >
      <span className={`text-xs font-mono uppercase ${colorClass}`}>
        {component.kind.slice(0, 3)}
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-xs font-medium text-gray-800 dark:text-gray-200 truncate">
          {component.name}
        </div>
      </div>
    </div>
  );
}
