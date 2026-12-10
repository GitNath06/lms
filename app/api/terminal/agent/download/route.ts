import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { getServerUserScope } from '@/lib/context/server-user-scope'
import { getInstitutionalAgentSecret } from '@/lib/security/terminal-handshake'
import { safeEqual } from '@/lib/security/terminal-token'

const SAFE_LAB_ID_RE = /^[a-zA-Z0-9_-]{1,32}$/
const SAFE_TOKEN_RE = /^[a-zA-Z0-9._-]{8,256}$/
const SAFE_SERVER_URL_RE = /^https?:\/\/[a-zA-Z0-9.:/_-]+$/

function sanitizeServerUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim().replace(/\/+$/, '')
  if (!SAFE_SERVER_URL_RE.test(trimmed)) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '')
  } catch {
    return null
  }
}

/**
 * Dynamic Agent Installer & Uninstaller Generator.
 * Authenticates administrator credentials or institutional pairing token,
 * validates all interpolated parameters against batch command injection,
 * and streams either Setup-LabTerminal-<labId>.bat or Uninstall-LabTerminal.bat.
 */
export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams
  const mode = searchParams.get('mode') === 'uninstall' ? 'uninstall' : 'install'

  const suppliedToken = (
    searchParams.get('token') ||
    searchParams.get('pairingToken') ||
    req.headers.get('x-labsync-agent-key') ||
    ''
  ).trim()

  let institutionalSecret = ''
  try {
    institutionalSecret = getInstitutionalAgentSecret()
  } catch {
    // Caught below if neither valid token nor privileged session is present
  }

  const isTokenValid = Boolean(
    institutionalSecret &&
    suppliedToken &&
    safeEqual(suppliedToken, institutionalSecret)
  )

  const hostname = req.nextUrl.hostname
  const isDevLocalhost =
    process.env.NODE_ENV !== 'production' &&
    (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1')

  let isSessionAllowed = false
  try {
    const scope = await getServerUserScope()
    isSessionAllowed =
      !scope.isPending &&
      scope.approvalStatus === 'approved' &&
      (scope.isPrivileged || scope.role === 'super_admin' || scope.role === 'lab_incharge')
  } catch {
    isSessionAllowed = false
  }

  if (!isTokenValid && !isDevLocalhost && !isSessionAllowed) {
    return new NextResponse(
      'Unauthorized: Valid institutional pairing token or administrator session required to download terminal setup package.',
      { status: 403 }
    )
  }

  const scriptDir = path.join(process.cwd(), 'scripts', 'client-agent')

  if (mode === 'uninstall') {
    const uninstallBatPath = path.join(scriptDir, 'Uninstall-LabTerminal.bat')
    if (!fs.existsSync(uninstallBatPath)) {
      return new NextResponse('Uninstaller template script not found on server.', { status: 500 })
    }
    const uninstallBat = fs.readFileSync(uninstallBatPath, 'utf8')
    return new NextResponse(uninstallBat, {
      headers: {
        'Content-Type': 'application/x-bat; charset=utf-8',
        'Content-Disposition': 'attachment; filename="Uninstall-LabTerminal.bat"',
        'Cache-Control': 'no-store, max-age=0',
      },
    })
  }

  const rawServerUrl = searchParams.get('serverUrl') || req.nextUrl.origin
  const serverUrl = sanitizeServerUrl(rawServerUrl)
  if (!serverUrl) {
    return new NextResponse('Invalid serverUrl parameter.', { status: 400 })
  }

  const labId = (searchParams.get('labId') || 'comp').trim()
  if (!SAFE_LAB_ID_RE.test(labId)) {
    return new NextResponse('Invalid labId parameter.', { status: 400 })
  }

  const pairingToken = (suppliedToken && isTokenValid ? suppliedToken : institutionalSecret).trim()
  if (pairingToken && !SAFE_TOKEN_RE.test(pairingToken)) {
    return new NextResponse('Invalid pairingToken format.', { status: 400 })
  }

  const batPath = path.join(scriptDir, 'Setup-LabTerminal.bat')
  const ps1Path = path.join(scriptDir, 'labsync-agent.ps1')

  if (!fs.existsSync(batPath) || !fs.existsSync(ps1Path)) {
    return new NextResponse('Agent template scripts not found on server.', { status: 500 })
  }

  const batTemplate = fs.readFileSync(batPath, 'utf8')
  const ps1Bytes = fs.readFileSync(ps1Path)
  const expectedScriptSha256 = crypto.createHash('sha256').update(ps1Bytes).digest('hex')

  // Inject validated runtime constants into batch script
  const customizedBat = batTemplate
    .replace('set "SERVER_URL="', `set "SERVER_URL=${serverUrl}"`)
    .replace('if "%LAB_ID%"=="" set "LAB_ID=comp"', `set "LAB_ID=${labId}"`)
    .replace('if "%PAIRING_TOKEN%"=="" set "PAIRING_TOKEN="', `set "PAIRING_TOKEN=${pairingToken}"`)
    .replace('set "EXPECTED_SCRIPT_SHA256="', `set "EXPECTED_SCRIPT_SHA256=${expectedScriptSha256}"`)

  if (
    customizedBat.includes('set "SERVER_URL="') ||
    customizedBat.includes('set "EXPECTED_SCRIPT_SHA256="')
  ) {
    return new NextResponse('Unable to configure the LabSync installer parameters.', { status: 500 })
  }

  return new NextResponse(customizedBat, {
    headers: {
      'Content-Type': 'application/x-bat; charset=utf-8',
      'Content-Disposition': `attachment; filename="Setup-LabTerminal-${labId}.bat"`,
      'Cache-Control': 'no-store, max-age=0',
    },
  })
}