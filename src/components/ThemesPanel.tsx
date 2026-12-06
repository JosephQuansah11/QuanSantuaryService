import React, {useState} from 'react';
import {Check, Globe, ImagePlus, Trash2} from 'lucide-react';
import {StageTheme} from '../types/domain';

interface ThemesPanelProps {
  themes: StageTheme[];
  activeTheme: StageTheme;
  fontScale: number;
  onSelectTheme: (theme: StageTheme) => void;
  onUpdateActiveScrim: (scrimOpacity: number) => void;
  onUpdateActiveTextColor: (textColor: string) => void;
  onUpdateFontScale: (scale: number) => void;
  onImportInternetTheme: (name: string, url: string) => Promise<void>;
  onUploadLocalTheme: (file: File) => Promise<void>;
  onDeleteCustomTheme: (id: string) => void;
}

export const ThemesPanel: React.FC<ThemesPanelProps> = ({
  themes,
  activeTheme,
  fontScale,
  onSelectTheme,
  onUpdateActiveScrim,
  onUpdateActiveTextColor,
  onUpdateFontScale,
  onImportInternetTheme,
  onUploadLocalTheme,
  onDeleteCustomTheme,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [themeNameInput, setThemeNameInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  const handleImportUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setIsImporting(true);
    setStatusMsg(null);
    try {
      await onImportInternetTheme(
        themeNameInput.trim() || 'Internet Sanctuary Theme',
        urlInput.trim()
      );
      setUrlInput('');
      setThemeNameInput('');
      setStatusMsg('Theme added and cached offline in IndexedDB.');
    } catch {
      setStatusMsg('Theme URL added (if CORS blocked offline blob caching, direct URL is preserved).');
    } finally {
      setIsImporting(false);
    }
  };

  const handleLocalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onUploadLocalTheme(file);
    setStatusMsg(`Uploaded "${file.name}" and saved for offline use.`);
    e.target.value = '';
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Internet Theme URL + Local File Upload */}
      <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/70 p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              Import Custom Background Theme
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Paste an image URL from the internet or upload a local background photo. Cached locally for offline services.
            </p>
          </div>
          <label className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 px-3 py-2 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer whitespace-nowrap shrink-0">
            <ImagePlus className="w-3.5 h-3.5" />
            Upload Image
            <input type="file" accept="image/*" onChange={handleLocalFile} className="hidden" />
          </label>
        </div>

        <form onSubmit={handleImportUrl} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={themeNameInput}
            onChange={(e) => setThemeNameInput(e.target.value)}
            placeholder="Theme name"
            className="sm:w-44 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 px-3 py-2 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
          />
          <div className="relative flex-1">
            <Globe className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="url"
              required
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/sanctuary-backdrop.jpg"
              className="w-full rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 pl-9 pr-3 py-2 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
            />
          </div>
          <button
            type="submit"
            disabled={isImporting}
            className="rounded-lg bg-amber-600 hover:bg-amber-500 px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {isImporting ? 'Importing...' : 'Add from URL'}
          </button>
        </form>

        {statusMsg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{statusMsg}</p>}
      </div>

      {/* Stage Legibility & Contrast Controls */}
      <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/70 p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <label className="flex flex-col gap-1.5 text-xs text-stone-600 dark:text-stone-400">
          <span className="font-medium text-stone-800 dark:text-stone-200">
            Scrim Contrast ({Math.round(activeTheme.scrimOpacity * 100)}%)
          </span>
          <input
            type="range"
            min={0}
            max={0.85}
            step={0.05}
            value={activeTheme.scrimOpacity}
            onChange={(e) => onUpdateActiveScrim(Number(e.target.value))}
            className="accent-amber-600 cursor-pointer"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-xs text-stone-600 dark:text-stone-400">
          <span className="font-medium text-stone-800 dark:text-stone-200">
            Typography Scale ({fontScale.toFixed(2)}x)
          </span>
          <input
            type="range"
            min={0.75}
            max={1.45}
            step={0.05}
            value={fontScale}
            onChange={(e) => onUpdateFontScale(Number(e.target.value))}
            className="accent-amber-600 cursor-pointer"
          />
        </label>

        <div className="flex flex-col gap-1.5 text-xs">
          <span className="font-medium text-stone-800 dark:text-stone-200">Stage Text Ink</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onUpdateActiveTextColor('#faf8f5')}
              className={`px-3 py-1.5 rounded-md border text-xs cursor-pointer ${
                activeTheme.textColor === '#faf8f5' || activeTheme.textColor === '#f8fafc'
                  ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300'
              }`}
            >
              Light Ink
            </button>
            <button
              type="button"
              onClick={() => onUpdateActiveTextColor('#1c1917')}
              className={`px-3 py-1.5 rounded-md border text-xs cursor-pointer ${
                activeTheme.textColor === '#1c1917'
                  ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300'
              }`}
            >
              Dark Ink
            </button>
          </div>
        </div>
      </div>

      {/* Theme Gallery Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {themes.map((theme) => {
          const isSelected = theme.id === activeTheme.id;
          return (
            <div
              key={theme.id}
              className={`group relative rounded-xl border overflow-hidden transition-all ${
                isSelected
                  ? 'border-amber-500 ring-2 ring-amber-500/30'
                  : 'border-stone-200 dark:border-stone-800'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectTheme(theme)}
                className="w-full text-left cursor-pointer"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-stone-900">
                  {theme.type === 'image' && theme.imageUrl ? (
                    <img
                      src={theme.imageUrl}
                      alt={theme.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div
                      className="h-full w-full"
                      style={{background: theme.gradientCss}}
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white">
                    <span className="text-xs font-medium truncate">{theme.name}</span>
                    {isSelected && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                  </div>
                </div>
              </button>

              {theme.isCustom && (
                <button
                  type="button"
                  onClick={() => onDeleteCustomTheme(theme.id)}
                  className="absolute top-2 right-2 rounded-md bg-black/70 p-1.5 text-white hover:bg-red-600 transition-colors cursor-pointer"
                  aria-label="Delete custom theme"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
