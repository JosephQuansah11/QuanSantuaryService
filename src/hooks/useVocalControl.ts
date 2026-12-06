import {useCallback, useEffect, useRef, useState} from 'react';
import {eventBus} from '../core/EventBus';
import {offlineStore} from '../core/OfflineStore';
import {pluginManager} from '../core/PluginManager';
import {
  BibleLanguageCode,
  MicrophoneDeviceOption,
  VoiceCommandAction,
  VoiceDebugEntry,
} from '../types/domain';
import {encodeFramesToWav16kBase64} from '../utils/wavEncoder';

export type VoiceListenerStatus = 'idle' | 'listening' | 'restarting' | 'error';
export type MicDetectionState =
  | 'checking'
  | 'detected'
  | 'permission-needed'
  | 'denied'
  | 'unavailable';

export type SpeechEngineStage =
  | 'idle'
  | 'starting'
  | 'listening'
  | 'audio-active'
  | 'speech-detected'
  | 'transcribing'
  | 'text-received'
  | 'error';

export type SpeechEngineMode = 'auto' | 'mic-stream' | 'browser-speech';
export type SpeechRecognitionLanguage = 'auto' | 'en-US' | 'en-GB' | 'de-DE' | 'nl-BE' | 'en-GH';

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  lang: string;
  start: () => void;
  stop: () => void;
  abort?: () => void;
  onstart: (() => void) | null;
  onaudiostart?: (() => void) | null;
  onsoundstart?: (() => void) | null;
  onspeechstart?: (() => void) | null;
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

function resolveSpeechLocale(
  setting: SpeechRecognitionLanguage,
  activeVersion: BibleLanguageCode
): string {
  if (setting !== 'auto') return setting;
  if (
    activeVersion === 'de-luther' ||
    activeVersion.startsWith('web:luther') ||
    activeVersion.startsWith('web:schlachter') ||
    activeVersion.startsWith('web:elberfelder')
  ) {
    return 'de-DE';
  }
  if (
    activeVersion === 'nl-be' ||
    activeVersion.startsWith('web:staten') ||
    activeVersion.startsWith('web:canisius')
  ) {
    return 'nl-BE';
  }
  return 'en-US';
}

const PRE_ROLL_FRAME_LIMIT = 12; // ~500ms at 48kHz / 2048 buffer
const SPEECH_START_LEVEL = 4;
const SPEECH_CONTINUE_LEVEL = 3;
const SILENCE_HANGOVER_MS = 650;
const MAX_UTTERANCE_MS = 6000;
const MIN_UTTERANCE_SEC = 0.22;

