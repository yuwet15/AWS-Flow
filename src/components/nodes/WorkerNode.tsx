import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Settings, ExternalLink } from 'lucide-react';
import type { AWSComponent } from '../../types';
import { useEnv } from '../../App';
import { resolveAwsFunctionName, buildAwsUrl } from '../../utils/buildAwsUrl';

interface WorkerNodeData {
  component?: AWSComponent;
  [key: string]: unknown;
}

export function WorkerNode({ data, selected }: NodeProps) {
  const nodeData = data as WorkerNodeData;
  const component = nodeData.component;
  const { activeEnv, envOverrides } = useEnv();

  const resolvedUrl =
    activeEnv && component
      ? buildAwsUrl(
          resolveAwsFunctionName(component, activeEnv, envOverrides),
          component.kind,
          activeEnv.awsRegion,
          activeEnv.awsAccountId
        )
      : '';

  return (
    <div
      className={`min-w-[180px] rounded-xl border-2 bg-orange-100 dark:bg-orange-700 border-orange-300 dark:border-orange-500 shadow-sm px-4 py-3 ${
        selected ? 'ring-2 ring-blue-500' : ''
      }`}
    >
      <Handle type="target" position={Position.Top} id="top" />
      <Handle type="target" position={Position.Left} id="left" />
      <Handle type="source" position={Position.Bottom} id="bottom" />
      <Handle type="source" position={Position.Right} id="right" />

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Settings size={16} className="text-orange-700 dark:text-orange-200" />
            <span className="text-sm font-semibold text-orange-900 dark:text-orange-100">
              {component?.name ?? 'Worker'}
            </span>
          </div>
          {resolvedUrl && (
            <a
              href={resolvedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="nodrag text-orange-600 dark:text-orange-300 hover:text-orange-800 dark:hover:text-orange-100 flex items-center"
              title={`Abrir en AWS Console: ${resolvedUrl}`}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <ExternalLink size={14} />
            </a>
          )}
        </div>
        {component?.service && (
          <span className="text-xs text-orange-700 dark:text-orange-300">
            {component.service}
          </span>
        )}
        <span className="text-xs text-orange-600 dark:text-orange-400 font-mono uppercase tracking-wide">
          Worker
        </span>
      </div>
    </div>
  );
}
