/**
 * @fileoverview Email template functions for AuctionCloud AS.
 *
 * Each export returns { subject, html, text } ready to pass directly into
 * sendMail(). Templates use clean inline CSS with no external dependencies.
 * Plain-text fallbacks are always provided for accessibility and spam filters.
 *
 * Templates:
 *  - auctionWinner    — FR-22: notify the auction winner
 *  - auctionLost      — FR-23: notify losing bidders
 *  - auctionRestarted — FR-24: notify registered bidders the auction extended
 *  - newAuction       — FR-32: notify all users when a new auction goes live
 *  - newBid           — FR-33: notify auction creator + prior bidders on each new bid
 */

/** @constant {string} Brand colour used in all email headers */
const BRAND = '#E87C3E'
/** @constant {string} Dark background for header strip */
const BG_DARK = '#111113'
/** @constant {string} Body background */
const BG_BODY = '#0A0A0B'
/** @constant {string} Body text colour */
const TEXT_MAIN = '#FAFAFA'
/** @constant {string} Muted text colour */
const TEXT_MUTED = '#A1A1AA'

/**
 * Shared wrapper that gives every template a consistent branded shell.
 *
 * @param {object} opts
 * @param {string} opts.preheader - Invisible preview text shown in email client list view.
 * @param {string} opts.headline  - Bold header text inside the email body.
 * @param {string} opts.body      - Inner HTML content (paragraphs, amounts, links).
 * @param {string} opts.cta       - CTA button label.
 * @param {string} opts.ctaUrl    - CTA button URL.
 * @returns {string} Full HTML string.
 */
function shell({ preheader, headline, body, cta, ctaUrl }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${headline}</title>
</head>
<body style="margin:0;padding:0;background:${BG_BODY};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
  <!-- preheader (hidden) -->
  <span style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${preheader}&nbsp;</span>

  <table width="100%" cellpadding="0" cellspacing="0" style="background:${BG_BODY};padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="580" cellpadding="0" cellspacing="0" style="background:${BG_DARK};border-radius:8px;overflow:hidden;border:1px solid #27272A;">

          <!-- Header -->
          <tr>
            <td style="background:${BG_DARK};padding:24px 32px;border-bottom:2px solid ${BRAND};">
              <span style="font-size:20px;font-weight:700;color:${BRAND};letter-spacing:-0.02em;">AuctionCloud</span>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 16px;font-size:22px;font-weight:700;color:${TEXT_MAIN};line-height:1.3;">${headline}</h1>
              ${body}
            </td>
          </tr>

          <!-- CTA -->
          <tr>
            <td style="padding:0 32px 32px;">
              <a href="${ctaUrl}"
                style="display:inline-block;background:${BRAND};color:#0A0A0B;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:6px;">
                ${cta}
              </a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 32px;border-top:1px solid #27272A;">
              <p style="margin:0;font-size:12px;color:${TEXT_MUTED};">
                You received this email because you have an account on AuctionCloud.
                If you believe this was sent in error, please ignore it.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

// ─── Template helpers ───────────────────────────────────────────────────────

/**
 * Formats a numeric amount as a currency string (USD).
 *
 * @param {number|string} amount
 * @returns {string} e.g. "$1,234.50"
 */
function formatAmount(amount) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(amount))
}

/**
 * Formats a Date or ISO string for display in emails.
 *
 * @param {Date|string} date
 * @returns {string} e.g. "17 Apr 2026 at 14:30 UTC"
 */
function formatDate(date) {
  return new Date(date).toUTCString().replace('GMT', 'UTC')
}

// ─── Exported Templates ─────────────────────────────────────────────────────

/**
 * Email sent to the auction winner when the auction closes with a winning bid.
 * Traces to FR-22.
 *
 * @param {object} opts
 * @param {string} opts.auctionTitle  - Title of the auction.
 * @param {string} opts.winnerName    - Display name of the winner.
 * @param {number} opts.winningAmount - Final winning bid amount.
 * @param {string} opts.auctionUrl    - Absolute URL to the auction detail page.
 * @returns {{ subject: string, html: string, text: string }}
 */
export function auctionWinner({ auctionTitle, winnerName, winningAmount, auctionUrl }) {
  const formattedAmount = formatAmount(winningAmount)

  const body = `
    <p style="margin:0 0 12px;font-size:15px;color:${TEXT_MUTED};line-height:1.6;">
      Congratulations <strong style="color:${TEXT_MAIN};">${winnerName}</strong>!
      You won the auction for:
    </p>
    <p style="margin:0 0 20px;font-size:18px;font-weight:700;color:${TEXT_MAIN};">
      ${auctionTitle}
    </p>
    <table style="background:#18181B;border-radius:6px;padding:16px 20px;width:100%;margin-bottom:20px;" cellpadding="0" cellspacing="0">
      <tr>
        <td style="font-size:13px;color:${TEXT_MUTED};">Winning Bid</td>
        <td style="font-size:20px;font-weight:700;color:${BRAND};text-align:right;">${formattedAmount}</td>
      </tr>
    </table>
    <p style="margin:0;font-size:14px;color:${TEXT_MUTED};line-height:1.6;">
      Our team will be in touch regarding next steps. Click below to view your auction.
    </p>
  `

  const text = `Congratulations ${winnerName}! You won "${auctionTitle}" with a bid of ${formattedAmount}. View your auction: ${auctionUrl}`

  return {
    subject: `You won: ${auctionTitle}`,
    html: shell({ preheader: `You won the auction for ${auctionTitle}!`, headline: 'You won the auction!', body, cta: 'View Auction', ctaUrl: auctionUrl }),
    text,
  }
}

