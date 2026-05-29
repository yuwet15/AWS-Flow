import { useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Shield } from 'lucide-react';

interface ProxyNodeData {
  infraLabel?: string;
  config?: { proxyBaseUrl: string; apiGatewayBaseUrl: string };
  [key: string]: unknown;
}

export function ProxyNode({ data, selected }: NodeProps) {
  const nodeData = data as ProxyNodeData;
  const [showTooltip, setShowTooltip] = useState(false);

  const label = nodeData.infraLabel ?? '';
  const baseUrl = nodeData.config?.proxyBaseUrl ?? '';
  const fullUrl = baseUrl && label ? `${baseUrl.replace(/\/$/, '')}${label.includes(' ') ? label.split(' ')[1] ?? '' : label}` : '';

  return (
    <div
      className={`relative min-w-[160px] rounded-lg border-2 bg-slate-200 dark:bg-slate-600 border-slate-400 dark:border-slate-500 shadow-sm px-4 py-3 ${
        selected ? 'ring-2 ring-blue-500' : ''
      }`}
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <Handle type="target" position={Position.Top} id="top" />
      <Handle type="target" position={Position.Left} id="left" />
      <Handle type="source" position={Position.Bottom} id="bottom" />
      <Handle type="source" position={Position.Right} id="right" />

      <div className="flex flex-col items-center gap-1">
        <Shield size={20} className="text-slate-700 dark:text-slate-200" />
        <span className="text-sm font-medium text-slate-800 dark:text-slate-100 text-center font-mono">
          {label || 'Proxy'}
        </span>
        <span className="text-xs text-slate-500 dark:text-slate-400">Proxy</span>
      </div>

      {showTooltip && fullUrl && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 px-2 py-1 text-xs bg-gray-900 text-white rounded whitespace-nowrap max-w-[300px] overflow-hidden text-ellipsis">
          {fullUrl}
        </div>
      )}
    </div>
  );
}
