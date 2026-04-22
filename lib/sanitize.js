/**
 * lib/sanitize.js
 * Input sanitization helpers applied to all user-supplied text before DB insertion.
 *
 * These are defence-in-depth helpers. SQL injection is already prevented by the
 * Neon tagged-template driver. These functions guard against stored XSS and
 * excessive whitespace that could slip past Zod's string trimming.
 */

/**
 * Trims leading/trailing whitespace and strips HTML tags from a string.
 * Designed for user-supplied text fields: name, auction title, description.
 *
 * @param {string} str - The raw user-supplied string.
 * @returns {string}   The sanitized string, safe for storage.
 */
export function sanitizeString(str) {
  if (typeof str !== 'string') return ''
  // 1. Trim whitespace.
  let out = str.trim()
  // 2. Strip any HTML/XML tags — prevents stored XSS.
  out = out.replace(/<[^>]*>/g, '')
  // 3. Collapse internal runs of whitespace to a single space.
  out = out.replace(/\s+/g, ' ')
  return out
}

/**
 * Sanitizes an object's string fields in-place, returning a new object.
 * Only processes keys present in the allowList.
 *
 * @param {object}   data      - The raw data object from Zod validation output.
 * @param {string[]} allowList - Keys to sanitize (e.g. ['name', 'title', 'description']).
 * @returns {object} A shallow copy of data with sanitized string fields.
 */
export function sanitizeFields(data, allowList) {
  const out = { ...data }
  for (const key of allowList) {
    if (typeof out[key] === 'string') {
      out[key] = sanitizeString(out[key])
    }
  }
  return out
}
