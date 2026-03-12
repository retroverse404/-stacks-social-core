import "dotenv/config";
import express from "express";
import cors from "cors";
import { randomUUID } from "node:crypto";
import { AccessToken } from "livekit-server-sdk";

const defaultRoomId = "hub-v1-room";

const {
  LIVEKIT_API_KEY,
  LIVEKIT_API_SECRET,
  LIVEKIT_URL,
  PORT = "4000",
  CORS_ORIGIN = "http://127.0.0.1:5173",
} = process.env;

if (!LIVEKIT_API_KEY || !LIVEKIT_API_SECRET || !LIVEKIT_URL) {
  throw new Error(
    "Missing required env vars: LIVEKIT_API_KEY, LIVEKIT_API_SECRET, LIVEKIT_URL",
  );
}

type RoomStatus = "open" | "active" | "closed";
type FlowState = "lobby" | "room" | "module" | "action" | "closed";
type Role = "host" | "speaker" | "listener";

interface RoomRecord {
  id: string;
  name: string;
  status: RoomStatus;
  flowState: FlowState;
  participantCount: number;
  createdAt: number;
  updatedAt: number;
}

interface RoomParticipant {
  id: string;
  roomId: string;
  identity: string;
  name: string;
  role: Role;
  joinedAt: number;
}

interface RoomEvent {
  id: string;
  roomId: string;
  type:
    | "room_created"
    | "joined"
    | "left"
    | "flow_changed"
    | "wallet_linked"
    | "object_bound";
  payload: Record<string, unknown>;
  timestamp: number;
}

interface WalletLink {
  identity: string;
  stacksAddress: string;
  linkedAt: number;
}

interface ObjectBinding {
  objectId: string;
  contractId: string;
  tokenId: string;
  metadataUri?: string;
  ownerAddress?: string;
  boundAt: number;
}

const flowTransitions: Record<FlowState, FlowState[]> = {
  lobby: ["room", "closed"],
  room: ["module", "closed"],
  module: ["action", "room", "closed"],
  action: ["room", "module", "closed"],
  closed: [],
};

const app = express();
app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json());

const rooms = new Map<string, RoomRecord>();
const participants = new Map<string, RoomParticipant[]>();
const roomEvents = new Map<string, RoomEvent[]>();
const walletLinks = new Map<string, WalletLink>();
const objectBindings = new Map<string, ObjectBinding>();

function now() {
  return Date.now();
}

function toSafeIdentity(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 20);

  const fallback = base.length > 0 ? base : "guest";
  const suffix = Math.random().toString(36).slice(2, 8);
  return `${fallback}-${suffix}`;
}

function toSafeRoomId(value: string): string {
  const id = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return id || `room-${Math.random().toString(36).slice(2, 8)}`;
}

function pushEvent(roomId: string, type: RoomEvent["type"], payload: Record<string, unknown>) {
  const entry: RoomEvent = {
    id: randomUUID(),
    roomId,
    type,
    payload,
    timestamp: now(),
  };
  const list = roomEvents.get(roomId) ?? [];
  list.push(entry);
  if (list.length > 200) list.splice(0, list.length - 200);
  roomEvents.set(roomId, list);
}

function ensureRoom(roomId: string): RoomRecord {
  const existing = rooms.get(roomId);
  if (existing) return existing;
  const t = now();
  const created: RoomRecord = {
    id: roomId,
    name: roomId,
    status: "open",
    flowState: "lobby",
    participantCount: 0,
    createdAt: t,
    updatedAt: t,
  };
  rooms.set(roomId, created);
  participants.set(roomId, []);
  pushEvent(roomId, "room_created", { roomId });
  return created;
}

ensureRoom(defaultRoomId);

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    rooms: rooms.size,
    livekitUrl: LIVEKIT_URL,
  });
});

app.post("/rooms", (req, res) => {
  const rawName = String(req.body?.name ?? "").trim();
  const rawId = String(req.body?.id ?? "").trim();
  const fallback = rawId || rawName || `room-${randomUUID().slice(0, 8)}`;
  const id = toSafeRoomId(fallback);

  if (rooms.has(id)) {
    return res.status(409).json({ error: "room already exists", roomId: id });
  }

  const t = now();
  const room: RoomRecord = {
    id,
    name: (rawName || id).slice(0, 80),
    status: "open",
    flowState: "lobby",
    participantCount: 0,
    createdAt: t,
    updatedAt: t,
  };

  rooms.set(id, room);
  participants.set(id, []);
  pushEvent(id, "room_created", { roomId: id, name: room.name });

  return res.status(201).json(room);
});