/**
 * Email sent to losing bidders when the auction closes and they did not win.
 * Traces to FR-23.
 *
 * @param {object} opts
 * @param {string} opts.auctionTitle   - Title of the auction.
 * @param {number} opts.winnerAmount   - The winning bid amount.
 * @param {string} opts.auctionUrl     - Absolute URL to the auction detail page.
 * @returns {{ subject: string, html: string, text: string }}
 */
export function auctionLost({ auctionTitle, winnerAmount, auctionUrl }) {
  const formattedAmount = formatAmount(winnerAmount)

  const body = `
    <p style="margin:0 0 12px;font-size:15px;color:${TEXT_MUTED};line-height:1.6;">
      Unfortunately you did not win the auction for:
    </p>
    <p style="margin:0 0 20px;font-size:18px;font-weight:700;color:${TEXT_MAIN};">
      ${auctionTitle}
    </p>
    <table style="background:#18181B;border-radius:6px;padding:16px 20px;width:100%;margin-bottom:20px;" cellpadding="0" cellspacing="0">
      <tr>
        <td style="font-size:13px;color:${TEXT_MUTED};">Winning Bid</td>
        <td style="font-size:20px;font-weight:700;color:${TEXT_MAIN};text-align:right;">${formattedAmount}</td>
      </tr>
    </table>
    <p style="margin:0;font-size:14px;color:${TEXT_MUTED};line-height:1.6;">
      Better luck next time! Browse other active auctions below.
    </p>
  `

  const text = `You did not win the auction for "${auctionTitle}". The winning bid was ${formattedAmount}. Browse auctions: ${auctionUrl}`

  return {
    subject: `You were outbid: ${auctionTitle}`,
    html: shell({ preheader: `The auction for ${auctionTitle} has ended`, headline: 'Auction ended', body, cta: 'Browse Auctions', ctaUrl: auctionUrl }),
    text,
  }
}

/**
 * Email sent to all registered bidders when an auction is restarted (no bids).
 * Traces to FR-24.
 *
 * @param {object} opts
 * @param {string} opts.auctionTitle - Title of the auction.
 * @param {Date|string} opts.newCloseAt - New close timestamp after restart.
 * @param {string} opts.auctionUrl   - Absolute URL to the auction detail page.
 * @returns {{ subject: string, html: string, text: string }}
 */
/**
 * Email sent to ALL active users when a new auction is listed.
 * Traces to FR-32.
 *
 * @param {object} opts
 * @param {string} opts.auctionTitle    - Title of the new auction.
 * @param {string} opts.sellerName      - Display name of the seller.
 * @param {number} opts.startingPrice   - Opening bid floor.
 * @param {Date|string} opts.closeAt    - When the auction closes.
 * @param {string} opts.auctionUrl      - Absolute URL to the auction detail page.
 * @returns {{ subject: string, html: string, text: string }}
 */
export function newAuction({ auctionTitle, sellerName, startingPrice, closeAt, auctionUrl }) {
  const formattedPrice = formatAmount(startingPrice)
  const formattedDate  = formatDate(closeAt)

  const body = `
    <p style="margin:0 0 12px;font-size:15px;color:${TEXT_MUTED};line-height:1.6;">
      A new auction has just gone live on AuctionCloud:
    </p>
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;color:${TEXT_MAIN};">
      ${auctionTitle}
    </p>
    <table style="background:#18181B;border-radius:6px;padding:16px 20px;width:100%;margin-bottom:20px;" cellpadding="0" cellspacing="0">
      <tr>
        <td style="font-size:13px;color:${TEXT_MUTED};padding-bottom:8px;">Listed by</td>
        <td style="font-size:14px;font-weight:600;color:${TEXT_MAIN};text-align:right;padding-bottom:8px;">${sellerName}</td>
      </tr>
      <tr>
        <td style="font-size:13px;color:${TEXT_MUTED};padding-bottom:8px;">Starting Price</td>
        <td style="font-size:20px;font-weight:700;color:${BRAND};text-align:right;padding-bottom:8px;">${formattedPrice}</td>
      </tr>
      <tr>
        <td style="font-size:13px;color:${TEXT_MUTED};">Closes</td>
        <td style="font-size:14px;font-weight:600;color:${TEXT_MAIN};text-align:right;">${formattedDate}</td>
      </tr>
    </table>
    <p style="margin:0;font-size:14px;color:${TEXT_MUTED};line-height:1.6;">
      Be the first to place a bid — click below to view the auction.
    </p>
  `

  const text = `New auction live: "${auctionTitle}" by ${sellerName}. Starting at ${formattedPrice}, closes ${formattedDate}. View it: ${auctionUrl}`

  return {
    subject: `New auction: ${auctionTitle}`,
    html: shell({ preheader: `${auctionTitle} is now live — starting at ${formattedPrice}`, headline: 'New auction live!', body, cta: 'View Auction', ctaUrl: auctionUrl }),
    text,
  }
}

