// @test-mode: write
/**
 * Feature tests — Mail service.
 *
 * Mocks the nodemailer transport so no real emails are sent.
 * Tests email_log rows are written correctly and that retry logic
 * marks failures appropriately.
 *
 * Traces: FR-22, FR-23, FR-24
 */

import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import { sql } from '../../lib/db.js'
import {
  sendWinnerEmail,
  sendLostEmail,
  sendRestartedEmails,
} from '../../lib/services/mailService.js'
import { createTestUser, createTestAuction, cleanupTestUsers } from '../setup/helpers.js'

// ── Dependency-injection approach ────────────────────────────────────────────
// ESM Module Namespace Object properties are non-writable and non-configurable,
// so vi.spyOn / vi.mock cannot replace them after module evaluation. The correct
// large-scale engineering solution is dependency injection: each public mail
// function accepts an optional _sendMailFn parameter that defaults to the real
// implementation. Tests pass vi.fn() directly — no module mocking needed at all.
const mockSendMail = vi.fn().mockResolvedValue({ messageId: 'default-mock' })

// ── Test fixtures ─────────────────────────────────────────────────────────────
let winner, loser, auction

beforeAll(async () => {
  ;({ user: winner } = await createTestUser())
  ;({ user: loser  } = await createTestUser())
  auction = await createTestAuction(winner.id, { title: 'Mail Test Auction' })
})

afterAll(async () => {
  await cleanupTestUsers('%@test.invalid')
})

// ── Helpers ───────────────────────────────────────────────────────────────────
async function getLatestEmailLog(recipientEmail) {
  const rows = await sql`
    SELECT * FROM email_log
    WHERE recipient = ${recipientEmail}
    ORDER BY created_at DESC
    LIMIT 1
  `
  return rows[0] ?? null
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('sendWinnerEmail (FR-22)', () => {
  it('sends an email and writes a SENT email_log row', async () => {
    mockSendMail.mockResolvedValueOnce({ messageId: 'test-winner-id' })

    await sendWinnerEmail(auction, winner, 500, mockSendMail)
    await new Promise((r) => setTimeout(r, 50))

    expect(mockSendMail).toHaveBeenCalledTimes(1)
    const call = mockSendMail.mock.calls[0][0]
    expect(call.to).toBe(winner.email)
    expect(call.subject).toContain('won')

    const logRow = await getLatestEmailLog(winner.email)
    expect(logRow).not.toBeNull()
    expect(logRow.status).toBe('SENT')
    expect(logRow.template).toBe('WINNER')
  })

  it('writes a FAILED email_log row when transport throws', async () => {
    mockSendMail.mockRejectedValueOnce(new Error('SMTP connection refused'))

    await sendWinnerEmail(auction, winner, 500, mockSendMail)
    await new Promise((r) => setTimeout(r, 50))

    const logRow = await getLatestEmailLog(winner.email)
    expect(logRow).not.toBeNull()
    expect(logRow.status).toBe('FAILED')
    expect(logRow.last_error).toContain('SMTP connection refused')
  })
})

describe('sendLostEmail (FR-23)', () => {
  beforeAll(() => { mockSendMail.mockClear() })

  it('sends a loser notification email and logs SENT', async () => {
    mockSendMail.mockResolvedValueOnce({ messageId: 'test-loser-id' })

    await sendLostEmail(auction, loser, 500, mockSendMail)
    await new Promise((r) => setTimeout(r, 50))

    expect(mockSendMail).toHaveBeenCalledTimes(1)
    const call = mockSendMail.mock.calls[0][0]
    expect(call.to).toBe(loser.email)
    expect(call.subject).toContain('outbid')

    const logRow = await getLatestEmailLog(loser.email)
    expect(logRow.status).toBe('SENT')
    expect(logRow.template).toBe('LOSER')
  })
})

describe('sendRestartedEmails (FR-24)', () => {
  beforeAll(() => { mockSendMail.mockClear() })

  it('sends restart notification to every provided bidder', async () => {
    mockSendMail.mockResolvedValue({ messageId: 'test-restart-id' })

    await sendRestartedEmails(auction, [winner, loser], mockSendMail)
    await new Promise((r) => setTimeout(r, 100))

    // One call per recipient
    expect(mockSendMail).toHaveBeenCalledTimes(2)

    const recipients = mockSendMail.mock.calls.map((c) => c[0].to)
    expect(recipients).toContain(winner.email)
    expect(recipients).toContain(loser.email)

    const winnerLog = await getLatestEmailLog(winner.email)
    expect(winnerLog.template).toBe('RESTARTED')
    expect(winnerLog.status).toBe('SENT')
  })
})
