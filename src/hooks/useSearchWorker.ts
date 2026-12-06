import {useCallback, useEffect, useRef, useState} from 'react';
import {
  BibleBook,
  BibleLanguageCode,
  BibleVerse,
  Hymn,
  VoiceCommandAction,
} from '../types/domain';

export function useSearchWorker(hymns: Hymn[], verses: BibleVerse[], books: BibleBook[]) {
  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(1);
  const pendingRef = useRef(new Map<number, (data: unknown) => void>());
  const [workerReady, setWorkerReady] = useState(false);

  useEffect(() => {
    const worker = new Worker(new URL('../workers/searchIndex.worker.ts', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;

    worker.onmessage = (e: MessageEvent) => {
      const msg = e.data;
      if (msg.type === 'INDEX_READY') {
        setWorkerReady(true);
        return;
      }
      const resolver = pendingRef.current.get(msg.requestId);
      if (resolver) {
        pendingRef.current.delete(msg.requestId);
        resolver(msg);
      }
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!workerRef.current) return;
    workerRef.current.postMessage({
      type: 'INIT_INDEX',
      payload: {hymns, verses, books},
    });
  }, [hymns, verses, books]);

  const searchHymns = useCallback((query: string): Promise<number[]> => {
    return new Promise((resolve) => {
      if (!workerRef.current) {
        resolve([]);
        return;
      }
      const requestId = reqIdRef.current++;
      pendingRef.current.set(requestId, (msg) => {
        resolve((msg as {numbers: number[]}).numbers);
      });
      workerRef.current.postMessage({type: 'SEARCH_HYMNS', requestId, query});
    });
  }, []);

  const searchBible = useCallback(
    (query: string, version: BibleLanguageCode): Promise<string[]> => {
      return new Promise((resolve) => {
        if (!workerRef.current) {
          resolve([]);
          return;
        }
        const requestId = reqIdRef.current++;
        pendingRef.current.set(requestId, (msg) => {
          resolve((msg as {ids: string[]}).ids);
        });
        workerRef.current.postMessage({type: 'SEARCH_BIBLE', requestId, query, version});
      });
    },
    []
  );

  const parseVoice = useCallback(
    (transcript: string, activeVersion: BibleLanguageCode): Promise<VoiceCommandAction> => {
      return new Promise((resolve) => {
        if (!workerRef.current) {
          resolve({
            type: 'UNKNOWN',
            rawTranscript: transcript,
            confidence: 0,
            summary: 'Worker initializing',
          });
          return;
        }
        const requestId = reqIdRef.current++;
        pendingRef.current.set(requestId, (msg) => {
          resolve((msg as {action: VoiceCommandAction}).action);
        });
        workerRef.current.postMessage({
          type: 'PARSE_VOICE_COMMAND',
          requestId,
          transcript,
          activeVersion,
        });
      });
    },
    []
  );

  return {workerReady, searchHymns, searchBible, parseVoice};
}
