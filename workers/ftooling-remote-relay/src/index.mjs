// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Cloudflare Worker entry point: stateless OAuth PKCE broker (Google, GitHub,
// fast OIDC) and blind E2EE WebSocket relay dispatch to BlindRelayRoom DO.

import {
  constantTimeEqual,
  openStatePayload,
  parseCookies,
  pkceChallengeS256,
  randomToken,
  sealStatePayload,
  signJwt,
  verifyJwt,
} from './jwt.mjs'
import {
  exchangeCodeForIdentity,
  getProviderConfig,
  isAllowedRedirectTarget,
  listConfiguredProviders,
} from './oauth.mjs'
import { BlindRelayRoom } from './relay-room.mjs'

export { BlindRelayRoom }

const SESSION_COOKIE = 'ft_remote_session'
const STATE_COOKIE = 'ft_remote_oauth_state'
const SESSION_TTL_SECONDS = 7 * 24 * 3600
const WS_TOKEN_TTL_SECONDS = 300
const STATE_TTL_MS = 10 * 60 * 1000

function allowedCorsOrigin(request, env) {
  const origin = request.headers.get('origin')
  if (!origin) return null
  const configured = (env.ALLOWED_ORIGINS || 'https://ftooling.dev')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (configured.includes(origin)) return origin
  if (
    env.ALLOW_DEV_ORIGINS === '1' &&
    /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)
  ) {
    return origin
  }
  return null
}

function corsHeaders(origin) {
  if (!origin) return {}
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-credentials': 'true',
    'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
    'access-control-allow-headers': 'authorization, content-type',
    vary: 'Origin',
  }
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extraHeaders,
    },
  })
}

function formatCookie(name, value, { maxAge, sameSite = 'Lax', httpOnly = true, secure = true, path = '/' }) {
  const parts = [`${name}=${value}`, `Path=${path}`, `SameSite=${sameSite}`]
  if (typeof maxAge === 'number') parts.push(`Max-Age=${maxAge}`)
  if (httpOnly) parts.push('HttpOnly')
  if (secure) parts.push('Secure')
  return parts.join('; ')
}

async function readAuthenticatedClaims(request, env) {
  const auth = request.headers.get('authorization') || ''
  if (auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim()
    const claims = await verifyJwt(token, env.JWT_SIGNING_KEY)
    if (claims && claims.sub) return claims
  }
  const cookies = parseCookies(request.headers.get('cookie') || '')
  if (cookies[SESSION_COOKIE]) {
    const claims = await verifyJwt(cookies[SESSION_COOKIE], env.JWT_SIGNING_KEY)
    if (claims && claims.sub) return claims
  }
  return null
}

function extractWsToken(request, url) {
  const auth = request.headers.get('authorization') || ''
  if (auth.startsWith('Bearer ')) {
    return auth.slice(7).trim()
  }
  const queryToken = url.searchParams.get('token')
  if (queryToken) return queryToken.trim()
  const proto = request.headers.get('sec-websocket-protocol') || ''
  for (const part of proto.split(',')) {
    const trimmed = part.trim()
    if (trimmed.startsWith('fcode-auth.')) {
      return trimmed.slice('fcode-auth.'.length)
    }
  }
  return ''
}

function buildCookieSecureFlag(url, env) {
  if (env.ALLOW_INSECURE_LOCAL_COOKIE === '1' && url.protocol === 'http:') return false
  return true
}

