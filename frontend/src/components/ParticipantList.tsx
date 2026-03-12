import type { ParticipantView } from "../types/participant";
import { participantColor, participantInitials } from "../lib/participantDisplay";

interface ParticipantListProps {
  participants: ParticipantView[];
}

export function ParticipantList({ participants }: ParticipantListProps) {
  return (
    <section className="panel participant-list" aria-label="Participants">
      <h2>people ({participants.length})</h2>
      <ul>
        {participants.map((participant) => (
          <li key={participant.sid} className={participant.isSpeaking ? "speaking" : ""}>
            <div className="participant-main">
              <span
                className="avatar"
                style={{ background: participantColor(participant) }}
                aria-hidden="true"
              >
                {participantInitials(participant.name)}
              </span>
              <span>{participant.name}{participant.isLocal ? " (You)" : ""}</span>
            </div>
            <span className="status">
              {participant.isMicEnabled ? "Mic on" : "Mic off"}
              {participant.isSpeaking ? " • Speaking" : ""}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