/**
 * Email sent to the auction creator and all previous bidders when a new bid is placed.
 * Traces to FR-33.
 *
 * @param {object} opts
 * @param {string} opts.auctionTitle  - Title of the auction.
 * @param {string} opts.bidderName    - Display name of the person who placed the bid.
 * @param {number} opts.bidAmount     - The new bid amount.
 * @param {number} opts.bidCount      - Total number of bids on the auction so far.
 * @param {Date|string} opts.closeAt  - When the auction closes.
 * @param {string} opts.auctionUrl    - Absolute URL to the auction detail page.
 * @returns {{ subject: string, html: string, text: string }}
 */
export function newBid({ auctionTitle, bidderName, bidAmount, bidCount, closeAt, auctionUrl }) {
  const formattedAmount = formatAmount(bidAmount)
  const formattedDate   = formatDate(closeAt)

  const body = `
    <p style="margin:0 0 12px;font-size:15px;color:${TEXT_MUTED};line-height:1.6;">
      A new bid has been placed on:
    </p>
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;color:${TEXT_MAIN};">
      ${auctionTitle}
    </p>
    <table style="background:#18181B;border-radius:6px;padding:16px 20px;width:100%;margin-bottom:20px;" cellpadding="0" cellspacing="0">
      <tr>
        <td style="font-size:13px;color:${TEXT_MUTED};padding-bottom:8px;">Bid by</td>
        <td style="font-size:14px;font-weight:600;color:${TEXT_MAIN};text-align:right;padding-bottom:8px;">${bidderName}</td>
      </tr>
      <tr>
        <td style="font-size:13px;color:${TEXT_MUTED};padding-bottom:8px;">Current Bid</td>
        <td style="font-size:20px;font-weight:700;color:${BRAND};text-align:right;padding-bottom:8px;">${formattedAmount}</td>
      </tr>
      <tr>
        <td style="font-size:13px;color:${TEXT_MUTED};padding-bottom:8px;">Total Bids</td>
        <td style="font-size:14px;font-weight:600;color:${TEXT_MAIN};text-align:right;padding-bottom:8px;">${bidCount}</td>
      </tr>
      <tr>
        <td style="font-size:13px;color:${TEXT_MUTED};">Closes</td>
        <td style="font-size:14px;font-weight:600;color:${TEXT_MAIN};text-align:right;">${formattedDate}</td>
      </tr>
    </table>
    <p style="margin:0;font-size:14px;color:${TEXT_MUTED};line-height:1.6;">
      Stay ahead — place your bid before the auction closes.
    </p>
  `

  const text = `New bid on "${auctionTitle}" by ${bidderName}: ${formattedAmount}. Closes ${formattedDate}. View auction: ${auctionUrl}`

  return {
    subject: `New bid on: ${auctionTitle}`,
    html: shell({ preheader: `${bidderName} bid ${formattedAmount} on ${auctionTitle}`, headline: 'New bid placed!', body, cta: 'View Auction', ctaUrl: auctionUrl }),
    text,
  }
}

export function auctionRestarted({ auctionTitle, newCloseAt, auctionUrl }) {
  const formattedDate = formatDate(newCloseAt)

  const body = `
    <p style="margin:0 0 12px;font-size:15px;color:${TEXT_MUTED};line-height:1.6;">
      The following auction received no bids and has been extended for another
      <strong style="color:${TEXT_MAIN};">5 minutes</strong>:
    </p>
    <p style="margin:0 0 20px;font-size:18px;font-weight:700;color:${TEXT_MAIN};">
      ${auctionTitle}
    </p>
    <table style="background:#18181B;border-radius:6px;padding:16px 20px;width:100%;margin-bottom:20px;" cellpadding="0" cellspacing="0">
      <tr>
        <td style="font-size:13px;color:${TEXT_MUTED};">New Close Time</td>
        <td style="font-size:15px;font-weight:600;color:${BRAND};text-align:right;">${formattedDate}</td>
      </tr>
    </table>
    <p style="margin:0;font-size:14px;color:${TEXT_MUTED};line-height:1.6;">
      Don&apos;t miss your chance — place a bid before the auction closes!
    </p>
  `

  const text = `The auction "${auctionTitle}" has been extended. New close time: ${formattedDate}. Place a bid: ${auctionUrl}`

  return {
    subject: `Auction extended: ${auctionTitle}`,
    html: shell({ preheader: `${auctionTitle} has been extended for another 5 minutes`, headline: 'Auction extended!', body, cta: 'Place a Bid', ctaUrl: auctionUrl }),
    text,
  }
}
