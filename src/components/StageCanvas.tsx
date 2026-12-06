import React, {useEffect, useRef, useState} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Columns2,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Rows2,
} from 'lucide-react';
import {DualLanguageLayout, LrcLine, PresentationSlide, StageTheme} from '../types/domain';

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
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [theme.imageUrl]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(document.fullscreenElement === stageRef.current);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (!stageRef.current) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await stageRef.current.requestFullscreen();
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

  // Strict equal font size for both primary and secondary languages
  const titleFontSize = isFullscreen
    ? `${Math.round((hasDualContent ? 34 : 42) * fontScale)}px`
    : `${Math.round((hasDualContent ? 20 : 24) * fontScale)}px`;

  const equalBodyFontSize = isFullscreen
    ? `${Math.round((hasDualContent ? 30 : 38) * fontScale)}px`
    : `${Math.round((hasDualContent ? 15.5 : 20) * fontScale)}px`;

  const bodyFontClass = slide.mode === 'hymn' ? 'font-hymnal-aggrey' : 'font-display';

  return (
    <div className="flex flex-col gap-3">
      {/* Live 16:9 Stage Viewport */}
      <div
        ref={stageRef}
        className={`relative w-full overflow-hidden rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-950 select-none ${
          isFullscreen ? 'h-screen w-screen rounded-none border-none' : 'aspect-video'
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
            className="relative z-10 flex h-full w-full flex-col justify-between p-5 sm:p-8 lg:p-12"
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
              {slide.totalStanzas && slide.totalStanzas > 0 && (
                <span className="font-mono-tabular text-xs opacity-75 whitespace-nowrap shrink-0">
                  {(slide.activeStanzaIndex ?? 0) + 1} / {slide.totalStanzas}
                </span>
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
                /* Stacked (Next to Each Other Vertically) Equal Font Size Layout */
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

        {/* Fullscreen Overlay Controls */}
        {isFullscreen && (
          <div className="absolute bottom-5 right-5 z-30 flex items-center gap-2 opacity-60 hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={() =>
                onChangeDualLayout(dualLayout === 'side-by-side' ? 'stacked' : 'side-by-side')
              }
              className="rounded-lg bg-black/70 px-2.5 py-2 text-xs text-white hover:bg-black cursor-pointer"
              title="Toggle Side-by-Side / Stacked layout"
            >
              {dualLayout === 'side-by-side' ? 'Stacked' : 'Side by Side'}
            </button>
            <button
              type="button"
              onClick={onPrev}
              className="rounded-lg bg-black/70 p-2 text-white hover:bg-black cursor-pointer"
              aria-label="Previous slide"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onNext}
              className="rounded-lg bg-black/70 p-2 text-white hover:bg-black cursor-pointer"
              aria-label="Next slide"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="rounded-lg bg-black/70 p-2 text-white hover:bg-black cursor-pointer"
              aria-label="Exit fullscreen"
            >
              <Minimize2 className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      {/* Stage Transport & Dual-Language Layout Controls */}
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
            onClick={() => void toggleFullscreen()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 px-3 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Maximize2 className="w-4 h-4" />
            Fullscreen
          </button>
        </div>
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
    </div>
  );
};
