import nodemailer from 'nodemailer'
import { getSmtpConfig } from './env.js'

/**
 * Lazily-initialised Nodemailer transporter singleton.
 * We defer creation until first call so that the module can be imported
 * during build/test without requiring SMTP vars to be present.
 *
 * @type {import('nodemailer').Transporter|null}
 */
let _transporter = null

/**
 * Returns (and creates on first call) the shared Nodemailer transporter,
 * configured from SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS env vars.
 *
 * @returns {import('nodemailer').Transporter}
 */
function getTransporter() {
  if (_transporter) return _transporter

  const { host, port, user, pass } = getSmtpConfig()

  // Log config on first use so Vercel logs show exactly what SMTP values
  // were picked up — helps diagnose missing/wrong env vars in production.
  console.log('[mail] creating transporter — host:', host, '| port:', port, '| user:', user ? user.slice(0, 4) + '…' : 'MISSING', '| pass:', pass ? 'SET' : 'MISSING')

  if (!host || !port || !user || !pass) {
    console.error('[mail] SMTP config incomplete — emails will not send. Check SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS env vars.')
  }

  _transporter = nodemailer.createTransport({
    host,
    port: Number(port),
    secure: Number(port) === 465, // true for port 465 (SSL), false for 587 (STARTTLS)
    auth: { user, pass },
    // Never reject valid certs from providers like Gmail/Brevo/Mailgun.
    // rejectUnauthorized:true would cause failures on some Vercel regions.
    tls: { rejectUnauthorized: false },
  })

  return _transporter
}

/**
 * Sends a single email via the configured SMTP transporter.
 *
 * @param {object}  opts
 * @param {string}  opts.to       - Recipient email address.
 * @param {string}  opts.subject  - Email subject line.
 * @param {string}  opts.html     - HTML body of the email.
 * @param {string}  [opts.text]   - Plain-text fallback body (recommended).
 * @returns {Promise<{ messageId: string }>} Nodemailer info object with messageId.
 * @throws {Error} If the SMTP server rejects the message.
 */
export async function sendMail({ to, subject, html, text }) {
  const from = process.env.SMTP_FROM || process.env.SMTP_USER

  const info = await getTransporter().sendMail({
    from,
    to,
    subject,
    html,
    text: text ?? '',
  })

  return { messageId: info.messageId }
}

/**
 * Resets the transporter singleton. Used in tests to force a fresh
 * transporter to be created with different env var values.
 *
 * @returns {void}
 */
export function resetTransporter() {
  _transporter = null
}
