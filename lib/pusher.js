import Pusher from 'pusher'
import { getPusherConfig } from './env.js'
import { CHANNELS as _CHANNELS, EVENTS as _EVENTS } from './constants.js'

// Re-export from constants.js as the single source of truth.
// Any file can import CHANNELS/EVENTS from either lib/pusher.js or
// lib/constants.js and get the same values.
export { _CHANNELS as CHANNELS, _EVENTS as EVENTS }

/**
 * Server-side Pusher singleton.
 *
 * Initialised lazily on first call to getPusherServer() so that import-time
 * failures only surface when the module is actually used, not at build time.
 *
 * @type {Pusher|null}
 */
let pusherServer = null

/**
 * Returns the Pusher server singleton, creating it on first call.
 *
 * @returns {Pusher} Configured Pusher server instance.
 */
function getPusherServer() {
  if (!pusherServer) {
    const config = getPusherConfig()
    pusherServer = new Pusher({
      appId: config.appId,
      key: config.key,
      secret: config.secret,
      cluster: config.cluster,
      useTLS: true,
    })
  }
  return pusherServer
}

/**
 * Triggers a Pusher event on a channel.
 *
 * Fire-and-forget wrapper — callers should not await if they do not want
 * to block their response on Pusher availability.
 *
 * @param {string} channel - The Pusher channel name.
 * @param {string} event   - The event name.
 * @param {object} data    - The event payload (must be JSON-serialisable).
 * @returns {Promise<void>}
 */
export async function trigger(channel, event, data) {
  await getPusherServer().trigger(channel, event, data)
}

/**
 * Authenticates a Pusher private or presence channel subscription.
 *
 * Call this from the POST /api/pusher/auth route handler.
 *
 * @param {string} socketId - The Pusher socket ID from the client.
 * @param {string} channel  - The channel name to authorise.
 * @returns {object} Pusher auth object to return to the client.
 */
export function authorizeChannel(socketId, channel) {
  return getPusherServer().authorizeChannel(socketId, channel)
}


