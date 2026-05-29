import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Layers, ExternalLink } from 'lucide-react';
import type { AWSComponent } from '../../types';
import { useEnv } from '../../App';
import { resolveAwsFunctionName, buildAwsUrl } from '../../utils/buildAwsUrl';

interface SqsNodeData {
  component?: AWSComponent;
  [key: string]: unknown;
}

export function SqsNode({ data, selected }: NodeProps) {
  const nodeData = data as SqsNodeData;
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
      className={`min-w-[180px] rounded-xl border-2 bg-yellow-100 dark:bg-yellow-600 border-yellow-300 dark:border-yellow-500 shadow-sm px-4 py-3 ${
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
            <Layers size={16} className="text-yellow-700 dark:text-yellow-100" />
            <span className="text-sm font-semibold text-yellow-900 dark:text-yellow-100">
              {component?.name ?? 'SQS Queue'}
            </span>
          </div>
          {resolvedUrl && (
            <a
              href={resolvedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="nodrag text-yellow-700 dark:text-yellow-200 hover:text-yellow-900 dark:hover:text-yellow-100 flex items-center"
              title={`Abrir en AWS Console: ${resolvedUrl}`}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <ExternalLink size={14} />
            </a>
          )}
        </div>
        {component?.service && (
          <span className="text-xs text-yellow-700 dark:text-yellow-200">
            {component.service}
          </span>
        )}
        <span className="text-xs text-yellow-600 dark:text-yellow-300 font-mono uppercase tracking-wide">
          SQS
        </span>
      </div>
    </div>
  );
}