app.get("/rooms", (_req, res) => {
  const list = [...rooms.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  return res.json({ rooms: list });
});

app.post("/rooms/:roomId/join", (req, res) => {
  const roomId = toSafeRoomId(req.params.roomId);
  const room = ensureRoom(roomId);

  const rawName = String(req.body?.name ?? "").trim();
  if (!rawName) return res.status(400).json({ error: "name is required" });

  const name = rawName.slice(0, 40);
  const identity = toSafeIdentity(name);
  const role: Role = req.body?.role === "host" || req.body?.role === "speaker" ? req.body.role : "listener";

  const joined: RoomParticipant = {
    id: randomUUID(),
    roomId,
    identity,
    name,
    role,
    joinedAt: now(),
  };

  const roomParticipants = participants.get(roomId) ?? [];
  roomParticipants.push(joined);
  participants.set(roomId, roomParticipants);

  room.participantCount = roomParticipants.length;
  room.status = room.participantCount > 0 ? "active" : "open";
  room.updatedAt = now();
  rooms.set(roomId, room);

  pushEvent(roomId, "joined", {
    identity,
    name,
    role,
    participantCount: room.participantCount,
  });

  return res.json({
    room,
    participant: joined,
  });
});

app.post("/rooms/:roomId/leave", (req, res) => {
  const roomId = toSafeRoomId(req.params.roomId);
  const room = rooms.get(roomId);
  if (!room) return res.status(404).json({ error: "room not found" });

  const identity = String(req.body?.identity ?? "").trim();
  if (!identity) return res.status(400).json({ error: "identity is required" });

  const roomParticipants = participants.get(roomId) ?? [];
  const next = roomParticipants.filter((participant) => participant.identity !== identity);
  participants.set(roomId, next);

  room.participantCount = next.length;
  room.status = next.length > 0 ? "active" : "open";
  room.updatedAt = now();
  rooms.set(roomId, room);

  pushEvent(roomId, "left", {
    identity,
    participantCount: room.participantCount,
  });

  return res.json({ room });
});

app.post("/rooms/:roomId/flow", (req, res) => {
  const roomId = toSafeRoomId(req.params.roomId);
  const room = rooms.get(roomId);
  if (!room) return res.status(404).json({ error: "room not found" });

  const nextState = String(req.body?.nextState ?? "") as FlowState;
  if (!flowTransitions[room.flowState].includes(nextState)) {
    return res.status(400).json({
      error: "invalid transition",
      from: room.flowState,
      to: nextState,
      allowed: flowTransitions[room.flowState],
    });
  }

  const prevState = room.flowState;
  room.flowState = nextState;
  if (nextState === "closed") room.status = "closed";
  room.updatedAt = now();
  rooms.set(roomId, room);

  pushEvent(roomId, "flow_changed", {
    from: prevState,
    to: nextState,
  });

  return res.json({ room });
});

app.get("/rooms/:roomId/events", (req, res) => {
  const roomId = toSafeRoomId(req.params.roomId);
  if (!rooms.has(roomId)) return res.status(404).json({ error: "room not found" });
  return res.json({ events: roomEvents.get(roomId) ?? [] });
});

app.post("/wallet/link", (req, res) => {
  const identity = String(req.body?.identity ?? "").trim();
  const stacksAddress = String(req.body?.stacksAddress ?? "").trim();
  const roomId = req.body?.roomId ? toSafeRoomId(String(req.body.roomId)) : undefined;

  if (!identity) return res.status(400).json({ error: "identity is required" });
  if (!stacksAddress) return res.status(400).json({ error: "stacksAddress is required" });

  const link: WalletLink = { identity, stacksAddress, linkedAt: now() };
  walletLinks.set(identity, link);

  if (roomId && rooms.has(roomId)) {
    pushEvent(roomId, "wallet_linked", { identity, stacksAddress });
  }

  return res.status(201).json(link);
});

app.post("/objects/bind", (req, res) => {
  const objectId = String(req.body?.objectId ?? "").trim();
  const contractId = String(req.body?.contractId ?? "").trim();
  const tokenId = String(req.body?.tokenId ?? "").trim();
  const metadataUri = req.body?.metadataUri ? String(req.body.metadataUri).trim() : undefined;
  const ownerAddress = req.body?.ownerAddress ? String(req.body.ownerAddress).trim() : undefined;
  const roomId = req.body?.roomId ? toSafeRoomId(String(req.body.roomId)) : undefined;

  if (!objectId || !contractId || !tokenId) {
    return res.status(400).json({ error: "objectId, contractId, tokenId are required" });
  }

  const binding: ObjectBinding = {
    objectId,
    contractId,
    tokenId,
    metadataUri,
    ownerAddress,
    boundAt: now(),
  };
  objectBindings.set(objectId, binding);

  if (roomId && rooms.has(roomId)) {
    pushEvent(roomId, "object_bound", { objectId, contractId, tokenId });
  }

  return res.status(201).json(binding);
});

app.get("/objects/:objectId/ownership", (req, res) => {
  const objectId = String(req.params.objectId);
  const address = String(req.query.address ?? "").trim();
  const binding = objectBindings.get(objectId);

  if (!binding) {
    return res.status(404).json({
      objectId,
      bound: false,
      ownerMatch: false,
    });
  }

  const ownerKnown = Boolean(binding.ownerAddress);
  const ownerMatch = Boolean(address && ownerKnown && binding.ownerAddress === address);

  return res.json({
    objectId,
    bound: true,
    contractId: binding.contractId,
    tokenId: binding.tokenId,
    metadataUri: binding.metadataUri,
    ownerKnown,
    ownerMatch,
  });
});

app.post("/token", async (req, res) => {
  const rawName = String(req.body?.name ?? "").trim();
  const requestedRoomId = req.body?.roomId ? String(req.body.roomId) : defaultRoomId;
  const roomId = toSafeRoomId(requestedRoomId);

  if (!rawName) {
    return res.status(400).json({ error: "name is required" });
  }

  const room = ensureRoom(roomId);
  if (room.status === "closed") {
    return res.status(403).json({ error: "room is closed" });
  }

  const name = rawName.slice(0, 40);
  const identity = toSafeIdentity(name);
  const role: Role = req.body?.role === "host" || req.body?.role === "speaker" ? req.body.role : "listener";

  const token = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity,
    name,
    metadata: JSON.stringify({ role, roomId }),
    ttl: "30m",
  });

  token.addGrant({
    room: roomId,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
  });

  const jwt = await token.toJwt();

  return res.json({
    token: jwt,
    roomId,
    roomName: room.name,
    livekitUrl: LIVEKIT_URL,
    identity,
    name,
    role,
  });
});

app.listen(Number(PORT), () => {
  console.log(`Hub_v1 server listening on http://localhost:${PORT}`);
});
