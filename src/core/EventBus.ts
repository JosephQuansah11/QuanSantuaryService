import {
  AudioPlaybackState,
  PresentationSlide,
  StageTheme,
  VoiceCommandAction,
} from '../types/domain';

export interface AppEventMap {
  'presentation:changed': PresentationSlide;
  'audio:state': AudioPlaybackState;
  'theme:changed': StageTheme;
  'voice:command': VoiceCommandAction;
  'voice:transcript': {transcript: string; isFinal: boolean};
  'offline:changed': {offlineMode: boolean};
  'library:synced': {trackCount: number};
  'stage:lowerThird': {text: string | null};
  'plugin:toggled': {id: string; enabled: boolean};
}

type Listener<T> = (payload: T) => void;

class TypedEventBus {
  private listeners = new Map<keyof AppEventMap, Set<Listener<unknown>>>();

  on<K extends keyof AppEventMap>(event: K, listener: Listener<AppEventMap[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as Listener<unknown>);
    return () => this.off(event, listener);
  }

  off<K extends keyof AppEventMap>(event: K, listener: Listener<AppEventMap[K]>): void {
    this.listeners.get(event)?.delete(listener as Listener<unknown>);
  }

  emit<K extends keyof AppEventMap>(event: K, payload: AppEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    set.forEach((fn) => {
      try {
        (fn as Listener<AppEventMap[K]>)(payload);
      } catch (err) {
        console.error(`[EventBus] Error in listener for ${String(event)}:`, err);
      }
    });
  }
}

export const eventBus = new TypedEventBus();
