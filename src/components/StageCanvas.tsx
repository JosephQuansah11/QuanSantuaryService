import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Copy,
  Eye,
  EyeOff,
  ListOrdered,
  Maximize2,
  Minimize2,
  Monitor,
  Rows2,
} from 'lucide-react';
import {
  BibleVerse,
  DualLanguageLayout,
  LrcLine,
  PresentationSlide,
  ScreenDisplayOption,
  StageTheme,
} from '../types/domain';

interface StageCanvasProps {
  slide: PresentationSlide;
  theme: StageTheme;
  fontScale: number;
  dualLayout: DualLanguageLayout;
  onChangeDualLayout: (layout: DualLanguageLayout) => void;
  lowerThirdText: string | null;
  lrcLines?: LrcLine[];
  audioTimeSec: number;
  isBlank: boolean;
  onToggleBlank: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSelectStanza?: (index: number) => void;
  stanzaLabels?: string[];
  // Fullscreen & Multi-Screen Selection
  isFullscreenStage: boolean;
  onSetFullscreenStage: (fs: boolean) => void;
  autoFullscreenBible: boolean;
  onToggleAutoFullscreenBible: (val: boolean) => void;
  screens: ScreenDisplayOption[];
  selectedScreenId: string;
  onSelectScreen: (id: string) => void;
  onDetectDisplays: () => Promise<void>;
  getTargetRawScreen: () => unknown;
  screenNotice: string | null;
  // Multi-Text Scripture Queue Navigation
  queuedVerses: BibleVerse[];
  activeQueueIndex: number;
  onPresentQueueItem: (verse: BibleVerse) => void;
  // Pure external projector view (?projector=1)
  isProjectorWindow?: boolean;
}

