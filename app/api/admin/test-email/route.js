/**
 * POST /api/admin/test-email
 *
 * Sends a test email using one of the three real templates (WINNER, LOSER,
 * RESTARTED) to a given address. Useful for verifying SMTP config in
 * production without waiting for an auction to close.
 *
 * Body: { template: 'WINNER' | 'LOSER' | 'RESTARTED', to: string }
 */

import { withAdmin } from '@/lib/withAdmin.js'
import { jsonSuccess, jsonError } from '@/lib/response.js'
import { sendMail } from '@/lib/mail.js'
import { auctionWinner, auctionLost, auctionRestarted, newAuction, newBid } from '@/lib/mailTemplates.js'
import { sql } from '@/lib/db.js'

const TEMPLATES = ['WINNER', 'LOSER', 'RESTARTED', 'NEW_AUCTION', 'NEW_BID']

const MOCK_AUCTION = {
  id:             '00000000-test-0000-0000-000000000000',
  title:          'Test Auction — SMTP Verification',
  close_at:       new Date(Date.now() + 5 * 60 * 1000).toISOString(),
  starting_price: 100.00,
}

const MOCK_AMOUNT    = 250.00
const MOCK_BID_COUNT = 7
const APP_URL        = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

export const POST = withAdmin(async (req, _ctx, admin) => {
  let body
  try { body = await req.json() } catch { return jsonError('Invalid JSON body', 'BAD_REQUEST', 400) }

  const { template, to } = body ?? {}

  if (!TEMPLATES.includes(template)) {
    return jsonError(`template must be one of: ${TEMPLATES.join(', ')}`, 'VALIDATION_ERROR', 422)
  }

  const recipient = (to ?? '').trim()
  if (!recipient || !recipient.includes('@')) {
    return jsonError('Valid "to" email address is required.', 'VALIDATION_ERROR', 422)
  }

  // Build the email using the real template functions.
  let compiled
  if (template === 'WINNER') {
    compiled = auctionWinner({
      auctionTitle:  MOCK_AUCTION.title,
      winnerName:    admin?.name ?? 'Admin',
      winningAmount: MOCK_AMOUNT,
      auctionUrl:    `${APP_URL}/auctions/${MOCK_AUCTION.id}`,
    })
  } else if (template === 'LOSER') {
    compiled = auctionLost({
      auctionTitle: MOCK_AUCTION.title,
      winnerAmount: MOCK_AMOUNT,
      auctionUrl:   `${APP_URL}/auctions`,
    })
  } else if (template === 'NEW_AUCTION') {
    compiled = newAuction({
      auctionTitle:  MOCK_AUCTION.title,
      sellerName:    admin?.name ?? 'Admin',
      startingPrice: MOCK_AUCTION.starting_price,
      closeAt:       MOCK_AUCTION.close_at,
      auctionUrl:    `${APP_URL}/auctions/${MOCK_AUCTION.id}`,
    })
  } else if (template === 'NEW_BID') {
    compiled = newBid({
      auctionTitle: MOCK_AUCTION.title,
      bidderName:   admin?.name ?? 'Admin',
      bidAmount:    MOCK_AMOUNT,
      bidCount:     MOCK_BID_COUNT,
      closeAt:      MOCK_AUCTION.close_at,
      auctionUrl:   `${APP_URL}/auctions/${MOCK_AUCTION.id}`,
    })
  } else {
    compiled = auctionRestarted({
      auctionTitle: MOCK_AUCTION.title,
      newCloseAt:   MOCK_AUCTION.close_at,
      auctionUrl:   `${APP_URL}/auctions/${MOCK_AUCTION.id}`,
    })
  }

  const subject = `[TEST] ${compiled.subject}`

  // Log to email_log so it appears in the audit trail.
  let logId = null
  try {
    const rows = await sql`
      INSERT INTO email_log (user_id, template, recipient, subject, status)
      VALUES (${admin?.id ?? null}, ${template}, ${recipient}, ${subject}, 'PENDING')
      RETURNING id
    `
    logId = rows[0]?.id
  } catch (dbErr) {
    console.error('[test-email] email_log INSERT failed:', dbErr?.message)
  }

  // Send using the real transporter — same path as production.
  try {
    await sendMail({ to: recipient, subject, html: compiled.html, text: compiled.text })

    if (logId) {
      await sql`UPDATE email_log SET status = 'SENT', sent_at = NOW() WHERE id = ${logId}`
    }

    return jsonSuccess({ sent: true, to: recipient, template, logId })
  } catch (err) {
    console.error('[test-email] send failed | message:', err?.message, '| code:', err?.code, '| responseCode:', err?.responseCode, '| response:', err?.response)

    if (logId) {
      await sql`
        UPDATE email_log
        SET status = 'FAILED', last_error = ${err?.message ?? 'Unknown'}, attempts = attempts + 1
        WHERE id = ${logId}
      `
    }

    return jsonError(
      `SMTP send failed: ${err?.message ?? 'Unknown error'} (code: ${err?.code ?? '—'})`,
      'MAIL_ERROR',
      502
    )
  }
})
