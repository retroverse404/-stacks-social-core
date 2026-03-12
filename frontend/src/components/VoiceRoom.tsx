import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  ConnectionState,
  Participant,
  ParticipantEvent,
  Room,
  RoomEvent,
  Track,
  type RemoteTrack,
} from "livekit-client";
import type { ParticipantView } from "../types/participant";

const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ??
  `${window.location.protocol}//${window.location.hostname}:4000`;

interface TokenResponse {
  token: string;
  roomName: string;
  livekitUrl: string;
  avatar?: string;
}

interface VoiceRoomProps {
  onParticipantsChange: (participants: ParticipantView[]) => void;
}

function participantName(participant: Participant): string {
  return participant.name || participant.identity;
}

function isMicEnabled(participant: Participant): boolean {
  return participant.isMicrophoneEnabled;
}

function connectionLabel(state: ConnectionState): string {
  if (state === ConnectionState.Connected) return "connected";
  if (state === ConnectionState.Reconnecting) return "reconnecting";
  if (state === ConnectionState.Connecting) return "connecting";
  return "offline";
}

async function warmupMicrophone() {
  if (!navigator.mediaDevices?.getUserMedia) return;
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      channelCount: 1,
      sampleRate: 48000,
    },
  });
  for (const track of stream.getTracks()) track.stop();
}

