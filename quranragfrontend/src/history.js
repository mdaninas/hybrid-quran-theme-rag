import { readStorage, normalizeMessages, writeStorage } from "./session";

export const HISTORY_KEY = "quranrag-history-v1";
export const CURRENT_KEY = "quranrag-current-v1";
const MAX_CONVERSATIONS = 30;

/** Signed-in names keep history where their profile is kept; guests only for this tab. */
export function historyStorage() {
  try {
    return window.localStorage.getItem("quranrag-demo-profile") ? "localStorage" : "sessionStorage";
  } catch {
    return "sessionStorage";
  }
}

export function readHistory(storageName) {
  const saved = readStorage(HISTORY_KEY, [], storageName);
  if (!Array.isArray(saved)) return [];
  return saved.filter((item) => item && typeof item.id === "string" && Number.isFinite(item.updatedAt))
    .map((item) => ({ id: item.id, updatedAt: item.updatedAt, messages: normalizeMessages(item.messages) }))
    .filter((item) => item.messages.length);
}

/** Saves newest first; when the browser runs out of room, the oldest conversations go first. */
export function saveHistory(conversations, storageName) {
  let kept = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_CONVERSATIONS);
  while (!writeStorage(HISTORY_KEY, kept, storageName)) {
    if (kept.length <= 1) return false;
    kept = kept.slice(0, -1);
  }
  return true;
}

export function conversationTitle({ messages }) {
  return messages.find((message) => message.role === "user")?.text || "Percakapan";
}

export function groupByDay(conversations, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime();
  const groups = [["Hari ini", []], ["Kemarin", []], ["Sebelumnya", []]];
  for (const item of [...conversations].sort((a, b) => b.updatedAt - a.updatedAt)) {
    groups[item.updatedAt >= today ? 0 : item.updatedAt >= yesterday ? 1 : 2][1].push(item);
  }
  return groups.filter(([, items]) => items.length);
}
