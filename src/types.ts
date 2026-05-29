export type ComponentKind = 'lambda' | 'worker' | 'sqs';
export type InfraKind = 'client' | 'proxy' | 'apigateway';

export interface GlobalConfig {
  proxyBaseUrl: string;
  apiGatewayBaseUrl: string;
  activeEnvironmentId: string | null;
}

export interface Environment {
  id: string;
  name: string;
  envKey: string;
  awsRegion: string;
  awsAccountId: string;
  createdAt: string;
}

export interface AWSComponent {
  id: string;
  kind: ComponentKind;
  name: string;
  service: string;
  awsFunctionName?: string;
  description?: string;
  createdAt: string;
}

export interface FlowNode {
  id: string;
  kind: 'component' | 'infra';
  componentId?: string;
  infraKind?: InfraKind;
  infraLabel?: string;
  position: { x: number; y: number };
}

export interface FlowEdge {
  id: string;
  source: string;
  target: string;
  condition?: string;
  label?: string;
}

export interface Flow {
  id: string;
  name: string;
  description?: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  createdAt: string;
  updatedAt: string;
}

export interface FlowSummary {
  id: string;
  name: string;
  description?: string;
  nodeCount: number;
  componentIds?: string[];
  createdAt: string;
  updatedAt: string;
}
