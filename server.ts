import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const aiBeta = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const aiV1 = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/webm',
  'audio/ogg',
  'audio/mp3',
  'audio/mpeg',
  'audio/mp4',
]);

interface TranscribeRequestBody {
  audioBase64?: unknown;
  mimeType?: unknown;
  language?: unknown;
}

function cleanTranscriptOutput(raw: string | undefined): string {
  if (!raw) return '';
  let cleaned = raw.trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  const lower = cleaned.toLowerCase();
  if (
    !cleaned ||
    lower === '[silence]' ||
    lower === '(silence)' ||
    lower === '[no speech]' ||
    lower === '(no speech)' ||
    lower === '[inaudible]' ||
    lower === '(inaudible)' ||
    lower === '[blank_audio]'
  ) {
    return '';
  }
  return cleaned;
}

async function createApp() {
  const app = express();
  app.use(express.json({limit: '12mb'}));

  app.get('/api/voice-health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      serverTranscriptionAvailable: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/transcribe-voice', async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'Server transcription is not configured with GEMINI_API_KEY.',
        });
        return;
      }

      const body = (req.body ?? {}) as TranscribeRequestBody;
      if (typeof body.audioBase64 !== 'string' || body.audioBase64.length === 0) {
        res.status(400).json({error: 'Missing audioBase64 payload.'});
        return;
      }
      if (body.audioBase64.length > 10 * 1024 * 1024) {
        res.status(413).json({error: 'Audio clip too large to transcribe.'});
        return;
      }

      const rawMime = typeof body.mimeType === 'string' ? body.mimeType.split(';')[0].trim().toLowerCase() : 'audio/wav';
      const mimeType = ALLOWED_AUDIO_MIME_TYPES.has(rawMime) ? rawMime : 'audio/wav';
      const languageHint = typeof body.language === 'string' ? body.language.slice(0, 32) : 'en-US';

      const prompt = [
        `Transcribe the spoken words in this microphone recording accurately (${languageHint} context, plus Akan/Twi Bible names like Yohane, Dwom, Genesis, Asante Twi, Akuapem Twi, German, Dutch, and SDA Hymn numbers).`,
        'Output ONLY the exact words spoken, preserving numbers and verse references cleanly (e.g. "John 3:16" or "SDA Hymn 530").',
        'If there is only silence, breathing, or background noise with no clear spoken words, output nothing.',
      ].join(' ');

      const contents = {
        parts: [
          {
            inlineData: {
              mimeType,
              data: body.audioBase64,
            },
          },
          {text: prompt},
        ],
      };

      const candidates: Array<{client: GoogleGenAI; model: string}> = [
        {client: aiBeta, model: 'gemini-3.5-transcribe'},
        {client: aiBeta, model: 'gemini-4-hydrogen'},
        {client: aiBeta, model: 'gemini-3.1-flash-lite'},
        {client: aiV1, model: 'gemini-4-hydrogen'},
      ];

      let responseText: string | undefined;
      let lastError: unknown = null;

      for (const candidate of candidates) {
        try {
          const response = await candidate.client.models.generateContent({
            model: candidate.model,
            contents,
          });
          responseText = response.text;
          lastError = null;
          break;
        } catch (err) {
          lastError = err;
          const msg = err instanceof Error ? err.message : String(err);
          const canFallback =
            msg.includes('404') ||
            msg.includes('NOT_FOUND') ||
            msg.includes('429') ||
            msg.includes('RESOURCE_EXHAUSTED');
          if (!canFallback) {
            throw err;
          }
        }
      }

      if (lastError) {
        throw lastError;
      }

      const transcript = cleanTranscriptOutput(responseText);
      res.json({transcript});
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to transcribe microphone audio.';
      console.error('[voice-transcribe]', message);
      res.status(500).json({error: message});
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    app.get('/@vite/client', async (req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest(req.originalUrl);
        if (result?.code) {
          const patched = result.code
            .replace(
              'transport.connect(createHMRHandler(handleMessage));',
              '/* HMR WebSocket disabled */'
            )
            .replace(
              'else throw new SendBeforeConnectError("send was called before connect");',
              'else return;'
            );
          res.type('application/javascript').send(patched);
          return;
        }
      } catch {
        // Fallback to standard vite middleware if transform fails
      }
      next();
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Sanctuary Presenter server running on http://0.0.0.0:${port}`);
  });
}

void createApp();
