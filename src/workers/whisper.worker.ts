import {env, pipeline, type AutomaticSpeechRecognitionPipeline} from '@huggingface/transformers';

env.allowLocalModels = false;
env.useBrowserCache = true;

type WorkerInbound =
  | {type: 'LOAD'}
  | {type: 'TRANSCRIBE'; id: number; pcm16k: Float32Array; language: string};

const MODEL_ID = 'onnx-community/whisper-tiny';
const FALLBACK_MODEL_ID = 'Xenova/whisper-tiny';

let pipelinePromise: Promise<AutomaticSpeechRecognitionPipeline> | null = null;

function mapWhisperLanguage(locale: string): string {
  const lower = locale.toLowerCase();
  if (lower.startsWith('de')) return 'german';
  if (lower.startsWith('nl')) return 'dutch';
  return 'english';
}

function cleanWhisperTranscript(raw: string): string {
  const stripped = raw
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped || stripped === '.' || stripped === '...') {
    return '';
  }
  return stripped;
}

async function getTranscriber(): Promise<AutomaticSpeechRecognitionPipeline> {
  if (!pipelinePromise) {
    pipelinePromise = (async () => {
      const onProgress = (info: {status?: string; progress?: number; file?: string}) => {
        self.postMessage({
          type: 'PROGRESS',
          status: info.status ?? 'loading',
          progress: typeof info.progress === 'number' ? Math.round(info.progress) : undefined,
          file: info.file,
        });
      };

      const createPipeline = pipeline as unknown as (
        task: string,
        model: string,
        options: Record<string, unknown>
      ) => Promise<AutomaticSpeechRecognitionPipeline>;

      try {
        const instance = await createPipeline('automatic-speech-recognition', MODEL_ID, {
          device: 'wasm',
          dtype: 'q8',
          progress_callback: onProgress,
        });
        self.postMessage({type: 'READY'});
        return instance;
      } catch {
        const instance = await createPipeline('automatic-speech-recognition', FALLBACK_MODEL_ID, {
          device: 'wasm',
          dtype: 'q8',
          progress_callback: onProgress,
        });
        self.postMessage({type: 'READY'});
        return instance;
      }
    })().catch((err) => {
      pipelinePromise = null;
      throw err;
    });
  }
  return pipelinePromise;
}

self.onmessage = async (event: MessageEvent<WorkerInbound>) => {
  const msg = event.data;

  if (msg.type === 'LOAD') {
    try {
      await getTranscriber();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to load offline Whisper model.';
      self.postMessage({type: 'ERROR', error: message});
    }
    return;
  }

  if (msg.type === 'TRANSCRIBE') {
    try {
      const transcriber = await getTranscriber();
      const result = await transcriber(msg.pcm16k, {
        language: mapWhisperLanguage(msg.language),
        task: 'transcribe',
      });
      const rawText = Array.isArray(result)
        ? result.map((r) => r.text ?? '').join(' ')
        : (result.text ?? '');
      const transcript = cleanWhisperTranscript(rawText);
      self.postMessage({type: 'RESULT', id: msg.id, transcript});
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Local Whisper transcription failed.';
      self.postMessage({type: 'ERROR', id: msg.id, error: message});
    }
  }
};