export function VoiceRoom({ onParticipantsChange }: VoiceRoomProps) {
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isJoining, setIsJoining] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [isMicEnabledLocal, setIsMicEnabledLocal] = useState(false);
  const [connectionState, setConnectionState] = useState(ConnectionState.Disconnected);
  const [participants, setParticipants] = useState<ParticipantView[]>([]);

  const roomRef = useRef<Room | null>(null);
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  const speakingCount = useMemo(
    () => participants.filter((participant) => participant.isSpeaking).length,
    [participants],
  );

  const updateParticipants = (next: ParticipantView[]) => {
    setParticipants(next);
    onParticipantsChange(next);
  };

  const syncParticipants = () => {
    const room = roomRef.current;
    if (!room) {
      updateParticipants([]);
      return;
    }

    const local = room.localParticipant;
    const remotes = Array.from(room.remoteParticipants.values());

    const next: ParticipantView[] = [
      {
        sid: local.sid,
        identity: local.identity,
        name: participantName(local),
        isLocal: true,
        isSpeaking: local.isSpeaking,
        isMicEnabled: isMicEnabled(local),
      },
      ...remotes.map((participant) => ({
        sid: participant.sid,
        identity: participant.identity,
        name: participantName(participant),
        isLocal: false,
        isSpeaking: participant.isSpeaking,
        isMicEnabled: isMicEnabled(participant),
      })),
    ];

    setIsMicEnabledLocal(local.isMicrophoneEnabled);
    updateParticipants(next);
  };

  const attachRemoteAudio = (track: RemoteTrack) => {
    if (track.kind !== Track.Kind.Audio || !track.sid) return;
    const element = track.attach();
    element.autoplay = true;
    element.dataset.trackSid = track.sid;
    element.style.display = "none";
    document.body.appendChild(element);
    audioElsRef.current.set(track.sid, element);
  };

  const detachRemoteAudio = (track: RemoteTrack) => {
    if (track.kind !== Track.Kind.Audio || !track.sid) return;
    const element = audioElsRef.current.get(track.sid);
    if (!element) return;
    track.detach(element);
    element.remove();
    audioElsRef.current.delete(track.sid);
  };

  const cleanupAudioElements = () => {
    for (const element of audioElsRef.current.values()) {
      element.remove();
    }
    audioElsRef.current.clear();
  };

  const disconnectRoom = async () => {
    const room = roomRef.current;
    if (!room) return;

    room.disconnect();
    roomRef.current = null;

    cleanupAudioElements();
    setIsConnected(false);
    setConnectionState(ConnectionState.Disconnected);
    setIsMicEnabledLocal(false);
    updateParticipants([]);
  };

  useEffect(() => {
    return () => {
      void disconnectRoom();
    };
  }, []);

  const onJoin = async (event: FormEvent) => {
    event.preventDefault();
    if (!displayName.trim()) {
      setError("Display name is required");
      return;
    }

    setError(null);
    setIsJoining(true);

    try {
      try {
        await warmupMicrophone();
      } catch {
        // Non-fatal: user can still join as listener.
      }

      const tokenRes = await fetch(`${apiBaseUrl}/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: displayName.trim() }),
      });

      if (!tokenRes.ok) {
        throw new Error(`Token request failed with status ${tokenRes.status}`);
      }

      const { token, livekitUrl } = (await tokenRes.json()) as TokenResponse;

      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
        audioCaptureDefaults: {
          autoGainControl: true,
          echoCancellation: true,
          noiseSuppression: true,
          channelCount: 1,
          sampleRate: 48000,
        },
      });

      room.on(RoomEvent.ConnectionStateChanged, (state) => {
        setConnectionState(state);
        setIsConnected(state === ConnectionState.Connected);
        if (state === ConnectionState.Disconnected) {
          cleanupAudioElements();
          updateParticipants([]);
          setIsMicEnabledLocal(false);
        }
      });

      room.on(RoomEvent.ParticipantConnected, syncParticipants);
      room.on(RoomEvent.ParticipantDisconnected, syncParticipants);
      room.on(RoomEvent.ActiveSpeakersChanged, syncParticipants);
      room.on(RoomEvent.TrackMuted, syncParticipants);
      room.on(RoomEvent.TrackUnmuted, syncParticipants);
      room.on(RoomEvent.LocalTrackPublished, syncParticipants);
      room.on(RoomEvent.LocalTrackUnpublished, syncParticipants);
      room.on(RoomEvent.TrackSubscribed, (track) => {
        attachRemoteAudio(track as RemoteTrack);
        syncParticipants();
      });
      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        detachRemoteAudio(track as RemoteTrack);
        syncParticipants();
      });

      await room.connect(livekitUrl, token);
      await room.startAudio();
      await room.localParticipant.setMicrophoneEnabled(false);

      room.localParticipant.on(ParticipantEvent.IsSpeakingChanged, syncParticipants);
      for (const remote of room.remoteParticipants.values()) {
        remote.on(ParticipantEvent.IsSpeakingChanged, syncParticipants);
      }

      roomRef.current = room;
      syncParticipants();
      setDisplayName("");
    } catch (err) {
      setConnectionState(ConnectionState.Disconnected);
      setError(err instanceof Error ? err.message : "Failed to join room");
      await disconnectRoom();
    } finally {
      setIsJoining(false);
    }
  };

  const toggleMic = async () => {
    const room = roomRef.current;
    if (!room) return;
    try {
      await room.localParticipant.setMicrophoneEnabled(!room.localParticipant.isMicrophoneEnabled);
      syncParticipants();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to toggle microphone");
    }
  };

  return (
    <section className="panel voice-room" aria-label="Voice room controls">
      <header className="voice-header">
        <h1>room_demo</h1>
        <p>multi user chatroom</p>
      </header>

      {!isConnected ? (
        <form className="join-form" onSubmit={onJoin}>
          <label htmlFor="display-name">name</label>
          <input
            id="display-name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="name"
            maxLength={40}
            autoComplete="off"
          />
          <button type="submit" disabled={isJoining}>
            {isJoining ? "join..." : "join"}
          </button>
        </form>
      ) : (
        <div className="voice-connected">
          <div className="room-stats">
            <span>{participants.length} present</span>
            <span>{speakingCount} speaking</span>
            <span>{connectionLabel(connectionState)}</span>
          </div>
          <div className="controls" role="group" aria-label="Voice controls">
            <button onClick={toggleMic}>{isMicEnabledLocal ? "Mute mic" : "Unmute mic"}</button>
            <button onClick={() => void disconnectRoom()}>Leave room</button>
          </div>
        </div>
      )}

      {error ? <p className="error">{error}</p> : null}
    </section>
  );
}
