export const PROFESSIONAL_MOTTO =
  'Terencana, Disiplin, dan Memberi Manfaat Berkelanjutan';

export interface NotificationSoundHandle {
  stop: () => void;
  played: Promise<boolean>;
}

/**
 * Plays a pleasant 5-second harmonic notification chime using the Web Audio API.
 * Gracefully resolves to `false` if browser autoplay blocks audio before user gesture.
 */
export function playFiveSecondNotificationChime(
  volume = 0.16
): NotificationSoundHandle {
  let stopped = false;
  let audioCtx: AudioContext | null = null;
  let stopTimer: number | null = null;

  const stop = () => {
    stopped = true;
    if (stopTimer !== null) {
      window.clearTimeout(stopTimer);
      stopTimer = null;
    }
    if (audioCtx) {
      try {
        void audioCtx.close();
      } catch {
        // ignore close errors
      }
      audioCtx = null;
    }
  };

  const played = (async (): Promise<boolean> => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return false;

      audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        try {
          await audioCtx.resume();
        } catch {
          stop();
          return false;
        }
      }
      if (audioCtx.state !== 'running' || stopped) {
        stop();
        return false;
      }

      const master = audioCtx.createGain();
      master.gain.setValueAtTime(Math.max(0.02, Math.min(0.4, volume)), audioCtx.currentTime);
      master.connect(audioCtx.destination);

      // 5.0-second melodic arpeggio across 3 gentle bell phrases (0.0s, 1.65s, 3.3s -> fades at 5.0s)
      const notes: { offset: number; freq: number; duration: number }[] = [
        // Phrase 1 (0.0s - 1.5s)
        { offset: 0.0, freq: 523.25, duration: 0.55 }, // C5
        { offset: 0.22, freq: 659.25, duration: 0.6 }, // E5
        { offset: 0.44, freq: 783.99, duration: 0.75 }, // G5
        { offset: 0.68, freq: 1046.5, duration: 0.9 }, // C6
        // Phrase 2 (1.65s - 3.15s)
        { offset: 1.65, freq: 587.33, duration: 0.55 }, // D5
        { offset: 1.87, freq: 739.99, duration: 0.6 }, // F#5
        { offset: 2.09, freq: 880.0, duration: 0.75 }, // A5
        { offset: 2.33, freq: 1046.5, duration: 0.9 }, // C6
        // Phrase 3 (3.3s - 5.0s)
        { offset: 3.3, freq: 523.25, duration: 0.55 }, // C5
        { offset: 3.55, freq: 659.25, duration: 0.65 }, // E5
        { offset: 3.8, freq: 783.99, duration: 0.8 }, // G5
        { offset: 4.05, freq: 1046.5, duration: 0.95 }, // C6
      ];

      const now = audioCtx.currentTime;
      for (const n of notes) {
        const osc = audioCtx.createOscillator();
        const noteGain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, now + n.offset);

        noteGain.gain.setValueAtTime(0.0001, now + n.offset);
        noteGain.gain.exponentialRampToValueAtTime(0.85, now + n.offset + 0.03);
        noteGain.gain.exponentialRampToValueAtTime(
          0.0001,
          now + n.offset + n.duration
        );

        osc.connect(noteGain);
        noteGain.connect(master);
        osc.start(now + n.offset);
        osc.stop(now + n.offset + n.duration + 0.02);
      }

      stopTimer = window.setTimeout(() => {
        stop();
      }, 5150);

      return true;
    } catch {
      stop();
      return false;
    }
  })();

  return { stop, played };
}

/**
 * Safely parses a YouTube link and extracts an 11-character video ID.
 */
export function extractYouTubeVideoId(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    let candidate: string | null = null;

    if (host === 'youtu.be') {
      candidate = parsed.pathname.replace(/^\//, '').split('/')[0] || null;
    } else if (
      host === 'youtube.com' ||
      host === 'www.youtube.com' ||
      host === 'm.youtube.com'
    ) {
      if (parsed.pathname === '/watch') {
        candidate = parsed.searchParams.get('v');
      } else {
        const match = parsed.pathname.match(
          /^\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{11})/
        );
        candidate = match?.[1] || null;
      }
    }

    if (candidate && /^[A-Za-z0-9_-]{11}$/.test(candidate)) {
      return candidate;
    }
    return null;
  } catch {
    return null;
  }
}
