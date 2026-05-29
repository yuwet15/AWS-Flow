import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Zap, ExternalLink } from 'lucide-react';
import type { AWSComponent } from '../../types';
import { useEnv } from '../../App';
import { resolveAwsFunctionName, buildAwsUrl } from '../../utils/buildAwsUrl';

interface LambdaNodeData {
  component?: AWSComponent;
  [key: string]: unknown;
}

export function LambdaNode({ data, selected }: NodeProps) {
  const nodeData = data as LambdaNodeData;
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
      className={`min-w-[180px] rounded-xl border-2 bg-green-100 dark:bg-green-700 border-green-300 dark:border-green-500 shadow-sm px-4 py-3 ${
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
            <Zap size={16} className="text-green-700 dark:text-green-200" />
            <span className="text-sm font-semibold text-green-900 dark:text-green-100">
              {component?.name ?? 'Lambda'}
            </span>
          </div>
          {resolvedUrl && (
            <a
              href={resolvedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="nodrag text-green-600 dark:text-green-300 hover:text-green-800 dark:hover:text-green-100 flex items-center"
              title={`Abrir en AWS Console: ${resolvedUrl}`}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <ExternalLink size={14} />
            </a>
          )}
        </div>
        {component?.service && (
          <span className="text-xs text-green-700 dark:text-green-300">
            {component.service}
          </span>
        )}
        <span className="text-xs text-green-600 dark:text-green-400 font-mono uppercase tracking-wide">
          Lambda
        </span>
      </div>
    </div>
  );
}
