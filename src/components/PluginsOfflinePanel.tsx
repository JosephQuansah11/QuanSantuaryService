import React, {useState} from 'react';
import {CheckCircle2, Download, HardDrive, Plug, Plus, WifiOff} from 'lucide-react';
import {OfflinePackStatus, StudioPlugin} from '../types/domain';

interface PluginsOfflinePanelProps {
  plugins: StudioPlugin[];
  onTogglePlugin: (id: string, enabled: boolean) => void;
  onRegisterCustomPlugin: (name: string, description: string, lowerThirdFormat: string) => void;
  offlinePacks: OfflinePackStatus[];
  onDownloadAllOffline: () => void;
  forcedOfflineMode: boolean;
  onToggleForcedOffline: (val: boolean) => void;
  storageUsageMb: number;
}

export const PluginsOfflinePanel: React.FC<PluginsOfflinePanelProps> = ({
  plugins,
  onTogglePlugin,
  onRegisterCustomPlugin,
  offlinePacks,
  onDownloadAllOffline,
  forcedOfflineMode,
  onToggleForcedOffline,
  storageUsageMb,
}) => {
  const [pluginName, setPluginName] = useState('');
  const [pluginDesc, setPluginDesc] = useState('');
  const [lowerThirdFmt, setLowerThirdFmt] = useState('Sabbath Worship · {title}');

  const handleAddPlugin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pluginName.trim()) return;
    onRegisterCustomPlugin(
      pluginName.trim(),
      pluginDesc.trim() || 'Custom stage lower-third formatter',
      lowerThirdFmt.trim() || '{title}'
    );
    setPluginName('');
    setPluginDesc('');
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Offline Mode & Storage Vault */}
      <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/70 p-4 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              Offline Bible & Hymnal Vault
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              IndexedDB storage in use: <span className="font-mono-tabular">{storageUsageMb} MB</span> · All selected Bible versions & hymnals run without network access.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleForcedOffline(!forcedOfflineMode)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                forcedOfflineMode
                  ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  : 'border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <WifiOff className="w-3.5 h-3.5" />
              {forcedOfflineMode ? 'Offline Mode: ON' : 'Enable Offline Mode'}
            </button>

            <button
              type="button"
              onClick={onDownloadAllOffline}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Verify & Cache All Packs
            </button>
          </div>
        </div>

        <div className="divide-y divide-stone-200 dark:divide-stone-800 rounded-lg border border-stone-200 dark:border-stone-800">
          {offlinePacks.map((pack) => (
            <div
              key={pack.id}
              className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <HardDrive className="w-4 h-4 text-stone-400 shrink-0" />
                <div className="min-w-0">
                  <p className="font-medium text-stone-900 dark:text-stone-100 truncate">
                    {pack.label}
                  </p>
                  <p className="text-stone-500 dark:text-stone-400 font-mono-tabular">
                    {pack.itemCount} items · {pack.sizeEstimateKb} KB
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1 font-medium whitespace-nowrap ${
                  pack.downloaded
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-stone-500 dark:text-stone-400'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {pack.downloaded ? 'Available Offline' : 'Pending Cache'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Modular Plugin Architecture Registry */}
      <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/70 p-4 flex flex-col gap-3">
        <div>
          <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
            Modular Studio Plugins
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Decoupled lifecycle hooks for audio processing, dual-language projection, and automated stage control.
          </p>
        </div>

        <div className="divide-y divide-stone-200 dark:divide-stone-800 rounded-lg border border-stone-200 dark:border-stone-800">
          {plugins.map((plugin) => (
            <div
              key={plugin.id}
              className="flex items-center justify-between gap-4 px-3.5 py-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                  <Plug className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>{plugin.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">v{plugin.version}</span>
                  <span aria-hidden="true">·</span>
                  <span>{plugin.author}</span>
                </div>
                <p className="text-sm font-medium text-stone-900 dark:text-stone-100 mt-0.5">
                  {plugin.name}
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  {plugin.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onTogglePlugin(plugin.id, !plugin.enabled)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  plugin.enabled
                    ? 'bg-amber-600 text-white hover:bg-amber-500'
                    : 'border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                {plugin.enabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          ))}
        </div>

        {/* Register Custom Extension Plugin */}
        <form onSubmit={handleAddPlugin} className="pt-2 flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={pluginName}
            onChange={(e) => setPluginName(e.target.value)}
            placeholder="Custom plugin name"
            className="sm:w-44 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 px-3 py-2 text-xs text-stone-900 dark:text-stone-100"
          />
          <input
            type="text"
            value={pluginDesc}
            onChange={(e) => setPluginDesc(e.target.value)}
            placeholder="Description"
            className="flex-1 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 px-3 py-2 text-xs text-stone-900 dark:text-stone-100"
          />
          <input
            type="text"
            value={lowerThirdFmt}
            onChange={(e) => setLowerThirdFmt(e.target.value)}
            placeholder="Lower-third template ({title})"
            className="sm:w-48 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 px-3 py-2 text-xs text-stone-900 dark:text-stone-100 font-mono-tabular"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-200 dark:border-stone-700 px-3 py-2 text-xs font-medium text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Register Plugin
          </button>
        </form>
      </div>
    </div>
  );
};
