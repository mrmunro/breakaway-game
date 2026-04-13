/**
 * Single source for the full-rink bitmap: URL (Vite) + Phaser cache key.
 * Loaded once in PreloadScene; displayed once via addFullRinkBackdrop (createRink.ts).
 */
import fullRinkBgUrl from '../../assets/full-size-rink.png?url';

export const FULL_RINK_TEXTURE_KEY = 'full_rink_bg' as const;

export { fullRinkBgUrl };
