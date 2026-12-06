import React, {useEffect, useRef} from 'react';
import {
  Pause,
  Play,
  Sliders,
  Square,
  Volume2,
  Waves,
} from 'lucide-react';
import {audioEngine} from '../core/AudioEngine';
import {AudioPlaybackState} from '../types/domain';

interface AudioMixerDeckProps {
  audioState: AudioPlaybackState;
  activeTrackTitle: string | null;
}

const PAD_KEYS = ['C', 'D', 'E', 'F', 'G', 'A', 'Bb'];

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const AudioMixerDeck: React.FC<AudioMixerDeckProps> = ({
  audioState,
  activeTrackTitle,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const data = new Uint8Array(32);

    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          audioEngine.getSpectrumData(data);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          const barCount = 24;
          const barW = canvas.width / barCount;
          for (let i = 0; i < barCount; i++) {
            const val = data[i] / 255;
            const h = Math.max(2, val * canvas.height);
            ctx.fillStyle = audioState.isPlaying || audioState.padEnabled ? '#d97706' : '#57534e';
            ctx.fillRect(i * barW + 1, canvas.height - h, barW - 2, h);
          }
        }
      }
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [audioState.isPlaying, audioState.padEnabled]);

  return (
    <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/70 p-4 flex flex-col gap-4">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Deck {audioState.activeDeck} · {audioState.concurrentStreamsCount} Active{' '}
            {audioState.concurrentStreamsCount === 1 ? 'Stream' : 'Streams'}
          </p>
          <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
            {activeTrackTitle ?? 'No Local Hymn Track Playing'}
          </p>
        </div>

        {/* Live Web Audio Spectrum */}
        <canvas
          ref={canvasRef}
          width={144}
          height={28}
          className="rounded bg-stone-100 dark:bg-stone-950 px-1 py-0.5 shrink-0"
          aria-label="Live audio spectrum"
        />
      </div>

      {/* Scrub Bar & Transport */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => audioEngine.togglePlayPause()}
            disabled={!audioState.activeTrackId}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-amber-600 text-white hover:bg-amber-500 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
            aria-label={audioState.isPlaying ? 'Pause' : 'Play'}
          >
            {audioState.isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => audioEngine.stop()}
            disabled={!audioState.activeTrackId}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
            aria-label="Stop"
          >
            <Square className="w-3.5 h-3.5" />
          </button>

          <div className="flex-1 flex items-center gap-2">
            <span className="font-mono-tabular text-xs text-stone-500 dark:text-stone-400 w-10 text-right">
              {formatTime(audioState.currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={audioState.duration || 100}
              value={audioState.currentTime}
              onChange={(e) => audioEngine.seek(Number(e.target.value))}
              disabled={!audioState.activeTrackId}
              className="flex-1 accent-amber-600 cursor-pointer"
              aria-label="Track position"
            />
            <span className="font-mono-tabular text-xs text-stone-500 dark:text-stone-400 w-10">
              {formatTime(audioState.duration)}
            </span>
          </div>
        </div>
      </div>

      {/* Concurrent Ambient Pad Stream + Master EQ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-stone-200 dark:border-stone-800">
        {/* Ambient Pad Stream C */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => audioEngine.togglePad(!audioState.padEnabled)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                audioState.padEnabled
                  ? 'bg-amber-600 text-white'
                  : 'border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <Waves className="w-3.5 h-3.5" />
              {audioState.padEnabled ? 'Ambient Pad On' : 'Start Worship Pad'}
            </button>

            <select
              value={audioState.padKey}
              onChange={(e) => audioEngine.togglePad(audioState.padEnabled, e.target.value)}
              className="rounded-md border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-2 py-1 text-xs text-stone-800 dark:text-stone-200"
              aria-label="Ambient pad key"
            >
              {PAD_KEYS.map((k) => (
                <option key={k} value={k}>
                  Key: {k}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
            <span className="w-16 shrink-0">Pad Level</span>
            <input
              type="range"
              min={0}
              max={0.5}
              step={0.02}
              value={audioState.padVolume}
              onChange={(e) => audioEngine.setPadVolume(Number(e.target.value))}
              className="flex-1 accent-amber-600 cursor-pointer"
            />
          </label>
        </div>

        {/* Master Gain & Crossfade */}
        <div className="flex flex-col gap-2">
          <label className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
            <Volume2 className="w-3.5 h-3.5 shrink-0" />
            <span className="w-14 shrink-0">Master</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={audioState.volume}
              onChange={(e) => audioEngine.setVolume(Number(e.target.value))}
              className="flex-1 accent-amber-600 cursor-pointer"
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
            <Sliders className="w-3.5 h-3.5 shrink-0" />
            <span className="w-14 shrink-0">Fade {audioState.crossfadeSec.toFixed(1)}s</span>
            <input
              type="range"
              min={0}
              max={6}
              step={0.5}
              value={audioState.crossfadeSec}
              onChange={(e) => audioEngine.setCrossfade(Number(e.target.value))}
              className="flex-1 accent-amber-600 cursor-pointer"
            />
          </label>
        </div>
      </div>
    </div>
  );
};
