import { useMemo, useRef, useState } from "react";
import { ParticipantList } from "./components/ParticipantList";
import { VoiceRoom } from "./components/VoiceRoom";
import { WorldContainer, type WorldMode } from "./components/WorldContainer";
import type { ParticipantView } from "./types/participant";

export default function App() {
  const [participants, setParticipants] = useState<ParticipantView[]>([]);
  const [worldMode, setWorldMode] = useState<WorldMode>("table");
  const seatOrderRef = useRef<Map<string, number>>(new Map());
  const nextSeatOrderRef = useRef(0);

  const orderedParticipants = useMemo(() => {
    const order = seatOrderRef.current;
    const remotes = participants.filter((participant) => !participant.isLocal);
    const local = participants.find((participant) => participant.isLocal) ?? null;
    const present = new Set(remotes.map((participant) => participant.sid));

    for (const participant of remotes) {
      if (!order.has(participant.sid)) {
        order.set(participant.sid, nextSeatOrderRef.current);
        nextSeatOrderRef.current += 1;
      }
    }

    for (const sid of order.keys()) {
      if (!present.has(sid)) order.delete(sid);
    }

    const orderedRemotes = [...remotes].sort(
      (a, b) => (order.get(a.sid) ?? Number.MAX_SAFE_INTEGER) - (order.get(b.sid) ?? Number.MAX_SAFE_INTEGER),
    );
    return local ? [local, ...orderedRemotes] : orderedRemotes;
  }, [participants]);

  return (
    <main className="app-shell">
      <aside className="left-column">
        <VoiceRoom onParticipantsChange={setParticipants} />
        <ParticipantList participants={orderedParticipants} />
      </aside>
      <WorldContainer
        participants={orderedParticipants}
        mode={worldMode}
        onModeChange={setWorldMode}
      />
    </main>
  );
}
