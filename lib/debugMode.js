/**
 * @module lib/debugMode
 * @description Client-safe debug mode flag.
 *
 * NEXT_PUBLIC_* variables are inlined by the Next.js compiler at build time,
 * making them available in Client Components without an API call.
 *
 * Import this module in any Client Component that needs to conditionally
 * render debug-only UI (docs links, Settings/Tests sidebar items, etc.).
 *
 * Server Components / Route Handlers should use isDebugMode() from lib/env.js.
 *
 * Usage:
 *   import { DEBUG_MODE } from '@/lib/debugMode'
 *   if (DEBUG_MODE) { ... }
 */

/**
 * True when NEXT_PUBLIC_DEBUG_MODE is set to the string "true".
 * Evaluated once at module load — safe to use in conditional rendering.
 *
 * @type {boolean}
 */
export const DEBUG_MODE = process.env.NEXT_PUBLIC_DEBUG_MODE === 'true'
