/**
 * Mock for `next/server` — lets route handlers be imported and called
 * directly in Vitest (plain Node.js) without the Next.js runtime.
 *
 * NextResponse extends the native Response API with a static .json() helper
 * and cookie management. We replicate just enough for tests to work.
 */

export class NextResponse extends Response {
  constructor(body, init = {}) {
    super(body, init)
    this._cookies = new Map()
  }

  get cookies() {
    const self = this
    return {
      set(name, value, options = {}) {
        self._cookies.set(name, { value, ...options })
        // Append Set-Cookie header so tests can assert on it.
        const existing = self.headers.get('set-cookie') || ''
        const parts = [`${name}=${value}`]
        if (options.path)                   parts.push(`Path=${options.path}`)
        if (options.maxAge != null)         parts.push(`Max-Age=${options.maxAge}`)
        if (options.httpOnly)               parts.push('HttpOnly')
        if (options.secure)                 parts.push('Secure')
        if (options.sameSite)               parts.push(`SameSite=${options.sameSite}`)
        const newCookie = parts.join('; ')
        // headers is immutable on native Response — use a workaround
        Object.defineProperty(self, '_setCookieHeader',
          { value: existing ? `${existing}, ${newCookie}` : newCookie, writable: true, configurable: true })
      },
      get(name) {
        return self._cookies.get(name)
      },
      delete(name, options = {}) {
        self._cookies.delete(name)
        const parts = [`${name}=`]
        if (options.path) parts.push(`Path=${options.path}`)
        parts.push('Max-Age=0')
        parts.push('Expires=Thu, 01 Jan 1970 00:00:00 GMT')
        Object.defineProperty(self, '_setCookieHeader',
          { value: parts.join('; '), writable: true, configurable: true })
      },
    }
  }

  // Override headers.get to return our custom Set-Cookie header.
  get headers() {
    const base = super.headers
    const self = this
    return new Proxy(base, {
      get(target, prop) {
        if (prop === 'get') {
          return (name) => {
            if (name.toLowerCase() === 'set-cookie' && self._setCookieHeader) {
              return self._setCookieHeader
            }
            return target.get(name)
          }
        }
        const val = target[prop]
        return typeof val === 'function' ? val.bind(target) : val
      },
    })
  }

  static json(data, init = {}) {
    const body = JSON.stringify(data)
    const res = new NextResponse(body, {
      ...init,
      headers: {
        'content-type': 'application/json',
        ...(init.headers || {}),
      },
    })
    return res
  }

  static redirect(url, init = {}) {
    const status = init.status || 307
    return new NextResponse(null, {
      ...init,
      status,
      headers: { location: String(url), ...(init.headers || {}) },
    })
  }

  static next(init = {}) {
    return new NextResponse(null, { status: 200, ...init })
  }
}

export class NextRequest extends Request {
  constructor(input, init = {}) {
    super(input, init)
    this._url = typeof input === 'string' ? new URL(input) : new URL(input.url)
  }

  get nextUrl() {
    return this._url
  }

  get cookies() {
    const cookieHeader = this.headers.get('cookie') || ''
    const map = new Map()
    cookieHeader.split(';').forEach((part) => {
      const [k, ...v] = part.trim().split('=')
      if (k) map.set(k.trim(), { value: v.join('=') })
    })
    return {
      get: (name) => map.get(name),
      getAll: () => [...map.entries()].map(([name, obj]) => ({ name, ...obj })),
    }
  }
}
