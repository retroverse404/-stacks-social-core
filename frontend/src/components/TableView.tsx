import type { ParticipantView } from "../types/participant";
import { participantColor, participantInitials } from "../lib/participantDisplay";

interface TableViewProps {
  participants: ParticipantView[];
}

export function TableView({ participants }: TableViewProps) {
  const count = Math.max(participants.length, 1);
  const radius = 210;

  return (
    <section className="table-view" aria-label="2D round table room view">
      <div className="table-canvas">
        <div className="table-center">room_demo</div>
        {participants.map((participant, index) => {
          const angle = (index / count) * Math.PI * 2 + Math.PI / 2;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;

          return (
            <div
              key={participant.sid}
              className={`seat ${participant.isSpeaking ? "speaking" : ""}`}
              style={{ transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))` }}
              title={participant.name}
            >
              <span
                className="avatar"
                style={{ background: participantColor(participant) }}
                aria-hidden="true"
              >
                {participantInitials(participant.name)}
              </span>
              <div className="seat-name">{participant.name}{participant.isLocal ? " (You)" : ""}</div>
              <div className="seat-meta">{participant.isMicEnabled ? "Mic on" : "Mic off"}</div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