export async function handleRequest(request, env, ctx = {}) {
  const url = new URL(request.url)
  const origin = allowedCorsOrigin(request, env)
  const cors = corsHeaders(origin)
  const fetchImpl = ctx.fetchImpl || fetch

  if (request.method === 'OPTIONS') {
    if (!origin) return new Response(null, { status: 403 })
    return new Response(null, { status: 204, headers: cors })
  }

  if (url.pathname === '/healthz') {
    return jsonResponse(
      {
        status: 'ok',
        service: 'ftooling-remote-relay',
        zero_data: true,
        providers: listConfiguredProviders(env).map((p) => p.id),
      },
      200,
      cors,
    )
  }

  if (url.pathname === '/auth/providers' && request.method === 'GET') {
    return jsonResponse({ providers: listConfiguredProviders(env) }, 200, cors)
  }

  if (url.pathname.startsWith('/auth/login/') && request.method === 'GET') {
    const providerId = url.pathname.slice('/auth/login/'.length).replace(/\/+$/, '')
    const provider = getProviderConfig(providerId, env)
    if (!provider) {
      return jsonResponse({ error: 'unsupported_or_unconfigured_provider' }, 404, cors)
    }

    const redirectTo = url.searchParams.get('redirect_to') || 'https://ftooling.dev/remote/'
    if (!isAllowedRedirectTarget(redirectTo, env)) {
      return jsonResponse({ error: 'invalid_redirect_target' }, 400, cors)
    }

    const state = randomToken(24)
    const codeVerifier = randomToken(48)
    const codeChallenge = await pkceChallengeS256(codeVerifier)
    const callbackUrl = `${env.AUTH_BASE_URL || url.origin}/auth/callback/${provider.id}`

    const sealedState = await sealStatePayload(
      {
        state,
        codeVerifier,
        redirectTo,
        provider: provider.id,
        exp: Date.now() + STATE_TTL_MS,
      },
      env.JWT_SIGNING_KEY,
    )

    const authUrl = new URL(provider.authorizeUrl)
    authUrl.searchParams.set('client_id', provider.clientId)
    authUrl.searchParams.set('redirect_uri', callbackUrl)
    authUrl.searchParams.set('response_type', 'code')
    authUrl.searchParams.set('scope', provider.scopes)
    authUrl.searchParams.set('state', state)
    authUrl.searchParams.set('code_challenge', codeChallenge)
    authUrl.searchParams.set('code_challenge_method', 'S256')
    for (const [k, v] of Object.entries(provider.extraAuthorizeParams || {})) {
      authUrl.searchParams.set(k, v)
    }

    const secure = buildCookieSecureFlag(url, env)
    return new Response(null, {
      status: 302,
      headers: {
        location: authUrl.toString(),
        'cache-control': 'no-store',
        'set-cookie': formatCookie(STATE_COOKIE, sealedState, {
          maxAge: 600,
          sameSite: 'Lax',
          httpOnly: true,
          secure,
        }),
      },
    })
  }

  if (url.pathname.startsWith('/auth/callback/') && request.method === 'GET') {
    const providerId = url.pathname.slice('/auth/callback/'.length).replace(/\/+$/, '')
    const provider = getProviderConfig(providerId, env)
    if (!provider) {
      return jsonResponse({ error: 'unsupported_or_unconfigured_provider' }, 404, cors)
    }
    const code = url.searchParams.get('code')
    const state = url.searchParams.get('state')
    if (!code || !state) {
      return jsonResponse({ error: 'missing_code_or_state' }, 400, cors)
    }

    const cookies = parseCookies(request.headers.get('cookie') || '')
    const sealedState = cookies[STATE_COOKIE]
    const statePayload = await openStatePayload(sealedState, env.JWT_SIGNING_KEY)
    if (
      !statePayload ||
      statePayload.provider !== provider.id ||
      !constantTimeEqual(statePayload.state, state)
    ) {
      return jsonResponse({ error: 'invalid_oauth_state' }, 400, cors)
    }

    const callbackUrl = `${env.AUTH_BASE_URL || url.origin}/auth/callback/${provider.id}`
    let identity
    try {
      identity = await exchangeCodeForIdentity(
        provider,
        code,
        statePayload.codeVerifier,
        callbackUrl,
        env,
        fetchImpl,
      )
    } catch (err) {
      return jsonResponse({ error: 'oauth_exchange_failed', message: err.message }, 502, cors)
    }

    const sessionJwt = await signJwt(
      {
        sub: identity.sub,
        provider: identity.provider,
        email_hash: identity.email_hash,
        kind: 'session',
      },
      env.JWT_SIGNING_KEY,
      SESSION_TTL_SECONDS,
    )

    const target = new URL(statePayload.redirectTo)
    const secure = buildCookieSecureFlag(url, env)
    const headers = new Headers({
      'cache-control': 'no-store',
    })
    headers.append(
      'set-cookie',
      formatCookie(STATE_COOKIE, '', { maxAge: 0, sameSite: 'Lax', httpOnly: true, secure }),
    )

    // CLI loopback PKCE (/callback) receives a short-lived token in the loopback
    // redirect query so the daemon CLI can persist remote-account.json locally.
    // Web SPA redirects (including local dev /remote/) receive the HttpOnly cookie.
    if (
      (target.hostname === '127.0.0.1' || target.hostname === 'localhost') &&
      target.pathname === '/callback'
    ) {
      target.searchParams.set('token', sessionJwt)
      target.searchParams.set('provider', identity.provider)
      target.searchParams.set('sub_hash', identity.sub)
      target.searchParams.set('email_hash', identity.email_hash)
    } else {
      headers.append(
        'set-cookie',
        formatCookie(SESSION_COOKIE, sessionJwt, {
          maxAge: SESSION_TTL_SECONDS,
          sameSite: 'Lax',
          httpOnly: true,
          secure,
        }),
      )
    }
    headers.set('location', target.toString())
    return new Response(null, { status: 302, headers })
  }

  if (url.pathname === '/auth/me' && request.method === 'GET') {
    const claims = await readAuthenticatedClaims(request, env)
    if (!claims) {
      return jsonResponse({ authenticated: false }, 401, cors)
    }
    return jsonResponse(
      {
        authenticated: true,
        sub: claims.sub,
        provider: claims.provider,
        email_hash: claims.email_hash || '',
        exp: claims.exp,
      },
      200,
      cors,
    )
  }

  if (url.pathname === '/auth/ws-token' && request.method === 'POST') {
    const claims = await readAuthenticatedClaims(request, env)
    if (!claims) {
      return jsonResponse({ error: 'unauthorized' }, 401, cors)
    }
    if (claims.kind !== 'session') {
      return jsonResponse({ error: 'session_credential_required' }, 403, cors)
    }
    const wsToken = await signJwt(
      {
        sub: claims.sub,
        provider: claims.provider,
        email_hash: claims.email_hash || '',
        kind: 'ws',
        jti: randomToken(16),
      },
      env.JWT_SIGNING_KEY,
      WS_TOKEN_TTL_SECONDS,
    )
    return jsonResponse(
      {
        token: wsToken,
        expires_in: WS_TOKEN_TTL_SECONDS,
        relay_url: env.RELAY_BASE_URL || 'wss://relay.ftooling.dev',
      },
      200,
      cors,
    )
  }

  if (url.pathname === '/auth/logout' && request.method === 'POST') {
    const secure = buildCookieSecureFlag(url, env)
    return jsonResponse(
      { ok: true },
      200,
      {
        ...cors,
        'set-cookie': formatCookie(SESSION_COOKIE, '', {
          maxAge: 0,
          sameSite: 'Lax',
          httpOnly: true,
          secure,
        }),
      },
    )
  }

  if (url.pathname.startsWith('/v1/sync/') && (request.method === 'GET' || request.method === 'PUT')) {
    const claims = await readAuthenticatedClaims(request, env)
    if (!claims) {
      return jsonResponse({ error: 'unauthorized' }, 401, cors)
    }
    const manifestKey = url.pathname.slice('/v1/sync/'.length).trim()
    if (!/^[a-f0-9]{64}$/.test(manifestKey)) {
      return jsonResponse({ error: 'invalid_manifest_key' }, 400, cors)
    }
    const id = env.RELAY_ROOM.idFromName(`sync:${claims.sub}:${manifestKey}`)
    const stub = env.RELAY_ROOM.get(id)
    const internalReq = new Request(`https://do.internal/internal/sync/${manifestKey}`, {
      method: request.method,
      headers: {
        'content-type': 'application/json',
        'x-fcode-relay-sub': String(claims.sub),
        'x-fcode-relay-credential-kind': claims.kind === 'session' ? 'session' : 'ws',
      },
      body: request.method === 'PUT' ? await request.text() : undefined,
    })
    const resp = await stub.fetch(internalReq)
    const text = await resp.text()
    return new Response(text, {
      status: resp.status,
      headers: {
        'content-type': 'application/json',
        'cache-control': 'no-store',
        ...cors,
      },
    })
  }

  if (url.pathname.startsWith('/v1/rooms/')) {
    const roomId = url.pathname.slice('/v1/rooms/'.length).trim()
    if (!/^[A-Za-z0-9_-]{16,128}$/.test(roomId)) {
      return jsonResponse({ error: 'invalid_room_id' }, 400, cors)
    }
    const wsToken = extractWsToken(request, url)
    let claims = await verifyJwt(wsToken, env.JWT_SIGNING_KEY)
    if (!claims) {
      claims = await readAuthenticatedClaims(request, env)
    }
    if (!claims || !claims.sub) {
      return jsonResponse({ error: 'ws_auth_required' }, 401, cors)
    }
    if (!env.RELAY_ROOM) {
      return jsonResponse({ error: 'durable_object_not_bound' }, 500, cors)
    }
    const id = env.RELAY_ROOM.idFromName(roomId)
    const stub = env.RELAY_ROOM.get(id)
    const forwardedHeaders = new Headers(request.headers)
    for (const internal of [
      'x-fcode-relay-sub',
      'x-fcode-relay-role',
      'x-fcode-relay-device-id',
      'x-fcode-relay-credential-kind',
    ]) {
      forwardedHeaders.delete(internal)
    }
    forwardedHeaders.set('x-fcode-relay-sub', String(claims.sub))
    forwardedHeaders.set(
      'x-fcode-relay-credential-kind',
      claims.kind === 'session' ? 'session' : 'ws',
    )
    const forwarded = new Request(request.url, {
      method: request.method,
      headers: forwardedHeaders,
    })
    return stub.fetch(forwarded)
  }

  return jsonResponse({ error: 'not_found' }, 404, cors)
}

export default {
  async fetch(request, env, ctx) {
    return handleRequest(request, env, ctx)
  },
}
