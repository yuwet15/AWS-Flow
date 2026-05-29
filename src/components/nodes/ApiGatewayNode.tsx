import { useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Globe } from 'lucide-react';

interface ApiGatewayNodeData {
  infraLabel?: string;
  config?: { proxyBaseUrl: string; apiGatewayBaseUrl: string };
  [key: string]: unknown;
}

export function ApiGatewayNode({ data, selected }: NodeProps) {
  const nodeData = data as ApiGatewayNodeData;
  const [showTooltip, setShowTooltip] = useState(false);

  const label = nodeData.infraLabel ?? '';
  const baseUrl = nodeData.config?.apiGatewayBaseUrl ?? '';
  const fullUrl = baseUrl && label ? `${baseUrl.replace(/\/$/, '')}${label.includes(' ') ? label.split(' ')[1] ?? '' : label}` : '';

  return (
    <div
      className={`relative min-w-[160px] rounded-lg border-2 bg-blue-100 dark:bg-blue-600 border-blue-300 dark:border-blue-500 shadow-sm px-4 py-3 ${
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
        <Globe size={20} className="text-blue-700 dark:text-blue-100" />
        <span className="text-sm font-medium text-blue-900 dark:text-blue-100 text-center font-mono">
          {label || 'API Gateway'}
        </span>
        <span className="text-xs text-blue-600 dark:text-blue-300">API Gateway</span>
      </div>

      {showTooltip && fullUrl && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 px-2 py-1 text-xs bg-gray-900 text-white rounded whitespace-nowrap max-w-[300px] overflow-hidden text-ellipsis">
          {fullUrl}
        </div>
      )}
    </div>
  );
}
