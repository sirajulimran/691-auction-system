/**
 * Email Diagnostic Script
 * -----------------------
 * Run from the Vercel dashboard → Settings → Scripts
 *
 * Checks:
 *  1. SMTP env vars are present
 *  2. SMTP connection can be established (verify)
 *  3. Sends a real test email to SMTP_USER
 *  4. Queries email_log for recent failures + their last_error
 */

import nodemailer from 'nodemailer'
import { neon } from '@neondatabase/serverless'

// ── 1. Read env vars ─────────────────────────────────────────────────────────
const REQUIRED = ['DATABASE_URL', 'SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM']

console.log('\n=== 1. SMTP ENV VARS ===')
let anyMissing = false
for (const key of REQUIRED) {
  const val = process.env[key]
  if (!val) {
    console.error(`  MISSING: ${key}`)
    anyMissing = true
  } else {
    // Mask passwords/secrets
    const masked = key.includes('PASS') || key.includes('SECRET')
      ? val.slice(0, 3) + '****'
      : val
    console.log(`  OK: ${key} = ${masked}`)
  }
}

if (anyMissing) {
  console.error('\n  One or more SMTP env vars are missing — cannot continue.')
  process.exit(1)
}

const host   = process.env.SMTP_HOST
const port   = parseInt(process.env.SMTP_PORT, 10)
const user   = process.env.SMTP_USER
const pass   = process.env.SMTP_PASS
const from   = process.env.SMTP_FROM || user
const testTo = process.env.SMTP_TEST_TO || user   // override recipient with SMTP_TEST_TO

// ── 2. Verify SMTP connection ─────────────────────────────────────────────────
console.log(`\n=== 2. SMTP CONNECTION TEST (${host}:${port}) ===`)
const transporter = nodemailer.createTransport({
  host,
  port,
  secure: port === 465,
  auth:   { user, pass },
  tls:    { rejectUnauthorized: true },
})

try {
  await transporter.verify()
  console.log('  SMTP connection: OK')
} catch (err) {
  console.error('  SMTP connection FAILED:', err.message)
  console.error('  Common causes:')
  console.error('    - Wrong SMTP_HOST or SMTP_PORT')
  console.error('    - Wrong SMTP_USER / SMTP_PASS (try an App Password if using Gmail)')
  console.error('    - Port 465 requires secure:true, port 587 uses STARTTLS')
  console.error('    - Vercel outbound SMTP may be blocked — consider using Resend or SendGrid')
  process.exit(1)
}

// ── 3. Send a real test email ─────────────────────────────────────────────────
console.log(`\n=== 3. SEND TEST EMAIL to ${testTo} ===`)
try {
  const info = await transporter.sendMail({
    from,
    to:      testTo,
    subject: '[AuctionCloud] Email Diagnostic Test',
    text:    'This is a test email sent from the AuctionCloud email diagnostic script.',
    html:    `
      <p>This is a <strong>test email</strong> from AuctionCloud.</p>
      <p>If you received this, SMTP is configured correctly.</p>
      <p>Sent: ${new Date().toISOString()}</p>
    `,
  })
  console.log('  Email sent OK — messageId:', info.messageId)
  console.log('  Check your inbox at:', testTo)
} catch (err) {
  console.error('  Send FAILED:', err.message)
  process.exit(1)
}

// ── 4. Check email_log for recent failures ───────────────────────────────────
console.log('\n=== 4. EMAIL LOG (last 20 rows) ===')
try {
  const sql = neon(process.env.DATABASE_URL)
  const rows = await sql`
    SELECT
      id,
      recipient,
      template,
      status,
      attempts,
      last_error,
      created_at
    FROM email_log
    ORDER BY created_at DESC
    LIMIT 20
  `

  if (rows.length === 0) {
    console.log('  No rows in email_log — no emails have been attempted yet.')
  } else {
    const failed  = rows.filter(r => r.status === 'FAILED')
    const sent    = rows.filter(r => r.status === 'SENT')
    const pending = rows.filter(r => r.status === 'PENDING')

    console.log(`  Total rows: ${rows.length}  |  SENT: ${sent.length}  FAILED: ${failed.length}  PENDING: ${pending.length}`)
    console.log('')

    for (const row of rows) {
      const ts  = new Date(row.created_at).toISOString()
      const err = row.last_error ? `  ERROR: ${row.last_error}` : ''
      console.log(`  [${row.status.padEnd(7)}] ${ts}  ${row.template.padEnd(10)}  → ${row.recipient}${err}`)
    }

    if (failed.length > 0) {
      console.log('\n  FAILED email errors summary:')
      for (const row of failed) {
        console.log(`    - ${row.recipient} | ${row.template} | ${row.last_error}`)
      }
    }
  }
} catch (err) {
  console.error('  Could not query email_log:', err.message)
}

console.log('\n=== DONE ===\n')
