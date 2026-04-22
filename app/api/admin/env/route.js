import { withAdmin } from '../../../../lib/withAdmin.js'
import { jsonSuccess } from '../../../../lib/response.js'

/**
 * Canonical list of every environment variable required by the system.
 * Grouped by category for the Settings → Environment tab.
 * Source of truth: System Design §16.
 * Values are NEVER returned — only boolean presence (FR-29, NFR-13).
 *
 * @type {Array<{category: string, vars: string[]}>}
 */
const ENV_GROUPS = [
  {
    category: 'Auth',
    vars: ['JWT_SECRET', 'JWT_EXPIRY'],
  },
  {
    category: 'Database',
    vars: ['DATABASE_URL', 'TEST_DATABASE_URL'],
  },
  {
    category: 'Pusher',
    vars: [
      'PUSHER_APP_ID',
      'PUSHER_KEY',
      'PUSHER_SECRET',
      'PUSHER_CLUSTER',
      'NEXT_PUBLIC_PUSHER_KEY',
      'NEXT_PUBLIC_PUSHER_CLUSTER',
    ],
  },
  {
    category: 'SMTP',
    vars: ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'],
  },
  {
    category: 'Cron',
    vars: ['CRON_SECRET'],
  },
  {
    category: 'Admin Safety',
    vars: ['ADMIN_RESET_PASSPHRASE'],
  },
  {
    category: 'App',
    vars: ['NEXT_PUBLIC_APP_URL'],
  },
]

/**
 * GET /api/admin/env
 *
 * Returns the presence (set / unset) of every required environment variable,
 * grouped by category. Secret values are NEVER included in the response.
 *
 * @param {Request} request - Incoming request (must carry admin JWT).
 * @returns {Response} 200 with grouped env status and missing count.
 */
async function handler(request) {
  const groups = ENV_GROUPS.map((group) => ({
    category: group.category,
    vars: group.vars.map((key) => ({
      key,
      set: Boolean(process.env[key] && process.env[key].trim() !== ''),
    })),
  }))

  const allVars   = groups.flatMap((g) => g.vars)
  const total     = allVars.length
  const missing   = allVars.filter((v) => !v.set).length

  return jsonSuccess({ groups, total, missing })
}

export const GET = withAdmin(handler)
