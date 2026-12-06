import {useCallback, useEffect, useRef, useState} from 'react';
import {offlineStore} from '../core/OfflineStore';
import {ScreenDisplayOption} from '../types/domain';

interface BrowserScreenDetailed {
  label?: string;
  width: number;
  height: number;
  availWidth?: number;
  availHeight?: number;
  left: number;
  top: number;
  isPrimary?: boolean;
  isInternal?: boolean;
}

interface BrowserScreenDetails extends EventTarget {
  screens: BrowserScreenDetailed[];
  currentScreen: BrowserScreenDetailed;
  addEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
  removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
}

function getFallbackScreen(): ScreenDisplayOption {
  return {
    id: 'screen:primary',
    label: `Primary Display (${window.screen.width}×${window.screen.height})`,
    width: window.screen.width,
    height: window.screen.height,
    left: 0,
    top: 0,
    isPrimary: true,
    isInternal: true,
  };
}

export function useDisplayScreens() {
  const [screens, setScreens] = useState<ScreenDisplayOption[]>(() => [getFallbackScreen()]);
  const [selectedScreenId, setSelectedScreenId] = useState<string>('screen:primary');
  const [screenNotice, setScreenNotice] = useState<string | null>(null);
  const [multiScreenSupported, setMultiScreenSupported] = useState<boolean>(false);

  const rawScreensMapRef = useRef<Map<string, BrowserScreenDetailed>>(new Map());
  const screenDetailsRef = useRef<BrowserScreenDetails | null>(null);

  const syncFromDetails = useCallback((details: BrowserScreenDetails, autoPreferExternal = false) => {
    const map = new Map<string, BrowserScreenDetailed>();
    const options: ScreenDisplayOption[] = details.screens.map((s, idx) => {
      const id = `screen:${idx}:${s.left}:${s.top}:${s.width}x${s.height}`;
      map.set(id, s);
      const role = s.isPrimary ? 'Primary' : 'External';
      const customLabel = s.label?.trim() ? s.label.trim() : `Display ${idx + 1}`;
      return {
        id,
        label: `${customLabel} — ${role} (${s.width}×${s.height})`,
        width: s.width,
        height: s.height,
        left: s.left,
        top: s.top,
        isPrimary: Boolean(s.isPrimary),
        isInternal: Boolean(s.isInternal),
      };
    });

    rawScreensMapRef.current = map;
    if (options.length > 0) {
      setScreens(options);
      setSelectedScreenId((prev) => {
        if (autoPreferExternal) {
          const ext = options.find((o) => !o.isPrimary);
          if (ext) return ext.id;
        }
        return options.some((o) => o.id === prev) ? prev : options[0].id;
      });
    }
  }, []);

  useEffect(() => {
    const hasApi = typeof (window as unknown as {getScreenDetails?: unknown}).getScreenDetails === 'function';
    setMultiScreenSupported(hasApi);
    void offlineStore.getSetting<string>('selectedScreenId').then((saved) => {
      if (saved) setSelectedScreenId(saved);
    });
  }, []);

  const selectScreen = useCallback((id: string) => {
    setSelectedScreenId(id);
    void offlineStore.setSetting('selectedScreenId', id);
  }, []);

  const detectDisplays = useCallback(async () => {
    const win = window as unknown as {
      getScreenDetails?: () => Promise<BrowserScreenDetails>;
    };
    if (typeof win.getScreenDetails !== 'function') {
      setScreenNotice(
        'Multi-display API is unavailable in this browser. Use Fullscreen or copy the Projector Link for a second display.'
      );
      return;
    }
    try {
      const details = await win.getScreenDetails();
      screenDetailsRef.current = details;
      syncFromDetails(details, true);
      setScreenNotice(
        `Detected ${details.screens.length} display${details.screens.length === 1 ? '' : 's'}.`
      );
      const handleScreensChange = () => syncFromDetails(details, false);
      details.addEventListener('screenschange', handleScreensChange);
    } catch {
      setScreenNotice(
        'Multi-screen permission was blocked by browser or frame policy. Using active screen or synced Projector Link.'
      );
    }
  }, [syncFromDetails]);

  const getTargetRawScreen = useCallback((): BrowserScreenDetailed | undefined => {
    return rawScreensMapRef.current.get(selectedScreenId);
  }, [selectedScreenId]);

  const selectedScreen =
    screens.find((s) => s.id === selectedScreenId) ?? screens[0];

  return {
    screens,
    selectedScreenId,
    selectedScreen,
    selectScreen,
    detectDisplays,
    getTargetRawScreen,
    multiScreenSupported,
    screenNotice,
  };
}