export function useVocalControl(
  activeVersion: BibleLanguageCode,
  parseVoice: (transcript: string, version: BibleLanguageCode) => Promise<VoiceCommandAction>,
  onAction: (action: VoiceCommandAction) => void,
  forcedOffline = false
) {
  const [isListening, setIsListening] = useState(false);
  const [isTestingVoice, setIsTestingVoice] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<VoiceListenerStatus>('idle');
  const [speechEngineStage, setSpeechEngineStage] = useState<SpeechEngineStage>('idle');
  const [speechEngineMode, setSpeechEngineMode] = useState<SpeechEngineMode>('auto');
  const [activeEngineLabel, setActiveEngineLabel] = useState<'mic-stream' | 'browser-speech'>(
    'mic-stream'
  );
  const [serverTranscriptionAvailable, setServerTranscriptionAvailable] = useState<boolean>(true);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [speechLangSetting, setSpeechLangSetting] = useState<SpeechRecognitionLanguage>('auto');

  const [interimTranscript, setInterimTranscript] = useState('');
  const [lastHeardText, setLastHeardText] = useState('');
  const [lastAction, setLastAction] = useState<VoiceCommandAction | null>(null);
  const [testHeardText, setTestHeardText] = useState('');
  const [testAction, setTestAction] = useState<VoiceCommandAction | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [isSupported, setIsSupported] = useState(true);
  const [voiceLogs, setVoiceLogs] = useState<VoiceDebugEntry[]>([]);

  // Microphone Hardware Detection & Live Input Metering
  const [micDetectionState, setMicDetectionState] = useState<MicDetectionState>('checking');
  const [micCount, setMicCount] = useState<number>(0);
  const [audioInputDevices, setAudioInputDevices] = useState<MicrophoneDeviceOption[]>([
    {deviceId: 'default', label: 'System Default Microphone', isDefault: true},
  ]);
  const [selectedMicId, setSelectedMicId] = useState<string>('default');
  const [micLevel, setMicLevel] = useState<number>(0);
  const [micPeakLevel, setMicPeakLevel] = useState<number>(0);

  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const shouldRestartRef = useRef(false);
  const testModeRef = useRef(false);
  const restartTimerRef = useRef<number | null>(null);
  const meterStartTimerRef = useRef<number | null>(null);
  const consecutiveErrorsRef = useRef(0);
  const latestInterimRef = useRef('');

  const activeVersionRef = useRef(activeVersion);
  const speechLangSettingRef = useRef(speechLangSetting);
  const speechEngineModeRef = useRef(speechEngineMode);
  const serverAvailableRef = useRef(serverTranscriptionAvailable);
  const forcedOfflineRef = useRef(forcedOffline);
  const parseVoiceRef = useRef(parseVoice);
  const onActionRef = useRef(onAction);
  const selectedMicIdRef = useRef(selectedMicId);

  const micStreamRef = useRef<MediaStream | null>(null);
  const meterAudioCtxRef = useRef<AudioContext | null>(null);
  const processorNodeRef = useRef<ScriptProcessorNode | null>(null);
  const meterRafRef = useRef<number | null>(null);

  // VAD & WAV Utterance Capture Refs
  const captureVadEnabledRef = useRef(false);
  const preRollFramesRef = useRef<Float32Array[]>([]);
  const utteranceFramesRef = useRef<Float32Array[]>([]);
  const recentSpeechFramesRef = useRef<Float32Array[]>([]);
  const isSpeakingUtteranceRef = useRef(false);
  const utteranceStartAtRef = useRef(0);
  const lastVoiceAtRef = useRef(0);
  const utterancePeakRef = useRef(0);
  const pendingTranscribesRef = useRef(0);

  activeVersionRef.current = activeVersion;
  speechLangSettingRef.current = speechLangSetting;
  speechEngineModeRef.current = speechEngineMode;
  serverAvailableRef.current = serverTranscriptionAvailable;
  forcedOfflineRef.current = forcedOffline;
  parseVoiceRef.current = parseVoice;
  onActionRef.current = onAction;
  selectedMicIdRef.current = selectedMicId;

  const speechLocale = resolveSpeechLocale(speechLangSetting, activeVersion);

  const resolveEffectiveEngine = useCallback((): 'mic-stream' | 'browser-speech' => {
    const mode = speechEngineModeRef.current;
    if (mode === 'browser-speech') return 'browser-speech';
    if (mode === 'mic-stream') return 'mic-stream';
    const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
    if (serverAvailableRef.current && !forcedOfflineRef.current && isOnline) {
      return 'mic-stream';
    }
    return 'browser-speech';
  }, []);

  useEffect(() => {
    if (recRef.current) {
      recRef.current.lang = speechLocale;
    }
  }, [speechLocale]);

  // Check server transcription readiness on mount
  useEffect(() => {
    let cancelled = false;
    fetch('/api/voice-health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: {serverTranscriptionAvailable?: boolean} | null) => {
        if (!cancelled && data && typeof data.serverTranscriptionAvailable === 'boolean') {
          setServerTranscriptionAvailable(data.serverTranscriptionAvailable);
          serverAvailableRef.current = data.serverTranscriptionAvailable;
        }
      })
      .catch(() => {
        if (!cancelled) {
          setServerTranscriptionAvailable(false);
          serverAvailableRef.current = false;
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const enumerateMicrophones = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) {
      setMicDetectionState('unavailable');
      setMicCount(0);
      return;
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs = devices.filter((d) => d.kind === 'audioinput');
      if (inputs.length === 0) {
        setMicDetectionState('unavailable');
        setMicCount(0);
        return;
      }

      const hasNamedMic = inputs.some((d) => Boolean(d.label?.trim()));
      const mapped: MicrophoneDeviceOption[] = inputs.map((d, idx) => ({
        deviceId: d.deviceId || `mic-${idx}`,
        label:
          d.label?.trim() ||
          (d.deviceId === 'default' ? 'System Default Microphone' : `Microphone ${idx + 1}`),
        isDefault: d.deviceId === 'default' || idx === 0,
      }));
      setAudioInputDevices(mapped);
      setMicCount(mapped.length);

      if (hasNamedMic) {
        setMicDetectionState('detected');
        return;
      }

      if (navigator.permissions?.query) {
        try {
          const perm = await navigator.permissions.query({
            name: 'microphone' as PermissionName,
          });
          if (perm.state === 'denied') {
            setMicDetectionState('denied');
            return;
          }
          if (perm.state === 'granted') {
            setMicDetectionState('detected');
            return;
          }
        } catch {
          // Ignore unsupported permissions query
        }
      }
      setMicDetectionState('permission-needed');
    } catch {
      setMicDetectionState('unavailable');
    }
  }, []);

  useEffect(() => {
    void offlineStore.getSetting<string>('selectedMicId').then((saved) => {
      if (saved) setSelectedMicId(saved);
    });
    void offlineStore.getSetting<SpeechRecognitionLanguage>('speechLangSetting').then((saved) => {
      if (saved) setSpeechLangSetting(saved);
    });
    void offlineStore.getSetting<SpeechEngineMode>('speechEngineMode').then((saved) => {
      if (saved) setSpeechEngineMode(saved);
    });
    void enumerateMicrophones();
    const md = navigator.mediaDevices;
    if (md?.addEventListener) {
      const onDeviceChange = () => void enumerateMicrophones();
      md.addEventListener('devicechange', onDeviceChange);
      return () => md.removeEventListener('devicechange', onDeviceChange);
    }
    return undefined;
  }, [enumerateMicrophones]);

  const appendLog = useCallback((action: VoiceCommandAction) => {
    const entry: VoiceDebugEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      transcript: action.rawTranscript,
      actionType: action.type,
      summary: testModeRef.current ? `[Test] ${action.summary}` : action.summary,
      recognized: action.type !== 'UNKNOWN',
      confidence: action.confidence,
    };
    setVoiceLogs((prev) => [entry, ...prev].slice(0, 60));
  }, []);

  const clearVoiceLogs = useCallback(() => {
    setVoiceLogs([]);
    setLastHeardText('');
    setLastAction(null);
    setTestHeardText('');
    setTestAction(null);
  }, []);

  const processTranscript = useCallback(
    async (transcript: string) => {
      const trimmed = transcript.trim();
      if (!trimmed) return;
      setLastHeardText(trimmed);
      setInterimTranscript('');
      pluginManager.runVoiceHooks(trimmed);
      eventBus.emit('voice:transcript', {transcript: trimmed, isFinal: true});
      const action = await parseVoiceRef.current(trimmed, activeVersionRef.current);
      setLastAction(action);
      appendLog(action);
      eventBus.emit('voice:command', action);

      if (testModeRef.current) {
        setTestHeardText(trimmed);
        setTestAction(action);
        return;
      }

      if (action.type !== 'UNKNOWN') {
        onActionRef.current(action);
      }
    },
    [appendLog]
  );

  const submitDryRunCommand = useCallback(async (transcript: string) => {
    const trimmed = transcript.trim();
    if (!trimmed) return;
    const action = await parseVoiceRef.current(trimmed, activeVersionRef.current);
    setTestHeardText(trimmed);
    setTestAction(action);
    const entry: VoiceDebugEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      transcript: trimmed,
      actionType: action.type,
      summary: `[Test] ${action.summary}`,
      recognized: action.type !== 'UNKNOWN',
      confidence: action.confidence,
    };
    setVoiceLogs((prev) => [entry, ...prev].slice(0, 60));
  }, []);

  const transcribeCapturedFrames = useCallback(
    async (frames: Float32Array[], sampleRate: number, peakAmp: number) => {
      if (frames.length === 0 || peakAmp < 0.01) return;
      const encoded = encodeFramesToWav16kBase64(frames, sampleRate);
      if (!encoded || encoded.durationSec < MIN_UTTERANCE_SEC) return;

      pendingTranscribesRef.current += 1;
      setIsTranscribing(true);
      setSpeechEngineStage('transcribing');
      setInterimTranscript('Transcribing spoken audio...');

      try {
        const resp = await fetch('/api/transcribe-voice', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            audioBase64: encoded.base64,
            mimeType: 'audio/wav',
            language: resolveSpeechLocale(speechLangSettingRef.current, activeVersionRef.current),
          }),
        });

        const payload = (await resp.json().catch(() => ({}))) as {
          transcript?: string;
          error?: string;
        };

        if (!resp.ok) {
          const errMsg = payload.error || `Transcription request failed (${resp.status})`;
          setSpeechError(errMsg);
          setSpeechEngineStage('error');
          if (resp.status === 503) {
            setServerTranscriptionAvailable(false);
            serverAvailableRef.current = false;
          }
          setInterimTranscript('');
          return;
        }

        const text = (payload.transcript || '').trim();
        if (text) {
          setSpeechError(null);
          setSpeechEngineStage('text-received');
          await processTranscript(text);
        } else {
          setInterimTranscript('');
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Network error while transcribing microphone audio.';
        setSpeechError(msg);
        setSpeechEngineStage('error');
        setInterimTranscript('');
      } finally {
        pendingTranscribesRef.current = Math.max(0, pendingTranscribesRef.current - 1);
        if (pendingTranscribesRef.current === 0) {
          setIsTranscribing(false);
          if (shouldRestartRef.current || testModeRef.current) {
            setSpeechEngineStage((prev) =>
              prev === 'error' || prev === 'text-received' ? prev : 'audio-active'
            );
          }
        }
      }
    },
    [processTranscript]
  );

  const flushUtteranceIfActive = useCallback(
    (forceFlush = false) => {
      const ctx = meterAudioCtxRef.current;
      const sampleRate = ctx?.sampleRate ?? 48000;

      if (isSpeakingUtteranceRef.current && utteranceFramesRef.current.length > 0) {
        const frames = utteranceFramesRef.current;
        const peak = utterancePeakRef.current;
        utteranceFramesRef.current = [];
        isSpeakingUtteranceRef.current = false;
        utterancePeakRef.current = 0;
        void transcribeCapturedFrames(frames, sampleRate, peak);
        return;
      }

      if (forceFlush && recentSpeechFramesRef.current.length > 0) {
        const frames = recentSpeechFramesRef.current;
        recentSpeechFramesRef.current = [];
        void transcribeCapturedFrames(frames, sampleRate, 0.1);
      }
    },
    [transcribeCapturedFrames]
  );

  const stopMicHardwareStream = useCallback(
    (flushActive = false) => {
      if (meterStartTimerRef.current !== null) {
        window.clearTimeout(meterStartTimerRef.current);
        meterStartTimerRef.current = null;
      }
      if (flushActive && captureVadEnabledRef.current) {
        flushUtteranceIfActive(false);
      }
      captureVadEnabledRef.current = false;
      isSpeakingUtteranceRef.current = false;
      preRollFramesRef.current = [];
      utteranceFramesRef.current = [];
      recentSpeechFramesRef.current = [];
      utterancePeakRef.current = 0;

      if (meterRafRef.current !== null) {
        cancelAnimationFrame(meterRafRef.current);
        meterRafRef.current = null;
      }
      if (processorNodeRef.current) {
        processorNodeRef.current.onaudioprocess = null;
        try {
          processorNodeRef.current.disconnect();
        } catch {
          // ignore
        }
        processorNodeRef.current = null;
      }
      if (meterAudioCtxRef.current) {
        void meterAudioCtxRef.current.close().catch(() => undefined);
        meterAudioCtxRef.current = null;
      }
      if (micStreamRef.current) {
        for (const track of micStreamRef.current.getTracks()) {
          track.stop();
        }
        micStreamRef.current = null;
      }
      setMicLevel(0);
    },
    [flushUtteranceIfActive]
  );

  const acquireMicHardwareStream = useCallback(
    async (deviceId: string, enableVadCapture: boolean): Promise<boolean> => {
      stopMicHardwareStream(false);
      captureVadEnabledRef.current = enableVadCapture;

      if (!navigator.mediaDevices?.getUserMedia) {
        setMicDetectionState('unavailable');
        setSpeechError('Microphone capture is unavailable in this browser.');
        return false;
      }

      try {
        const audioConstraint: MediaTrackConstraints = {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          ...(deviceId && deviceId !== 'default' ? {deviceId: {ideal: deviceId}} : {}),
        };

        const stream = await navigator.mediaDevices.getUserMedia({audio: audioConstraint});
        if (!shouldRestartRef.current && !testModeRef.current) {
          for (const t of stream.getTracks()) t.stop();
          return false;
        }
        micStreamRef.current = stream;
        setMicDetectionState('detected');
        void enumerateMicrophones();

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
        if (!AudioCtx) {
          return true;
        }

        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => undefined);
        }
        meterAudioCtxRef.current = ctx;

        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);

        if (enableVadCapture && typeof ctx.createScriptProcessor === 'function') {
          const processor = ctx.createScriptProcessor(2048, 1, 1);
          const silentGain = ctx.createGain();
          silentGain.gain.value = 0;

          processor.onaudioprocess = (ev: AudioProcessingEvent) => {
            if (!captureVadEnabledRef.current) return;
            const input = ev.inputBuffer.getChannelData(0);
            let sum = 0;
            let peak = 0;
            for (let i = 0; i < input.length; i++) {
              const s = input[i];
              sum += s * s;
              const abs = s < 0 ? -s : s;
              if (abs > peak) peak = abs;
            }
            const rms = Math.sqrt(sum / input.length);
            const lvl = Math.min(100, Math.round(rms * 320));
            const now = performance.now();
            const frameCopy = new Float32Array(input);

            // Rolling buffer of recent ~2s audio for manual instant-transcribe button
            recentSpeechFramesRef.current.push(frameCopy);
            if (recentSpeechFramesRef.current.length > 50) {
              recentSpeechFramesRef.current.shift();
            }

            if (!isSpeakingUtteranceRef.current) {
              preRollFramesRef.current.push(frameCopy);
              if (preRollFramesRef.current.length > PRE_ROLL_FRAME_LIMIT) {
                preRollFramesRef.current.shift();
              }

              if (lvl >= SPEECH_START_LEVEL) {
                isSpeakingUtteranceRef.current = true;
                utteranceStartAtRef.current = now;
                lastVoiceAtRef.current = now;
                utterancePeakRef.current = peak;
                utteranceFramesRef.current = [...preRollFramesRef.current, frameCopy];
                preRollFramesRef.current = [];
                setSpeechEngineStage('speech-detected');
                if (pendingTranscribesRef.current === 0) {
                  setInterimTranscript('Hearing voice — speak command & pause...');
                }
              }
            } else {
              utteranceFramesRef.current.push(frameCopy);
              if (peak > utterancePeakRef.current) {
                utterancePeakRef.current = peak;
              }
              if (lvl >= SPEECH_CONTINUE_LEVEL) {
                lastVoiceAtRef.current = now;
              }

              const silentDuration = now - lastVoiceAtRef.current;
              const totalDuration = now - utteranceStartAtRef.current;

              if (silentDuration >= SILENCE_HANGOVER_MS || totalDuration >= MAX_UTTERANCE_MS) {
                const frames = utteranceFramesRef.current;
                const capturedPeak = utterancePeakRef.current;
                utteranceFramesRef.current = [];
                isSpeakingUtteranceRef.current = false;
                utterancePeakRef.current = 0;
                void transcribeCapturedFrames(frames, ctx.sampleRate, capturedPeak);
              }
            }
          };

          src.connect(processor);
          processor.connect(silentGain);
          silentGain.connect(ctx.destination);
          processorNodeRef.current = processor;
        }

        if (enableVadCapture) {
          setVoiceStatus('listening');
          setSpeechEngineStage('audio-active');
        }

        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (!meterAudioCtxRef.current) return;
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) {
            const v = (data[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / data.length);
          const lvl = Math.min(100, Math.round(rms * 320));
          setMicLevel(lvl);
          setMicPeakLevel((prev) => (lvl > prev ? lvl : prev));
          meterRafRef.current = requestAnimationFrame(tick);
        };
        meterRafRef.current = requestAnimationFrame(tick);
        return true;
      } catch (err) {
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'SecurityError') {
          setMicDetectionState('denied');
          setSpeechError('Microphone permission blocked. Allow mic access in your browser.');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setMicDetectionState('unavailable');
          setSpeechError('Selected microphone is not connected or unavailable.');
        } else {
          setSpeechError('Could not open the selected microphone audio stream.');
        }
        if (enableVadCapture) {
          setVoiceStatus('error');
          setSpeechEngineStage('error');
        }
        return false;
      }
    },
    [enumerateMicrophones, stopMicHardwareStream, transcribeCapturedFrames]
  );

  const buildRecognizer = useCallback((): SpeechRecognitionInstance | null => {
    const Win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const RecCtor = Win.SpeechRecognition || Win.webkitSpeechRecognition;
    if (!RecCtor) return null;

    const rec = new RecCtor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.lang = resolveSpeechLocale(speechLangSettingRef.current, activeVersionRef.current);

    rec.onstart = () => {
      setVoiceStatus('listening');
      setSpeechEngineStage('listening');
      if (testModeRef.current) {
        setIsTestingVoice(true);
        setIsListening(false);
      } else {
        setIsListening(true);
        setIsTestingVoice(false);
      }
    };

    rec.onaudiostart = () => {
      setSpeechEngineStage('audio-active');
    };

    rec.onspeechstart = () => {
      setSpeechEngineStage('speech-detected');
    };

    rec.onresult = (event) => {
      consecutiveErrorsRef.current = 0;
      setSpeechError(null);
      setSpeechEngineStage('text-received');

      let interimCombined = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript || '';
        if (res.isFinal) {
          latestInterimRef.current = '';
          setInterimTranscript('');
          void processTranscript(text);
        } else {
          interimCombined += text;
        }
      }

      const trimmedInterim = interimCombined.trim();
      latestInterimRef.current = trimmedInterim;
      setInterimTranscript(trimmedInterim);
      if (trimmedInterim) {
        if (testModeRef.current) {
          setTestHeardText(trimmedInterim);
        }
        eventBus.emit('voice:transcript', {transcript: trimmedInterim, isFinal: false});
      }
    };

    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        setSpeechError(
          ev.error === 'service-not-allowed'
            ? 'Browser speech recognition service is blocked in this frame. Switch Speech Engine to "Mic Stream" to transcribe directly from your mic.'
            : 'Microphone permission denied. Grant mic access in your browser.'
        );
        setMicDetectionState('denied');
        shouldRestartRef.current = false;
        setSpeechEngineStage('error');
        setVoiceStatus('error');
      } else if (ev.error === 'audio-capture') {
        stopMicHardwareStream(false);
        consecutiveErrorsRef.current += 1;
        if (consecutiveErrorsRef.current >= 2) {
          setSpeechError(
            'Browser Speech API hit "audio-capture". Switch Engine to "Mic Stream" or check system mic.'
          );
          shouldRestartRef.current = false;
          setSpeechEngineStage('error');
          setVoiceStatus('error');
        }
      } else if (ev.error === 'network') {
        consecutiveErrorsRef.current += 1;
        setSpeechError(
          'Browser Speech-to-Text network error. Switch Engine to "Mic Stream" for reliable transcription.'
        );
        if (consecutiveErrorsRef.current >= 2) {
          shouldRestartRef.current = false;
          setSpeechEngineStage('error');
          setVoiceStatus('error');
        }
      } else if (ev.error === 'language-not-supported') {
        consecutiveErrorsRef.current += 1;
        setSpeechError(`Speech language "${rec.lang}" is unsupported. Switching to English (US).`);
        rec.lang = 'en-US';
      } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
        setSpeechError(`Voice listener notice: ${ev.error}`);
      }
    };

    rec.onend = () => {
      if (latestInterimRef.current) {
        const trailing = latestInterimRef.current;
        latestInterimRef.current = '';
        setInterimTranscript('');
        void processTranscript(trailing);
      }

      if (shouldRestartRef.current && activeEngineLabel === 'browser-speech') {
        setVoiceStatus('restarting');
        if (restartTimerRef.current !== null) {
          window.clearTimeout(restartTimerRef.current);
        }
        restartTimerRef.current = window.setTimeout(() => {
          restartTimerRef.current = null;
          if (!shouldRestartRef.current || !recRef.current) return;
          try {
            recRef.current.lang = resolveSpeechLocale(
              speechLangSettingRef.current,
              activeVersionRef.current
            );
            recRef.current.start();
          } catch (err) {
            const msg = err instanceof Error ? err.message : '';
            if (msg.toLowerCase().includes('already started')) {
              setVoiceStatus('listening');
              if (testModeRef.current) setIsTestingVoice(true);
              else setIsListening(true);
            } else {
              setSpeechError('Browser Speech Recognition paused. Use Mic Stream engine for uninterrupted transcription.');
              shouldRestartRef.current = false;
              setIsListening(false);
              setIsTestingVoice(false);
              setVoiceStatus('error');
              setSpeechEngineStage('error');
            }
          }
        }, 200);
      }
    };

    return rec;
  }, [activeEngineLabel, processTranscript, stopMicHardwareStream]);

  useEffect(() => {
    const rec = buildRecognizer();
    if (!rec) {
      setIsSupported(false);
      return;
    }
    recRef.current = rec;
    return () => {
      shouldRestartRef.current = false;
      testModeRef.current = false;
      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current);
        restartTimerRef.current = null;
      }
      try {
        rec.stop();
      } catch {
        // ignore
      }
      stopMicHardwareStream(false);
      recRef.current = null;
    };
  }, [buildRecognizer, stopMicHardwareStream]);

  const stopAllCapture = useCallback(() => {
    shouldRestartRef.current = false;
    const wasVadCapture = captureVadEnabledRef.current;
    stopMicHardwareStream(wasVadCapture);
    testModeRef.current = false;
    latestInterimRef.current = '';
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (recRef.current) {
      try {
        recRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
    setIsTestingVoice(false);
    setVoiceStatus('idle');
    setSpeechEngineStage('idle');
    if (pendingTranscribesRef.current === 0) {
      setInterimTranscript('');
    }
  }, [stopMicHardwareStream]);

  const startCapture = useCallback(
    (isTest: boolean) => {
      setSpeechError(null);
      consecutiveErrorsRef.current = 0;
      latestInterimRef.current = '';
      setInterimTranscript('');
      setMicPeakLevel(0);
      testModeRef.current = isTest;
      shouldRestartRef.current = true;
      setSpeechEngineStage('starting');

      if (isTest) {
        setTestHeardText('');
        setTestAction(null);
        setIsTestingVoice(true);
        setIsListening(false);
      } else {
        setIsListening(true);
        setIsTestingVoice(false);
      }

      const effective = resolveEffectiveEngine();
      setActiveEngineLabel(effective);

      if (effective === 'mic-stream') {
        // Ensure Web Speech is stopped so there is zero audio capture contention
        if (recRef.current) {
          try {
            recRef.current.stop();
          } catch {
            // ignore
          }
        }
        setVoiceStatus('listening');
        void acquireMicHardwareStream(selectedMicIdRef.current, true);
        return;
      }

      // Browser Speech Recognition fallback mode (offline / forced browser-speech)
      const rec = recRef.current;
      if (rec) {
        try {
          rec.lang = resolveSpeechLocale(speechLangSettingRef.current, activeVersionRef.current);
          setVoiceStatus('listening');
          rec.start();
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (!msg.toLowerCase().includes('already started')) {
            setSpeechError('Could not start Browser Speech Recognition.');
            setVoiceStatus('error');
            setSpeechEngineStage('error');
          }
        }
      } else {
        setSpeechError(
          'Browser Speech Recognition is unavailable in this browser. Switch Speech Engine to "Mic Stream".'
        );
        setVoiceStatus('error');
        setSpeechEngineStage('error');
      }

      if (meterStartTimerRef.current !== null) {
        window.clearTimeout(meterStartTimerRef.current);
      }
      meterStartTimerRef.current = window.setTimeout(() => {
        meterStartTimerRef.current = null;
        if (shouldRestartRef.current || testModeRef.current) {
          void acquireMicHardwareStream(selectedMicIdRef.current, false);
        }
      }, 180);
    },
    [acquireMicHardwareStream, resolveEffectiveEngine]
  );

  const toggleListening = useCallback(() => {
    if (shouldRestartRef.current && !testModeRef.current) {
      stopAllCapture();
      return;
    }
    if (testModeRef.current) {
      testModeRef.current = false;
      setIsTestingVoice(false);
      setIsListening(true);
      return;
    }
    startCapture(false);
  }, [startCapture, stopAllCapture]);

  const toggleVoiceTest = useCallback(() => {
    if (isTestingVoice) {
      stopAllCapture();
      return;
    }
    if (shouldRestartRef.current && !testModeRef.current) {
      testModeRef.current = true;
      setIsListening(false);
      setIsTestingVoice(true);
      return;
    }
    startCapture(true);
  }, [isTestingVoice, startCapture, stopAllCapture]);

  const transcribeNow = useCallback(() => {
    if (!captureVadEnabledRef.current) return;
    flushUtteranceIfActive(true);
  }, [flushUtteranceIfActive]);

  const selectMicDevice = useCallback(
    async (deviceId: string) => {
      setSelectedMicId(deviceId);
      selectedMicIdRef.current = deviceId;
      void offlineStore.setSetting('selectedMicId', deviceId);

      if (shouldRestartRef.current || isTestingVoice) {
        await acquireMicHardwareStream(deviceId, activeEngineLabel === 'mic-stream');
      }
    },
    [acquireMicHardwareStream, activeEngineLabel, isTestingVoice]
  );

  const changeSpeechLangSetting = useCallback((lang: SpeechRecognitionLanguage) => {
    setSpeechLangSetting(lang);
    speechLangSettingRef.current = lang;
    void offlineStore.setSetting('speechLangSetting', lang);
    if (recRef.current) {
      recRef.current.lang = resolveSpeechLocale(lang, activeVersionRef.current);
    }
  }, []);

  const changeSpeechEngineMode = useCallback(
    (mode: SpeechEngineMode) => {
      setSpeechEngineMode(mode);
      speechEngineModeRef.current = mode;
      void offlineStore.setSetting('speechEngineMode', mode);
      if (shouldRestartRef.current || testModeRef.current) {
        const wasTest = testModeRef.current;
        stopAllCapture();
        window.setTimeout(() => {
          startCapture(wasTest);
        }, 60);
      }
    },
    [startCapture, stopAllCapture]
  );

  const refreshMicrophones = useCallback(async () => {
    setMicDetectionState('checking');
    if (!navigator.mediaDevices?.getUserMedia) {
      await enumerateMicrophones();
      return;
    }
    if (!micStreamRef.current) {
      try {
        const temp = await navigator.mediaDevices.getUserMedia({audio: true});
        for (const t of temp.getTracks()) t.stop();
        setMicDetectionState('detected');
      } catch (err) {
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'SecurityError') {
          setMicDetectionState('denied');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setMicDetectionState('unavailable');
        }
      }
    }
    await enumerateMicrophones();
  }, [enumerateMicrophones]);

  return {
    isListening,
    isTestingVoice,
    voiceStatus,
    speechEngineStage,
    speechEngineMode,
    activeEngineLabel,
    changeSpeechEngineMode,
    serverTranscriptionAvailable,
    isTranscribing,
    speechLocale,
    speechLangSetting,
    changeSpeechLangSetting,
    isSupported,
    interimTranscript,
    lastHeardText,
    lastAction,
    testHeardText,
    testAction,
    speechError,
    voiceLogs,
    clearVoiceLogs,
    toggleListening,
    toggleVoiceTest,
    transcribeNow,
    stopVoiceTest: stopAllCapture,
    submitManualCommand: processTranscript,
    submitDryRunCommand,
    micDetectionState,
    micCount,
    audioInputDevices,
    selectedMicId,
    selectMicDevice,
    refreshMicrophones,
    micLevel,
    micPeakLevel,
  };
}
