import { Collection } from "discord.js";

export interface GuildConfig {
  welcomeChannelId?: string;
  welcomeMessage?: string;
  logsChannelId?: string;
  warnings: Map<string, number>;
}

const guildConfigs = new Collection<string, GuildConfig>();

export function getConfig(guildId: string): GuildConfig {
  if (!guildConfigs.has(guildId)) {
    guildConfigs.set(guildId, { warnings: new Map() });
  }
  return guildConfigs.get(guildId)!;
}

export function setConfig(guildId: string, patch: Partial<Omit<GuildConfig, "warnings">>) {
  const cfg = getConfig(guildId);
  Object.assign(cfg, patch);
}

export function addWarning(guildId: string, userId: string): number {
  const cfg = getConfig(guildId);
  const current = cfg.warnings.get(userId) ?? 0;
  const next = current + 1;
  cfg.warnings.set(userId, next);
  return next;
}

export function getWarnings(guildId: string, userId: string): number {
  return getConfig(guildId).warnings.get(userId) ?? 0;
}

export function clearWarnings(guildId: string, userId: string): void {
  getConfig(guildId).warnings.delete(userId);
}