export const StageCanvas: React.FC<StageCanvasProps> = ({
  slide,
  theme,
  fontScale,
  dualLayout,
  onChangeDualLayout,
  lowerThirdText,
  lrcLines,
  audioTimeSec,
  isBlank,
  onToggleBlank,
  onPrev,
  onNext,
  onSelectStanza,
  stanzaLabels,
  isFullscreenStage,
  onSetFullscreenStage,
  autoFullscreenBible,
  onToggleAutoFullscreenBible,
  screens,
  selectedScreenId,
  onSelectScreen,
  onDetectDisplays,
  getTargetRawScreen,
  screenNotice,
  queuedVerses,
  activeQueueIndex,
  onPresentQueueItem,
  isProjectorWindow = false,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [copiedProjectorUrl, setCopiedProjectorUrl] = useState(false);
  const [nativeFullscreenActive, setNativeFullscreenActive] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [theme.imageUrl]);

  // Request or exit native OS fullscreen on the chosen display screen whenever isFullscreenStage changes
  useEffect(() => {
    if (isProjectorWindow) return;
    const el = stageRef.current;
    if (!el) return;

    if (isFullscreenStage) {
      if (document.fullscreenElement !== el) {
        const rawScreen = getTargetRawScreen();
        const opts = rawScreen ? ({screen: rawScreen} as FullscreenOptions) : undefined;
        Promise.resolve(el.requestFullscreen(opts)).catch(() => {
          // If native requestFullscreen is blocked by iframe policy, full-viewport overlay remains active
        });
      }
    } else if (document.fullscreenElement === el) {
      void document.exitFullscreen().catch(() => undefined);
    }
  }, [isFullscreenStage, getTargetRawScreen, isProjectorWindow]);

  useEffect(() => {
    const onFsChange = () => {
      const active = document.fullscreenElement === stageRef.current;
      setNativeFullscreenActive(active);
      // If user pressed ESC to exit native fullscreen, also close the in-app fullscreen overlay
      if (!active && nativeFullscreenActive && isFullscreenStage) {
        onSetFullscreenStage(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [isFullscreenStage, nativeFullscreenActive, onSetFullscreenStage]);

  // Escape exits full-viewport stage overlay cleanly
  useEffect(() => {
    if (!isFullscreenStage || isProjectorWindow) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onSetFullscreenStage(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreenStage, isProjectorWindow, onSetFullscreenStage]);

  const toggleFullscreen = useCallback(() => {
    onSetFullscreenStage(!isFullscreenStage);
  }, [isFullscreenStage, onSetFullscreenStage]);

  const handleCopyProjectorLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}?projector=1`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedProjectorUrl(true);
      window.setTimeout(() => setCopiedProjectorUrl(false), 2400);
    } catch {
      // Fallback ignored
    }
  };

  // Determine active LRC line index if LRC lyrics are present
  let activeLrcIndex = -1;
  if (lrcLines && lrcLines.length > 0) {
    for (let i = 0; i < lrcLines.length; i++) {
      if (audioTimeSec >= lrcLines[i].timeSec) {
        activeLrcIndex = i;
      }
    }
  }

  const isLightTheme =
    theme.textColor.toLowerCase().startsWith('#1') ||
    theme.textColor.toLowerCase().startsWith('#0');

  const hasDualContent =
    Boolean(slide.secondaryBodyLines && slide.secondaryBodyLines.length > 0) &&
    !(lrcLines && lrcLines.length > 0 && slide.mode === 'hymn');

  const fullMode = isFullscreenStage || isProjectorWindow;

  // Strict equal font size for both primary and secondary languages
  const titleFontSize = fullMode
    ? `${Math.round((hasDualContent ? 34 : 42) * fontScale)}px`
    : `${Math.round((hasDualContent ? 20 : 24) * fontScale)}px`;

  const equalBodyFontSize = fullMode
    ? `${Math.round((hasDualContent ? 30 : 38) * fontScale)}px`
    : `${Math.round((hasDualContent ? 15.5 : 20) * fontScale)}px`;

  const bodyFontClass = slide.mode === 'hymn' ? 'font-hymnal-aggrey' : 'font-display';

  const hasQueue = slide.mode === 'bible' && queuedVerses.length > 0;
  const nextQueuedVerse =
    hasQueue && activeQueueIndex >= 0 && activeQueueIndex < queuedVerses.length - 1
      ? queuedVerses[activeQueueIndex + 1]
      : null;

  return (
    <div className="flex flex-col gap-3">
      {/* Live 16:9 Stage Viewport (or Full-Viewport / Multi-Screen Fullscreen Overlay) */}
      <div
        ref={stageRef}
        className={`overflow-hidden bg-stone-950 select-none ${
          fullMode
            ? 'fixed inset-0 z-50 h-screen w-screen rounded-none border-none'
            : 'relative w-full aspect-video rounded-xl border border-stone-200 dark:border-stone-800'
        }`}
      >
        {/* Background Layer */}
        {theme.type === 'image' && theme.imageUrl && !imgFailed ? (
          <img
            src={theme.imageUrl}
            alt={theme.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-300"
          />
        ) : (
          <div
            className="absolute inset-0 h-full w-full"
            style={{
              background:
                theme.gradientCss ||
                'radial-gradient(circle at 50% 25%, #1e293b 0%, #0b0f17 70%, #05070b 100%)',
            }}
          />
        )}

        {/* Measured Contrast Scrim */}
        {theme.scrimOpacity > 0 && (
          <div
            className="absolute inset-0 transition-opacity duration-300"
            style={{
              backgroundColor: isLightTheme
                ? `rgba(255, 255, 255, ${theme.scrimOpacity})`
                : `rgba(8, 10, 15, ${theme.scrimOpacity})`,
            }}
          />
        )}

        {/* Blank Stage Blackout Curtain */}
        {isBlank ? (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black text-stone-500">
            <p className="text-xs tracking-widest uppercase">Stage Blanked</p>
          </div>
        ) : (
          <div
            className={`relative z-10 flex h-full w-full flex-col justify-between ${
              fullMode ? 'p-8 sm:p-12 lg:p-16 pb-24' : 'p-5 sm:p-8 lg:p-10'
            }`}
            style={{color: theme.textColor}}
          >
            {/* Top Reference Line */}
            <div className="flex items-center justify-between gap-4 border-b border-current/15 pb-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="text-xs font-medium tracking-wider uppercase opacity-85 truncate"
                  style={{color: theme.accentColor}}
                >
                  {slide.subtitle}
                </span>
              </div>
              {slide.totalStanzas && slide.totalStanzas > 0 ? (
                <span className="font-mono-tabular text-xs opacity-75 whitespace-nowrap shrink-0">
                  {(slide.activeStanzaIndex ?? 0) + 1} / {slide.totalStanzas}
                </span>
              ) : (
                hasQueue &&
                activeQueueIndex >= 0 && (
                  <span className="font-mono-tabular text-xs opacity-75 whitespace-nowrap shrink-0">
                    Passage {activeQueueIndex + 1} / {queuedVerses.length}
                  </span>
                )
              )}
            </div>

            {/* Primary Projected Scripture / Lyrics */}
            <div
              className={`my-auto flex flex-col items-center w-full mx-auto px-1 ${
                hasDualContent && dualLayout === 'side-by-side' ? 'max-w-6xl' : 'max-w-4xl text-center'
              }`}
            >
              <h2
                className={`${bodyFontClass} font-semibold tracking-tight text-balance text-center ${
                  hasDualContent ? 'mb-3 sm:mb-4' : 'mb-4'
                }`}
                style={{
                  fontSize: titleFontSize,
                  lineHeight: 1.15,
                }}
              >
                {slide.title}
              </h2>

              {lrcLines && lrcLines.length > 0 && slide.mode === 'hymn' ? (
                <div className="flex flex-col gap-2 max-w-3xl text-center">
                  {lrcLines
                    .slice(Math.max(0, activeLrcIndex - 1), Math.max(4, activeLrcIndex + 3))
                    .map((lrc, idx) => {
                      const realIdx = Math.max(0, activeLrcIndex - 1) + idx;
                      const isCurrent = realIdx === activeLrcIndex;
                      return (
                        <p
                          key={`${lrc.timeSec}-${idx}`}
                          className={`font-hymnal-aggrey transition-opacity duration-200 ${
                            isCurrent ? 'opacity-100 font-semibold' : 'opacity-45'
                          }`}
                          style={{
                            fontSize: equalBodyFontSize,
                            lineHeight: 1.35,
                          }}
                        >
                          {lrc.text}
                        </p>
                      );
                    })}
                </div>
              ) : hasDualContent && dualLayout === 'side-by-side' ? (
                /* Side-by-Side Equal Font Size Layout */
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-8 w-full items-start text-left">
                  <div className="md:border-r md:border-current/20 md:pr-6 flex flex-col gap-1.5">
                    {slide.primaryLanguageLabel && (
                      <p
                        className="text-[11px] uppercase tracking-widest opacity-85 mb-1"
                        style={{color: theme.accentColor}}
                      >
                        {slide.primaryLanguageLabel}
                      </p>
                    )}
                    {slide.bodyLines.map((line, i) => (
                      <p
                        key={i}
                        className={`${bodyFontClass} text-balance`}
                        style={{
                          fontSize: equalBodyFontSize,
                          lineHeight: 1.36,
                        }}
                      >
                        {line}
                      </p>
                    ))}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {slide.secondaryLanguageLabel && (
                      <p
                        className="text-[11px] uppercase tracking-widest opacity-85 mb-1"
                        style={{color: theme.accentColor}}
                      >
                        {slide.secondaryLanguageLabel}
                      </p>
                    )}
                    {slide.secondaryBodyLines!.map((line, idx) => (
                      <p
                        key={idx}
                        className={`${bodyFontClass} text-balance`}
                        style={{
                          fontSize: equalBodyFontSize,
                          lineHeight: 1.36,
                        }}
                      >
                        {line}
                      </p>
                    ))}
                  </div>
                </div>
              ) : hasDualContent ? (
                /* Stacked Equal Font Size Layout */
                <div className="flex flex-col items-center text-center gap-3 w-full max-w-3xl">
                  <div className="flex flex-col gap-1.5">
                    {slide.primaryLanguageLabel && (
                      <p
                        className="text-[11px] uppercase tracking-widest opacity-85"
                        style={{color: theme.accentColor}}
                      >
                        {slide.primaryLanguageLabel}
                      </p>
                    )}
                    {slide.bodyLines.map((line, i) => (
                      <p
                        key={i}
                        className={`${bodyFontClass} text-balance`}
                        style={{
                          fontSize: equalBodyFontSize,
                          lineHeight: 1.35,
                        }}
                      >
                        {line}
                      </p>
                    ))}
                  </div>

                  <div className="w-full pt-3 border-t border-current/20 flex flex-col gap-1.5">
                    {slide.secondaryLanguageLabel && (
                      <p
                        className="text-[11px] uppercase tracking-widest opacity-85"
                        style={{color: theme.accentColor}}
                      >
                        {slide.secondaryLanguageLabel}
                      </p>
                    )}
                    {slide.secondaryBodyLines!.map((line, idx) => (
                      <p
                        key={idx}
                        className={`${bodyFontClass} text-balance`}
                        style={{
                          fontSize: equalBodyFontSize,
                          lineHeight: 1.35,
                        }}
                      >
                        {line}
                      </p>
                    ))}
                  </div>
                </div>
              ) : (
                /* Single Language View */
                <div className="flex flex-col gap-2 text-center">
                  {slide.bodyLines.map((line, i) => (
                    <p
                      key={i}
                      className={`${bodyFontClass} leading-snug text-balance`}
                      style={{
                        fontSize: equalBodyFontSize,
                        lineHeight: 1.35,
                      }}
                    >
                      {line}
                    </p>
                  ))}
                </div>
              )}
            </div>

            {/* Bottom Lower-Third Bar */}
            <div className="flex items-center justify-between text-xs opacity-70 pt-2">
              <span>{lowerThirdText ?? ''}</span>
              <span className="font-mono-tabular">
                {slide.mode === 'bible'
                  ? 'Holy Scripture'
                  : slide.mode === 'hymn'
                    ? 'SDA Hymnal'
                    : ''}
              </span>
            </div>
          </div>
        )}

        {/* Fullscreen Overlay Operator HUD (when in fullscreen presentation, not external pure projector) */}
        {isFullscreenStage && !isProjectorWindow && (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-[95vw] rounded-xl border border-white/15 bg-stone-950/85 backdrop-blur-md px-3.5 py-2 text-white shadow-2xl flex flex-wrap items-center justify-center gap-2">
            {/* Multi-Text Queue Stepper & Quick Picker */}
            {queuedVerses.length > 0 && slide.mode === 'bible' && (
              <div className="flex items-center gap-1.5 pr-2 border-r border-white/15">
                <ListOrdered className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <select
                  value={activeQueueIndex >= 0 ? queuedVerses[activeQueueIndex]?.id : ''}
                  onChange={(e) => {
                    const target = queuedVerses.find((v) => v.id === e.target.value);
                    if (target) onPresentQueueItem(target);
                  }}
                  className="rounded-md border border-white/15 bg-stone-900 px-2 py-1 text-xs text-white max-w-[190px]"
                  aria-label="Jump to queued Bible passage"
                >
                  {activeQueueIndex < 0 && (
                    <option value="">Opened Passages ({queuedVerses.length})</option>
                  )}
                  {queuedVerses.map((qv, idx) => (
                    <option key={qv.id} value={qv.id}>
                      {idx + 1}. {qv.bookName} {qv.chapter}:{qv.verse}
                    </option>
                  ))}
                </select>
                {nextQueuedVerse && (
                  <span className="hidden sm:inline text-[11px] text-stone-300 whitespace-nowrap">
                    Next: {nextQueuedVerse.bookName} {nextQueuedVerse.chapter}:{nextQueuedVerse.verse}
                  </span>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onPrev}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              <ChevronLeft className="w-4 h-4" />
              Prev
            </button>

            <button
              type="button"
              onClick={onNext}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-600 hover:bg-amber-500 px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() =>
                onChangeDualLayout(dualLayout === 'side-by-side' ? 'stacked' : 'side-by-side')
              }
              className="rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap"
              title="Toggle Side-by-Side / Stacked layout"
            >
              {dualLayout === 'side-by-side' ? 'Stacked' : 'Side by Side'}
            </button>

            <button
              type="button"
              onClick={onToggleBlank}
              className="rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              {isBlank ? 'Show' : 'Blank'}
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap"
              title="Exit Fullscreen (Esc)"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              Exit (Esc)
            </button>
          </div>
        )}
      </div>

      {/* Stage Transport, Display Screen Picker & Layout Controls (hidden in pure ?projector=1 window) */}
      {!isProjectorWindow && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPrev}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-2.5 py-2 text-xs font-medium text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
                Prev
              </button>
              <button
                type="button"
                onClick={onNext}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-2.5 py-2 text-xs font-medium text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>

              {/* Dual-Language Layout Switcher (Side by Side vs Stacked) */}
              <div className="flex items-center p-0.5 rounded-lg bg-stone-100 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 ml-1">
                <button
                  type="button"
                  onClick={() => onChangeDualLayout('side-by-side')}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    dualLayout === 'side-by-side'
                      ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-sm'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                  }`}
                  title="Two language versions side by side with equal font size"
                >
                  <Columns2 className="w-3.5 h-3.5" />
                  Side by Side
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDualLayout('stacked')}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    dualLayout === 'stacked'
                      ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-sm'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                  }`}
                  title="Two language versions stacked next to each other with equal font size"
                >
                  <Rows2 className="w-3.5 h-3.5" />
                  Stacked
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleBlank}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isBlank
                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                    : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                {isBlank ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                {isBlank ? 'Show' : 'Blank'}
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 px-3 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Maximize2 className="w-4 h-4" />
                Fullscreen
              </button>
            </div>
          </div>

          {/* Presentation Display Screen Picker & Auto-Fullscreen Toggle */}
          <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/60 p-3 flex flex-col gap-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <Monitor className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <label
                  htmlFor="stage-screen-select"
                  className="font-medium text-stone-700 dark:text-stone-300 whitespace-nowrap"
                >
                  Presentation Screen:
                </label>
                <select
                  id="stage-screen-select"
                  value={selectedScreenId}
                  onChange={(e) => onSelectScreen(e.target.value)}
                  className="flex-1 min-w-[160px] rounded-md border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 px-2 py-1 text-xs text-stone-900 dark:text-stone-100"
                >
                  {screens.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void onDetectDisplays()}
                  className="rounded-md border border-stone-200 dark:border-stone-700 px-2.5 py-1 font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer whitespace-nowrap"
                >
                  Detect Screens
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyProjectorLink()}
                  className="inline-flex items-center gap-1 rounded-md border border-stone-200 dark:border-stone-700 px-2.5 py-1 font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer whitespace-nowrap"
                  title="Copy synced Projector URL (?projector=1) to open on a second monitor"
                >
                  {copiedProjectorUrl ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-500" />
                      Copied URL
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      2nd Window URL
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-stone-200 dark:border-stone-800/80">
              <label className="inline-flex items-center gap-2 cursor-pointer text-stone-700 dark:text-stone-300">
                <input
                  type="checkbox"
                  checked={autoFullscreenBible}
                  onChange={(e) => onToggleAutoFullscreenBible(e.target.checked)}
                  className="rounded border-stone-300 accent-amber-600"
                />
                Auto-enter fullscreen when Bible text is selected
              </label>

              {queuedVerses.length > 0 && slide.mode === 'bible' && (
                <span className="font-mono-tabular text-amber-600 dark:text-amber-400">
                  {activeQueueIndex >= 0
                    ? `Reading ${activeQueueIndex + 1} of ${queuedVerses.length} queued texts`
                    : `${queuedVerses.length} texts queued`}
                </span>
              )}
            </div>

            {screenNotice && (
              <p className="text-[11px] text-stone-500 dark:text-stone-400">{screenNotice}</p>
            )}
          </div>

          {/* Quick Stanza Selector when Hymn is Active */}
          {stanzaLabels && stanzaLabels.length > 0 && onSelectStanza && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {stanzaLabels.map((lbl, idx) => {
                const active = idx === (slide.activeStanzaIndex ?? 0);
                return (
                  <button
                    key={`${lbl}-${idx}`}
                    type="button"
                    onClick={() => onSelectStanza(idx)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-amber-600 text-white'
                        : 'bg-stone-100 dark:bg-stone-800/80 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                    }`}
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>
          )}

          {/* Quick Opened Bible Texts Strip below Stage Preview */}
          {queuedVerses.length > 0 && slide.mode === 'bible' && (
            <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/50 p-2.5 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 mr-1">
                Opened Texts:
              </span>
              {queuedVerses.map((qv, idx) => {
                const isActive = idx === activeQueueIndex;
                return (
                  <button
                    key={qv.id}
                    type="button"
                    onClick={() => onPresentQueueItem(qv)}
                    className={`rounded-md px-2 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-amber-600 text-white'
                        : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                    }`}
                  >
                    {idx + 1}. {qv.bookName} {qv.chapter}:{qv.verse}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
