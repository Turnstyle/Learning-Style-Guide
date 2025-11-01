
export enum AppState {
  IDLE,
  CONNECTING,
  CONVERSING,
  SHOWING_SUMMARY,
  ERROR,
}

export interface TranscriptEntry {
  source: 'user' | 'model';
  text: string;
}