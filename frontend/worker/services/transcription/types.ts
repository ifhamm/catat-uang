export interface TranscriptionResult {
  text: string;
  processingTimeMs: number;
  detectedNominal?: number;
  notes?: string;
  isMock: boolean;
}

export interface TranscriptionService {
  transcribe(audioBase64: string, mimeType: string): Promise<TranscriptionResult>;
}
