import {useCallback, useEffect, useRef, useState} from 'react';
import {eventBus} from '../core/EventBus';
import {pluginManager} from '../core/PluginManager';
import {BibleLanguageCode, VoiceCommandAction, VoiceDebugEntry} from '../types/domain';

export type VoiceListenerStatus = 'idle' | 'listening' | 'restarting' | 'error';

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onstart: (() => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: {error: string; message?: string}) => void) | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: {transcript: string; confidence?: number};
    };
  };
}

function getSpeechLocale(version: BibleLanguageCode): string {
  if (version === 'de-luther' || version.startsWith('web:luther') || version.startsWith('web:schlachter') || version.startsWith('web:elberfelder')) {
    return 'de-DE';
  }
  if (version === 'nl-be' || version.startsWith('web:staten') || version.startsWith('web:canisius')) {
    return 'nl-BE';
  }
  if (
    version === 'tw-akuapem' ||
    version.startsWith('web:as') ||
    version.startsWith('web:ak') ||
    version.startsWith('web:atw')
  ) {
    return 'en-GH';
  }
  return 'en-US';
}

export function useVocalControl(
  activeVersion: BibleLanguageCode,
  parseVoice: (transcript: string, version: BibleLanguageCode) => Promise<VoiceCommandAction>,
  onAction: (action: VoiceCommandAction) => void
) {
  const [isListening, setIsListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<VoiceListenerStatus>('idle');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [lastHeardText, setLastHeardText] = useState('');
  const [lastAction, setLastAction] = useState<VoiceCommandAction | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [isSupported, setIsSupported] = useState(true);
  const [voiceLogs, setVoiceLogs] = useState<VoiceDebugEntry[]>([]);

  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const shouldRestartRef = useRef(false);
  const restartTimerRef = useRef<number | null>(null);
  const activeVersionRef = useRef(activeVersion);
  const parseVoiceRef = useRef(parseVoice);
  const onActionRef = useRef(onAction);

  activeVersionRef.current = activeVersion;
  parseVoiceRef.current = parseVoice;
  onActionRef.current = onAction;

  const speechLocale = getSpeechLocale(activeVersion);

  // Sync recognition language without tearing down an active listener
  useEffect(() => {
    if (recRef.current) {
      recRef.current.lang = speechLocale;
    }
  }, [speechLocale]);

  const appendLog = useCallback((action: VoiceCommandAction) => {
    const entry: VoiceDebugEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      transcript: action.rawTranscript,
      actionType: action.type,
      summary: action.summary,
      recognized: action.type !== 'UNKNOWN',
      confidence: action.confidence,
    };
    setVoiceLogs((prev) => [entry, ...prev].slice(0, 60));
  }, []);

  const clearVoiceLogs = useCallback(() => {
    setVoiceLogs([]);
    setLastHeardText('');
    setLastAction(null);
  }, []);

  const processTranscript = useCallback(
    async (transcript: string) => {
      const trimmed = transcript.trim();
      if (!trimmed) return;
      setLastHeardText(trimmed);
      pluginManager.runVoiceHooks(trimmed);
      eventBus.emit('voice:transcript', {transcript: trimmed, isFinal: true});
      const action = await parseVoiceRef.current(trimmed, activeVersionRef.current);
      setLastAction(action);
      appendLog(action);
      eventBus.emit('voice:command', action);
      if (action.type !== 'UNKNOWN') {
        onActionRef.current(action);
      }
    },
    [appendLog]
  );

  // Initialize SpeechRecognition once for continuous persistent listening
  useEffect(() => {
    const Win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const RecCtor = Win.SpeechRecognition || Win.webkitSpeechRecognition;
    if (!RecCtor) {
      setIsSupported(false);
      return;
    }

    const rec = new RecCtor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = getSpeechLocale(activeVersionRef.current);

    rec.onstart = () => {
      setVoiceStatus('listening');
      setIsListening(true);
      setSpeechError(null);
    };

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript || '';
        if (res.isFinal) {
          setInterimTranscript('');
          void processTranscript(text);
        } else {
          interim += text;
        }
      }
      setInterimTranscript(interim.trim());
      if (interim.trim()) {
        eventBus.emit('voice:transcript', {transcript: interim.trim(), isFinal: false});
      }
    };

    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        setSpeechError(
          'Microphone permission denied. Grant mic access in your browser or test commands in the input bar.'
        );
        shouldRestartRef.current = false;
        setIsListening(false);
        setVoiceStatus('error');
      } else if (ev.error === 'audio-capture') {
        setSpeechError('No working microphone was detected by the browser.');
        shouldRestartRef.current = false;
        setIsListening(false);
        setVoiceStatus('error');
      } else if (ev.error === 'network') {
        setSpeechError('Speech service network notice — attempting to stay active.');
      } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
        setSpeechError(`Voice listener notice: ${ev.error}`);
      }
    };

    rec.onend = () => {
      if (shouldRestartRef.current) {
        setVoiceStatus('restarting');
        if (restartTimerRef.current !== null) {
          window.clearTimeout(restartTimerRef.current);
        }
        restartTimerRef.current = window.setTimeout(() => {
          restartTimerRef.current = null;
          if (!shouldRestartRef.current || !recRef.current) return;
          try {
            recRef.current.lang = getSpeechLocale(activeVersionRef.current);
            recRef.current.start();
          } catch (err) {
            const msg = err instanceof Error ? err.message : '';
            if (msg.toLowerCase().includes('already started')) {
              setIsListening(true);
              setVoiceStatus('listening');
            } else {
              setSpeechError('Speech recognition paused by browser. Click Voice Control to resume.');
              shouldRestartRef.current = false;
              setIsListening(false);
              setVoiceStatus('error');
            }
          }
        }, 150);
      } else {
        setIsListening(false);
        setVoiceStatus('idle');
      }
    };

    recRef.current = rec;
    return () => {
      shouldRestartRef.current = false;
      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current);
        restartTimerRef.current = null;
      }
      try {
        rec.stop();
      } catch {
        // ignore
      }
      recRef.current = null;
    };
  }, [processTranscript]);

  const toggleListening = useCallback(() => {
    if (!recRef.current) {
      setSpeechError('Browser Speech Recognition is unavailable here; use the command bar or tutorial test buttons.');
      setVoiceStatus('error');
      return;
    }
    setSpeechError(null);
    if (shouldRestartRef.current || isListening) {
      shouldRestartRef.current = false;
      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current);
        restartTimerRef.current = null;
      }
      try {
        recRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      setVoiceStatus('idle');
      setInterimTranscript('');
    } else {
      try {
        shouldRestartRef.current = true;
        recRef.current.lang = getSpeechLocale(activeVersionRef.current);
        recRef.current.start();
        setIsListening(true);
        setVoiceStatus('listening');
      } catch {
        setSpeechError('Could not start microphone listener. Check browser microphone permissions.');
        shouldRestartRef.current = false;
        setIsListening(false);
        setVoiceStatus('error');
      }
    }
  }, [isListening]);

  return {
    isListening,
    voiceStatus,
    speechLocale,
    isSupported,
    interimTranscript,
    lastHeardText,
    lastAction,
    speechError,
    voiceLogs,
    clearVoiceLogs,
    toggleListening,
    submitManualCommand: processTranscript,
  };
}
