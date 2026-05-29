import type { AWSComponent, Environment, ComponentKind } from '../types';

export function resolveAwsFunctionName(
  component: AWSComponent,
  env: Environment,
  overrides: Record<string, string>
): string {
  // Per-env override takes priority over the general template name
  const override = overrides[component.id];
  if (override) return override;
  const name = component.awsFunctionName ?? '';
  if (!name) return '';
  return name.replace('{env}', env.envKey);
}

export function buildAwsUrl(
  funcName: string,
  kind: ComponentKind,
  region: string,
  accountId: string
): string {
  if (!funcName) return '';
  if (funcName.startsWith('http')) return funcName;
  if (kind === 'sqs') {
    const queueUrl = `https://sqs.${region}.amazonaws.com/${accountId}/${funcName}`;
    return `https://console.aws.amazon.com/sqs/v3/home?region=${region}#/queues/${encodeURIComponent(queueUrl)}`;
  }
  return `https://console.aws.amazon.com/lambda/home?region=${region}#/functions/${funcName}?tab=monitoring`;
}
