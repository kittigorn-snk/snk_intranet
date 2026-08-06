import { prisma } from "@/lib/db";

export const AGENT_HEARTBEAT_KEY = "inventory_agent_heartbeat";
export const HEALTH_ALERT_KEY = "health_alert_state";

export type AgentHeartbeat = {
  at: string;
  name: string;
  host: string;
  ip: string;
  meta?: string;
};

export type HealthAlertState = {
  fingerprint: string;
  sentAt: string;
};

export async function readAgentHeartbeat(): Promise<AgentHeartbeat | null> {
  const row = await prisma.appSetting.findUnique({
    where: { key: AGENT_HEARTBEAT_KEY },
  });
  if (!row?.value) return null;
  try {
    const parsed = JSON.parse(row.value) as AgentHeartbeat;
    if (!parsed?.at) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function writeAgentHeartbeat(data: AgentHeartbeat) {
  await prisma.appSetting.upsert({
    where: { key: AGENT_HEARTBEAT_KEY },
    create: { key: AGENT_HEARTBEAT_KEY, value: JSON.stringify(data) },
    update: { value: JSON.stringify(data) },
  });
}

export async function readHealthAlertState(): Promise<HealthAlertState | null> {
  const row = await prisma.appSetting.findUnique({
    where: { key: HEALTH_ALERT_KEY },
  });
  if (!row?.value) return null;
  try {
    return JSON.parse(row.value) as HealthAlertState;
  } catch {
    return null;
  }
}

export async function writeHealthAlertState(state: HealthAlertState) {
  await prisma.appSetting.upsert({
    where: { key: HEALTH_ALERT_KEY },
    create: { key: HEALTH_ALERT_KEY, value: JSON.stringify(state) },
    update: { value: JSON.stringify(state) },
  });
}
