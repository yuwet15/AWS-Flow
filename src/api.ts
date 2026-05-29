import type {
  GlobalConfig,
  AWSComponent,
  Flow,
  FlowSummary,
} from './types';

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API error ${res.status}: ${text}`);
  }
  if (res.status === 204) {
    return undefined as unknown as T;
  }
  return res.json() as Promise<T>;
}

// Config
export function getConfig(): Promise<GlobalConfig> {
  return apiFetch<GlobalConfig>('/api/config');
}

export function updateConfig(config: GlobalConfig): Promise<GlobalConfig> {
  return apiFetch<GlobalConfig>('/api/config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  });
}

// Components
export function getComponents(): Promise<AWSComponent[]> {
  return apiFetch<AWSComponent[]>('/api/components');
}

export function createComponent(
  data: Omit<AWSComponent, 'id' | 'createdAt'>
): Promise<AWSComponent> {
  return apiFetch<AWSComponent>('/api/components', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export function updateComponent(
  id: string,
  data: Partial<Omit<AWSComponent, 'id' | 'createdAt'>>
): Promise<AWSComponent> {
  return apiFetch<AWSComponent>(`/api/components/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export function deleteComponent(id: string): Promise<void> {
  return apiFetch<void>(`/api/components/${id}`, { method: 'DELETE' });
}

// Flows
export function getFlows(): Promise<FlowSummary[]> {
  return apiFetch<FlowSummary[]>('/api/flows');
}

export function getFlow(id: string): Promise<Flow> {
  return apiFetch<Flow>(`/api/flows/${id}`);
}

export function createFlow(
  data: Omit<Flow, 'id' | 'createdAt' | 'updatedAt'> | Omit<Flow, 'id' | 'updatedAt'>
): Promise<Flow> {
  return apiFetch<Flow>('/api/flows', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export function updateFlow(
  id: string,
  data: Omit<Flow, 'id' | 'updatedAt'>
): Promise<Flow> {
  return apiFetch<Flow>(`/api/flows/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export function deleteFlow(id: string): Promise<void> {
  return apiFetch<void>(`/api/flows/${id}`, { method: 'DELETE' });
}

// Services
export function getServices(): Promise<string[]> {
  return apiFetch<string[]>('/api/services');
}

export function createService(name: string): Promise<string[]> {
  return apiFetch<string[]>('/api/services', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
}

export function deleteService(name: string): Promise<void> {
  return apiFetch<void>(`/api/services/${encodeURIComponent(name)}`, { method: 'DELETE' });
}
