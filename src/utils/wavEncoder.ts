/**
 * Downsamples Float32 PCM frames from an AudioContext sample rate to 16 kHz
 * mono Float32Array (for in-browser Whisper) and 16-bit PCM RIFF/WAVE base64.
 */

export function downsampleFramesTo16kFloat32(
  frames: Float32Array[],
  inputSampleRate: number
): {pcm16k: Float32Array; durationSec: number} | null {
  let totalSamples = 0;
  for (const frame of frames) {
    totalSamples += frame.length;
  }
  if (totalSamples === 0 || inputSampleRate <= 0) {
    return null;
  }

  const merged = new Float32Array(totalSamples);
  let offset = 0;
  for (const frame of frames) {
    merged.set(frame, offset);
    offset += frame.length;
  }

  const targetSampleRate = 16000;
  let pcmFloat: Float32Array;

  if (inputSampleRate === targetSampleRate) {
    pcmFloat = merged;
  } else {
    const ratio = inputSampleRate / targetSampleRate;
    const outLength = Math.max(1, Math.floor(merged.length / ratio));
    pcmFloat = new Float32Array(outLength);
    for (let i = 0; i < outLength; i++) {
      const start = Math.floor(i * ratio);
      const end = Math.min(merged.length, Math.floor((i + 1) * ratio));
      if (end <= start) {
        pcmFloat[i] = merged[Math.min(start, merged.length - 1)] ?? 0;
      } else {
        let sum = 0;
        for (let j = start; j < end; j++) {
          sum += merged[j];
        }
        pcmFloat[i] = sum / (end - start);
      }
    }
  }

  return {
    pcm16k: pcmFloat,
    durationSec: pcmFloat.length / targetSampleRate,
  };
}

export function encodePcm16kToWavBase64(pcmFloat: Float32Array): string {
  const targetSampleRate = 16000;
  const dataByteLength = pcmFloat.length * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, targetSampleRate, true);
  view.setUint32(28, targetSampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataByteLength, true);

  let writePos = 44;
  for (let i = 0; i < pcmFloat.length; i++) {
    const clamped = Math.max(-1, Math.min(1, pcmFloat[i]));
    const int16 = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    view.setInt16(writePos, int16, true);
    writePos += 2;
  }

  return uint8ToBase64(new Uint8Array(buffer));
}

export function encodeFramesToWav16kBase64(
  frames: Float32Array[],
  inputSampleRate: number
): {base64: string; durationSec: number} | null {
  const resampled = downsampleFramesTo16kFloat32(frames, inputSampleRate);
  if (!resampled) return null;
  return {
    base64: encodePcm16kToWavBase64(resampled.pcm16k),
    durationSec: resampled.durationSec,
  };
}

function writeAscii(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}
