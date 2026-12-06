import React, {useState} from 'react';
import {ArrowDown, ArrowUp, ListMusic, Play, Plus, Trash2} from 'lucide-react';
import {Hymn, LocalAudioTrack, Playlist} from '../types/domain';

interface PlaylistsPanelProps {
  playlists: Playlist[];
  hymns: Hymn[];
  localTracks: LocalAudioTrack[];
  onCreatePlaylist: (name: string, description: string) => void;
  onDeletePlaylist: (id: string) => void;
  onMoveItem: (playlistId: string, index: number, dir: -1 | 1) => void;
  onRemoveItem: (playlistId: string, index: number) => void;
  onPresentHymn: (hymn: Hymn, playAudio: boolean) => void;
}

export const PlaylistsPanel: React.FC<PlaylistsPanelProps> = ({
  playlists,
  hymns,
  localTracks,
  onCreatePlaylist,
  onDeletePlaylist,
  onMoveItem,
  onRemoveItem,
  onPresentHymn,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>(playlists[0]?.id ?? '');

  const hymnMap = new Map(hymns.map((h) => [h.number, h]));
  const syncedSet = new Set(localTracks.map((t) => t.hymnNumber).filter(Boolean));
  const activePlaylist =
    playlists.find((p) => p.id === selectedPlaylistId) ?? playlists[0] ?? null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreatePlaylist(name.trim(), description.trim() || 'Custom worship order');
    setName('');
    setDescription('');
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Create Custom Playlist Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/70 p-4 flex flex-col sm:flex-row gap-2"
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New playlist name (e.g. Sabbath Divine Service)"
          className="flex-1 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 px-3 py-2 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
        />
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Notes (optional)"
          className="sm:w-48 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 px-3 py-2 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Create Playlist
        </button>
      </form>

      {/* Playlist Tabs */}
      {playlists.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {playlists.map((pl) => {
            const active = pl.id === activePlaylist?.id;
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => setSelectedPlaylistId(pl.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-amber-600 text-white'
                    : 'border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                {pl.name} ({pl.hymnNumbers.length})
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Playlist Contents */}
      {activePlaylist ? (
        <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/60 overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-stone-200 dark:border-stone-800">
            <div>
              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                {activePlaylist.name}
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {activePlaylist.description} · {activePlaylist.hymnNumbers.length} hymns
              </p>
            </div>
            <button
              type="button"
              onClick={() => onDeletePlaylist(activePlaylist.id)}
              className="inline-flex items-center gap-1 rounded-md border border-stone-200 dark:border-stone-700 px-2.5 py-1.5 text-xs text-stone-500 hover:text-red-500 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>

          {activePlaylist.hymnNumbers.length === 0 ? (
            <div className="p-8 text-center text-sm text-stone-500 dark:text-stone-400">
              <ListMusic className="w-6 h-6 mx-auto mb-2 opacity-60" />
              This playlist is empty. Add hymns from the Hymnal tab using the + button.
            </div>
          ) : (
            <div className="divide-y divide-stone-200 dark:divide-stone-800">
              {activePlaylist.hymnNumbers.map((num, idx) => {
                const hymn = hymnMap.get(num);
                if (!hymn) return null;
                const hasAudio = syncedSet.has(num);

                return (
                  <div
                    key={`${num}-${idx}`}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-stone-50 dark:hover:bg-stone-800/50"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono-tabular text-xs text-stone-400 w-5">
                        {idx + 1}.
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-stone-900 dark:text-stone-100 truncate">
                          <span className="font-mono-tabular text-amber-600 dark:text-amber-400 mr-2">
                            #{hymn.number}
                          </span>
                          {hymn.title}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onMoveItem(activePlaylist.id, idx, -1)}
                        disabled={idx === 0}
                        className="p-1.5 rounded text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 disabled:opacity-30 cursor-pointer"
                        aria-label="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveItem(activePlaylist.id, idx, 1)}
                        disabled={idx === activePlaylist.hymnNumbers.length - 1}
                        className="p-1.5 rounded text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 disabled:opacity-30 cursor-pointer"
                        aria-label="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onPresentHymn(hymn, hasAudio)}
                        className="inline-flex items-center gap-1 rounded-md bg-amber-600 hover:bg-amber-500 px-2.5 py-1 text-xs font-medium text-white cursor-pointer ml-1"
                      >
                        <Play className="w-3 h-3" />
                        {hasAudio ? 'Play & Present' : 'Present'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(activePlaylist.id, idx)}
                        className="p-1.5 rounded text-stone-400 hover:text-red-500 cursor-pointer ml-1"
                        aria-label="Remove from playlist"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-8 text-center text-sm text-stone-500">
          Create your first worship service playlist above.
        </div>
      )}
    </div>
  );
};
