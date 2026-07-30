import type { CardConfig } from "./card";

export const COUNTER_URL =
  "https://foliocard-counter.mrao-aakash.workers.dev";

const COUNTED_CARDS_KEY = "foliocard-counted-cards-v1";
const ALLOWED_HOSTNAME = "mraoaakash.github.io";

export async function fingerprintCard(config: CardConfig) {
  const bytes = new TextEncoder().encode(JSON.stringify(config));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function fetchCardCount(signal?: AbortSignal) {
  const response = await fetch(`${COUNTER_URL}/count`, {
    method: "GET",
    signal,
  });
  if (!response.ok) throw new Error("Counter unavailable");
  const data = (await response.json()) as { count?: unknown };
  if (
    typeof data.count !== "number" ||
    !Number.isSafeInteger(data.count) ||
    data.count < 0
  ) {
    throw new Error("Invalid counter response");
  }
  return data.count;
}

export async function countGeneratedCardOnce(config: CardConfig) {
  if (window.location.hostname !== ALLOWED_HOSTNAME) return false;

  const fingerprint = await fingerprintCard(config);
  let counted: string[] = [];

  try {
    const stored = localStorage.getItem(COUNTED_CARDS_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) counted = parsed.filter((item) => typeof item === "string");
    }
  } catch {
    counted = [];
  }

  if (counted.includes(fingerprint)) return false;

  const response = await fetch(`${COUNTER_URL}/increment`, {
    method: "POST",
    headers: { "X-FolioCard-Event": "card-generated" },
    keepalive: true,
  });
  if (!response.ok) return false;

  localStorage.setItem(
    COUNTED_CARDS_KEY,
    JSON.stringify([...counted.slice(-49), fingerprint]),
  );
  return true;
}
