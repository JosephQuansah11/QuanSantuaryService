import {PluginContext, StudioPlugin} from '../types/domain';
import {eventBus} from './EventBus';

class PluginRegistry {
  private plugins: StudioPlugin[] = [];

  register(plugin: StudioPlugin): void {
    const existingIdx = this.plugins.findIndex((p) => p.id === plugin.id);
    if (existingIdx >= 0) {
      this.plugins[existingIdx] = plugin;
    } else {
      this.plugins.push(plugin);
    }
  }

  getAll(): StudioPlugin[] {
    return [...this.plugins];
  }

  toggle(id: string, enabled: boolean): void {
    const target = this.plugins.find((p) => p.id === id);
    if (target) {
      target.enabled = enabled;
      eventBus.emit('plugin:toggled', {id, enabled});
    }
  }

  runSlideHooks(ctx: PluginContext): void {
    for (const p of this.plugins) {
      if (p.enabled && p.onSlideChange) {
        try {
          p.onSlideChange(ctx);
        } catch (err) {
          console.error(`[Plugin:${p.id}] onSlideChange error:`, err);
        }
      }
    }
  }

  runAudioHooks(ctx: PluginContext): void {
    for (const p of this.plugins) {
      if (p.enabled && p.onAudioTick) {
        try {
          p.onAudioTick(ctx);
        } catch (err) {
          console.error(`[Plugin:${p.id}] onAudioTick error:`, err);
        }
      }
    }
  }

  runVoiceHooks(transcript: string): void {
    for (const p of this.plugins) {
      if (p.enabled && p.onVoiceTranscript) {
        try {
          p.onVoiceTranscript(transcript);
        } catch (err) {
          console.error(`[Plugin:${p.id}] onVoiceTranscript error:`, err);
        }
      }
    }
  }
}

export const pluginManager = new PluginRegistry();

// Register built-in modular sanctuary plugins
pluginManager.register({
  id: 'auto-ducking',
  name: 'Concurrent Pad Auto-Ducking',
  description:
    'Smoothly attenuates the concurrent worship pad stream by 65% whenever an SDA hymn track plays.',
  version: '1.0.0',
  author: 'Sanctuary Audio Core',
  category: 'audio',
  enabled: true,
  onAudioTick: (ctx) => {
    ctx.setPadDucking(ctx.audio.isPlaying ? 0.35 : 1.0);
  },
});

pluginManager.register({
  id: 'lyric-auto-step',
  name: 'Synced Stanza Progression',
  description:
    'Automatically advances displayed hymn stanzas in sync with local audio playback progress or LRC timestamps.',
  version: '1.0.0',
  author: 'Sanctuary Stage Core',
  category: 'stage',
  enabled: true,
  onAudioTick: (ctx) => {
    if (
      ctx.slide.mode !== 'hymn' ||
      !ctx.audio.isPlaying ||
      ctx.audio.duration <= 0 ||
      !ctx.slide.totalStanzas ||
      ctx.slide.totalStanzas <= 1
    ) {
      return;
    }
    const ratio = Math.min(0.999, ctx.audio.currentTime / ctx.audio.duration);
    const targetIdx = Math.floor(ratio * ctx.slide.totalStanzas);
    if (targetIdx !== ctx.slide.activeStanzaIndex) {
      ctx.stepHymnStanza(targetIdx);
    }
  },
});

pluginManager.register({
  id: 'stage-lower-third',
  name: 'Sanctuary Clock & Reference Lower-Third',
  description:
    'Renders an unobtrusive live service clock and active scripture/hymn indicator in the stage corner.',
  version: '1.0.0',
  author: 'Sanctuary Stage Core',
  category: 'stage',
  enabled: true,
  onSlideChange: (ctx) => {
    const now = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
    ctx.setStageLowerThird(`${now} · ${ctx.slide.title}`);
  },
});

pluginManager.register({
  id: 'dual-language-bible',
  name: 'Dual-Language Parallel Scripture',
  description:
    'Projects a second Bible translation (e.g. Akuapem Twi, Belgian Dutch, German, or downloaded online versions) side-by-side or stacked.',
  version: '1.0.0',
  author: 'Sanctuary Scripture Core',
  category: 'scripture',
  enabled: true,
});
