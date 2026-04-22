/**
 * Mock for `next/headers` — provides cookies() and headers() stubs so
 * route handlers that call them don't crash in the Vitest environment.
 */

export function cookies() {
  return {
    get:    () => undefined,
    set:    () => {},
    delete: () => {},
    getAll: () => [],
  }
}

export function headers() {
  return new Headers()
}
