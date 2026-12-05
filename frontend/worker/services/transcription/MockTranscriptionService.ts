import type { TranscriptionService, TranscriptionResult } from './types';

export interface MockServiceOptions {
  delayMs?: number;
}

export class MockTranscriptionService implements TranscriptionService {
  private delayMs?: number | undefined;

  constructor(options?: MockServiceOptions) {
    this.delayMs = options?.delayMs;
  }

  async transcribe(audioBase64: string, _mimeType: string): Promise<TranscriptionResult> {
    const startTime = Date.now();

    // Simulate API delay (1.5 - 2.5 seconds) unless overridden (e.g. 0 in tests)
    const delay =
      this.delayMs !== undefined ? this.delayMs : Math.floor(Math.random() * 1000) + 1500;
    if (delay > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    const processingTimeMs = Date.now() - startTime;

    const scenarios = [
      { text: 'makan lima belas ribu', nominal: 15000, notes: 'Uji: lima belas vs lima puluh' },
      { text: 'makan lima puluh ribu', nominal: 50000, notes: 'Uji: lima belas vs lima puluh' },
      { text: 'kemarin bensin tiga puluh ribu', nominal: 30000, notes: 'Uji nominal standar' },
      { text: 'gaji lima juta', nominal: 5000000, notes: 'Uji nominal besar' },
    ];

    // Pick a scenario based on payload length to be deterministic for testing
    const index = audioBase64.length % scenarios.length;
    const scenario = scenarios[index];
    if (!scenario) {
      throw new Error('No mock transcription scenario configured');
    }

    return {
      text: scenario.text,
      processingTimeMs,
      detectedNominal: scenario.nominal,
      notes: scenario.notes,
      isMock: true,
    };
  }
}
