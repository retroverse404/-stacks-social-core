import type { ParticipantView } from "../types/participant";

const palette = [
  "#6ea8ff",
  "#3ed0a2",
  "#ff8a7a",
  "#f7b955",
  "#b28cff",
  "#58c2ff",
  "#ff6fae",
  "#7ddf6d",
];

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function participantColor(participant: ParticipantView): string {
  const seed = participant.identity || participant.sid || participant.name;
  return palette[hashString(seed) % palette.length];
}

export function participantInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
