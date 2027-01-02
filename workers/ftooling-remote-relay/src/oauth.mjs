// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Furkan Köykıran

// Stateless PKCE OAuth provider configuration for Google, GitHub, and generic
// fast OIDC providers. Zero user prompts or profile PII are stored server-side.

import { hashEmail, hashSubject } from './jwt.mjs'

export function listConfiguredProviders(env) {
  const providers = []
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    providers.push({ id: 'google', name: 'Google', kind: 'oidc' })
  }
  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    providers.push({ id: 'github', name: 'GitHub', kind: 'oauth2' })
  }
  if (
    env.OIDC_CLIENT_ID &&
    env.OIDC_CLIENT_SECRET &&
    env.OIDC_AUTHORIZE_URL &&
    env.OIDC_TOKEN_URL &&
    env.OIDC_USERINFO_URL
  ) {
    providers.push({
      id: 'oidc',
      name: env.OIDC_DISPLAY_NAME || 'OIDC SSO',
      kind: 'oidc',
    })
  }
  return providers
}

export function getProviderConfig(providerId, env) {
  const id = String(providerId || '').trim().toLowerCase()
  if (id === 'google' && env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    return {
      id: 'google',
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      authorizeUrl: env.GOOGLE_AUTHORIZE_URL || 'https://accounts.google.com/o/oauth2/v2/auth',
      tokenUrl: env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token',
      userInfoUrl: env.GOOGLE_USERINFO_URL || 'https://openidconnect.googleapis.com/v1/userinfo',
      scopes: 'openid email profile',
      extraAuthorizeParams: { access_type: 'online', prompt: 'select_account' },
    }
  }
  if (id === 'github' && env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    return {
      id: 'github',
      clientId: env.GITHUB_CLIENT_ID,
      clientSecret: env.GITHUB_CLIENT_SECRET,
      authorizeUrl: env.GITHUB_AUTHORIZE_URL || 'https://github.com/login/oauth/authorize',
      tokenUrl: env.GITHUB_TOKEN_URL || 'https://github.com/login/oauth/access_token',
      userInfoUrl: env.GITHUB_USERINFO_URL || 'https://api.github.com/user',
      emailsUrl: env.GITHUB_EMAILS_URL || 'https://api.github.com/user/emails',
      scopes: 'read:user user:email',
      extraAuthorizeParams: {},
    }
  }
  if (
    id === 'oidc' &&
    env.OIDC_CLIENT_ID &&
    env.OIDC_CLIENT_SECRET &&
    env.OIDC_AUTHORIZE_URL &&
    env.OIDC_TOKEN_URL &&
    env.OIDC_USERINFO_URL
  ) {
    return {
      id: 'oidc',
      clientId: env.OIDC_CLIENT_ID,
      clientSecret: env.OIDC_CLIENT_SECRET,
      authorizeUrl: env.OIDC_AUTHORIZE_URL,
      tokenUrl: env.OIDC_TOKEN_URL,
      userInfoUrl: env.OIDC_USERINFO_URL,
      scopes: env.OIDC_SCOPES || 'openid email profile',
      extraAuthorizeParams: {},
    }
  }
  return null
}

export async function exchangeCodeForIdentity(provider, code, codeVerifier, redirectUri, env, fetchImpl = fetch) {
  const tokenBody = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: provider.clientId,
    client_secret: provider.clientSecret,
    code,
    redirect_uri: redirectUri,
    code_verifier: codeVerifier,
  })
  const tokenResp = await fetchImpl(provider.tokenUrl, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      accept: 'application/json',
    },
    body: tokenBody.toString(),
  })
  if (!tokenResp.ok) {
    throw new Error(`oauth token exchange failed (${tokenResp.status})`)
  }
  const tokenJson = await tokenResp.json()
  const accessToken = tokenJson.access_token
  if (!accessToken) {
    throw new Error('oauth token response missing access_token')
  }

  const userResp = await fetchImpl(provider.userInfoUrl, {
    headers: {
      authorization: `Bearer ${accessToken}`,
      accept: 'application/json',
      'user-agent': 'ftooling-remote-relay/1.3.0',
    },
  })
  if (!userResp.ok) {
    throw new Error(`oauth userinfo failed (${userResp.status})`)
  }
  const profile = await userResp.json()

  let rawSub = profile.sub ?? profile.id
  if (rawSub === undefined || rawSub === null || String(rawSub).trim() === '') {
    throw new Error('oauth profile missing subject id')
  }
  rawSub = String(rawSub).trim()

  let email = typeof profile.email === 'string' ? profile.email.trim() : ''
  if (!email && provider.id === 'github' && provider.emailsUrl) {
    const emailsResp = await fetchImpl(provider.emailsUrl, {
      headers: {
        authorization: `Bearer ${accessToken}`,
        accept: 'application/json',
        'user-agent': 'ftooling-remote-relay/1.3.0',
      },
    })
    if (emailsResp.ok) {
      const list = await emailsResp.json()
      if (Array.isArray(list)) {
        const primary = list.find((item) => item && item.primary && item.verified) ||
          list.find((item) => item && item.verified) ||
          list[0]
        if (primary && typeof primary.email === 'string') {
          email = primary.email.trim()
        }
      }
    }
  }

  const subHash = await hashSubject(provider.id, rawSub)
  const emailHash = await hashEmail(email)
  return {
    sub: subHash,
    provider: provider.id,
    email_hash: emailHash,
  }
}

export function isAllowedRedirectTarget(rawTarget, env) {
  if (!rawTarget) return false
  let parsed
  try {
    parsed = new URL(rawTarget)
  } catch {
    return false
  }
  if (parsed.protocol === 'https:' && parsed.hostname === 'ftooling.dev') {
    return parsed.pathname === '/remote' || parsed.pathname.startsWith('/remote/')
  }
  if (
    parsed.protocol === 'http:' &&
    (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')
  ) {
    if (parsed.pathname === '/callback' || parsed.pathname.startsWith('/remote')) {
      return true
    }
  }
  const extra = (env.ALLOWED_REDIRECT_ORIGINS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  return extra.includes(parsed.origin)
}
