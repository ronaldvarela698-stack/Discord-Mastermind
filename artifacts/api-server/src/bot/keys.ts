import { Collection } from "discord.js";

export interface KeyEntry {
  key: string;
  used: boolean;
  usedByThreadId?: string;
  usedAt?: Date;
}

const keyStore = new Collection<string, KeyEntry[]>();
const ticketKeyMap = new Collection<string, boolean>();

export function addKeys(guildId: string, rawKeys: string[]): number {
  const existing = keyStore.get(guildId) ?? [];
  const newKeys: KeyEntry[] = rawKeys
    .map((k) => k.trim())
    .filter((k) => k.length > 0)
    .map((key) => ({ key, used: false }));
  keyStore.set(guildId, [...existing, ...newKeys]);
  return newKeys.length;
}

export function getAvailableCount(guildId: string): number {
  return (keyStore.get(guildId) ?? []).filter((k) => !k.used).length;
}

export function getTotalCount(guildId: string): number {
  return (keyStore.get(guildId) ?? []).length;
}

export function getUsedCount(guildId: string): number {
  return (keyStore.get(guildId) ?? []).filter((k) => k.used).length;
}

export function listKeys(guildId: string): KeyEntry[] {
  return keyStore.get(guildId) ?? [];
}

export function claimKey(guildId: string, threadId: string): string | null {
  if (ticketKeyMap.get(threadId)) return "ALREADY_GIVEN";
  const keys = keyStore.get(guildId) ?? [];
  const idx = keys.findIndex((k) => !k.used);
  if (idx === -1) return null;
  keys[idx]!.used = true;
  keys[idx]!.usedByThreadId = threadId;
  keys[idx]!.usedAt = new Date();
  keyStore.set(guildId, keys);
  ticketKeyMap.set(threadId, true);
  return keys[idx]!.key;
}

export function hasReceivedKey(threadId: string): boolean {
  return ticketKeyMap.get(threadId) === true;
}

export function clearKeys(guildId: string): void {
  keyStore.set(guildId, []);
}
