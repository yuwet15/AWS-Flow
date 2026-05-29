import { useState, useEffect } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Monitor } from 'lucide-react';

interface ClientNodeData {
  infraLabel?: string;
  onLabelChange?: (label: string) => void;
  [key: string]: unknown;
}

export function ClientNode({ data, selected }: NodeProps) {
  const nodeData = data as ClientNodeData;
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(nodeData.infraLabel ?? 'Client');

  useEffect(() => {
    if (!editing) {
      setValue(nodeData.infraLabel ?? 'Client');
    }
  }, [nodeData.infraLabel, editing]);

  function handleDoubleClick() {
    setEditing(true);
  }

  function handleBlur() {
    setEditing(false);
    nodeData.onLabelChange?.(value);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      setEditing(false);
      nodeData.onLabelChange?.(value);
    }
    if (e.key === 'Escape') {
      setValue(nodeData.infraLabel ?? 'Client');
      setEditing(false);
    }
  }

  return (
    <div
      className={`min-w-[140px] rounded-lg border-2 bg-gray-100 dark:bg-gray-700 border-gray-300 dark:border-gray-500 shadow-sm px-4 py-3 ${
        selected ? 'ring-2 ring-blue-500' : ''
      }`}
      onDoubleClick={handleDoubleClick}
    >
      <Handle type="target" position={Position.Top} id="top" />
      <Handle type="target" position={Position.Left} id="left" />
      <Handle type="source" position={Position.Bottom} id="bottom" />
      <Handle type="source" position={Position.Right} id="right" />

      <div className="flex flex-col items-center gap-1">
        <Monitor size={20} className="text-gray-600 dark:text-gray-300" />
        {editing ? (
          <input
            autoFocus
            className="text-sm font-medium text-center bg-white dark:bg-gray-600 border border-gray-300 dark:border-gray-500 rounded px-1 w-full"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
          />
        ) : (
          <span className="text-sm font-medium text-gray-800 dark:text-gray-100 text-center">
            {value}
          </span>
        )}
        <span className="text-xs text-gray-500 dark:text-gray-400">Client</span>
      </div>
    </div>
  );
}
