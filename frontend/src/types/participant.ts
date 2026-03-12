export interface ParticipantView {
  sid: string;
  identity: string;
  name: string;
  isLocal: boolean;
  isSpeaking: boolean;
  isMicEnabled: boolean;
}
