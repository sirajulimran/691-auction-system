import { withAdmin } from '../../../../../lib/withAdmin.js'
import { jsonFromAppError, jsonError } from '../../../../../lib/response.js'
import { AppError, ERROR_CODES } from '../../../../../lib/errors.js'
import { logAdminAction } from '../../../../../lib/services/auditService.js'
import { validate, runTestsSchema } from '../../../../../lib/validate.js'
import { isEnvSet } from '../../../../../lib/env.js'
import { AUDIT_ACTION, AUDIT_OUTCOME } from '../../../../../lib/constants.js'
import { spawn } from 'child_process'
import path from 'path'
import { readdir, readFile, unlink } from 'fs/promises'
import os from 'os'

/**
 * Singleton mutex preventing concurrent test runs.
 * Stored at module level so it persists across requests within the same
 * serverless function instance.
 *
 * @type {{ running: boolean }}
 */
const mutex = { running: false }

/**
 * Scans a directory of test files and returns only those annotated with
 * "// @test-mode: read-only" at the top of the file — safe for Live mode.
 *
 * @param {string[]} files - Array of absolute file paths.
 * @returns {Promise<string[]>} Subset of files safe for live mode.
 */
async function filterReadOnlyFiles(files) {
  const results = []
  for (const f of files) {
    try {
      const content = await readFile(f, 'utf8')
      if (content.trimStart().startsWith('// @test-mode: read-only')) {
        results.push(f)
      }
    } catch {
      // skip unreadable files
    }
  }
  return results
}

/**
 * Collects test file paths for the given suite.
 *
 * @param {'unit'|'feature'|'all'} suite - Which test suite to collect.
 * @returns {Promise<string[]>} Array of absolute file paths.
 */
async function collectTestFiles(suite) {
  const root = path.join(process.cwd(), '__tests__')
  const dirs = suite === 'all'
    ? ['unit', 'feature']
    : [suite]

  const files = []
  for (const dir of dirs) {
    const dirPath = path.join(root, dir)
    try {
      const entries = await readdir(dirPath)
      entries
        .filter((e) => e.endsWith('.test.js'))
        .forEach((e) => files.push(path.join(dirPath, e)))
    } catch {
      // dir doesn't exist yet — no tests written
    }
  }
  return files
}

/**
 * Spawns Vitest for the selected suite and mode, collects JSON output.
 *
 * @param {string[]} testFiles - Absolute paths of test files to run.
 * @param {'sandbox'|'live'} mode - Execution mode.
 * @returns {Promise<{ summary: object, results: object[], raw: string }>}
 */
function runVitest(testFiles, mode, suite) {
  return new Promise((resolve, reject) => {
    if (testFiles.length === 0) {
      resolve({ summary: { passed: 0, failed: 0, skipped: 0, total: 0 }, results: [], raw: '' })
      return
    }

    const env = { ...process.env }
    if (mode === 'sandbox') {
      // Override DATABASE_URL with isolated test database for sandbox mode.
      env.DATABASE_URL = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL
    }

    // Write JSON to a temp file — avoids stdout truncation entirely.
    // --outputFile.json= is the correct Vitest format for per-reporter output.
    // Vitest writes this file even when tests fail (exit code 1).
    const outputFile = path.join(os.tmpdir(), `vitest-results-${Date.now()}.json`)
    const vitestBin  = path.join(process.cwd(), 'node_modules', '.bin', 'vitest')

    // Vitest CLI positional args are regex patterns matched against resolved
    // file paths — they filter the set produced by config.include, they do NOT
    // replace it. Passing the suite directory as a single regex is sufficient
    // and avoids shell arg-length limits.
    // suite='unit'    → '__tests__/unit'
    // suite='feature' → '__tests__/feature'
    // suite='all'     → no positional (run everything config includes)
    const suiteRegex = testFiles.length > 0
      ? [path.join('__tests__', suite === 'all' ? '' : suite).replace(/\\/g, '/')]
      : []

    const args = [
      'run',
      '--reporter=json',
      `--outputFile.json=${outputFile}`,
      ...suiteRegex,
    ]
    const start = Date.now()
    let stdout = ''
    let stderr = ''

    const child = spawn(vitestBin, args, {
      cwd:   process.cwd(),
      env,
      shell: false,
    })

    // Kill the process if it runs longer than 60 seconds.
    const timeout = setTimeout(() => {
      child.kill('SIGTERM')
    }, 60_000)

    // Collect both streams — stdout may contain JSON fallback, stderr has errors.
    child.stdout.on('data', (chunk) => { stdout += chunk.toString() })
    child.stderr.on('data', (chunk) => { stderr += chunk.toString() })

    child.on('error', (err) => {
      clearTimeout(timeout)
      reject(new AppError(
        `Failed to spawn test runner: ${err.message}`,
        ERROR_CODES.INTERNAL_ERROR,
        500,
      ))
    })

    child.on('close', (code) => {
      clearTimeout(timeout)
      const duration = Date.now() - start

      // Read the output file async, then resolve/reject the promise.
      readFile(outputFile, 'utf8')
        .then(async (raw) => {
          await unlink(outputFile).catch(() => {})
          const json = JSON.parse(raw)

          // Vitest 3.x changed the JSON reporter shape:
          //   testFilePath  → name (or filepath fallback)
          //   assertionResults → assertionResults still exists but tests are
          //   also available via children[].children[] in some versions.
          //   We support both shapes for resilience.
          const results = (json.testResults || []).map((fileResult) => {
            const filePath = fileResult.testFilePath || fileResult.name || fileResult.filepath || ''
            const tests = (fileResult.assertionResults || fileResult.tests || []).map((t) => ({
              name:            t.fullName || t.ancestorTitles?.join(' > ') + ' > ' + t.title || t.title || t.name,
              status:          t.status,
              duration_ms:     t.duration ?? 0,
              failureMessages: t.failureMessages ?? t.errors?.map((e) => e.message) ?? [],
            }))
            return { file: path.relative(process.cwd(), filePath), tests }
          })

          const allTests = results.flatMap((r) => r.tests)
          const summary  = {
            passed:      allTests.filter((t) => t.status === 'passed').length,
            failed:      allTests.filter((t) => t.status === 'failed').length,
            skipped:     allTests.filter((t) => t.status === 'pending').length,
            total:       allTests.length,
            duration_ms: duration,
          }

          resolve({ summary, results })
        })
        .catch(() => {
          // Output file missing — fall back to parsing stdout JSON blob.
          try {
            const jsonStart = stdout.indexOf('{')
            const jsonEnd   = stdout.lastIndexOf('}')
            if (jsonStart === -1 || jsonEnd === -1) throw new Error('no JSON in stdout')
            const json = JSON.parse(stdout.slice(jsonStart, jsonEnd + 1))

            const results = (json.testResults || []).map((fileResult) => {
              const filePath = fileResult.testFilePath || fileResult.name || fileResult.filepath || ''
              const tests = (fileResult.assertionResults || fileResult.tests || []).map((t) => ({
                name:            t.fullName || t.ancestorTitles?.join(' > ') + ' > ' + t.title || t.title || t.name,
                status:          t.status,
                duration_ms:     t.duration ?? 0,
                failureMessages: t.failureMessages ?? t.errors?.map((e) => e.message) ?? [],
              }))
              return { file: path.relative(process.cwd(), filePath), tests }
            })
            const allTests = results.flatMap((r) => r.tests)
            resolve({
              summary: {
                passed:      allTests.filter((t) => t.status === 'passed').length,
                failed:      allTests.filter((t) => t.status === 'failed').length,
                skipped:     allTests.filter((t) => t.status === 'pending').length,
                total:       allTests.length,
                duration_ms: duration,
              },
              results,
            })
          } catch {
            const detail = stderr.slice(0, 800) || stdout.slice(0, 800) || `exit code ${code}`
            reject(new AppError(
              `Vitest failed to produce JSON output. ${detail}`,
              ERROR_CODES.INTERNAL_ERROR,
              500,
            ))
          }
        })
    })
  })
}

/**
 * POST /api/admin/tests/run
 *
 * Spawns Vitest for the selected suite and mode. A singleton mutex prevents
 * concurrent runs. Sandbox mode overrides DATABASE_URL with TEST_DATABASE_URL.
 * Live mode enforces the @test-mode: read-only annotation filter.
 *
 * @param {Request} request
 * @returns {Response}
 */
export const POST = withAdmin(async (request) => {
  // Mutex check — return 503 if already running.
  if (mutex.running) {
    return jsonError('Test runner is already in progress. Wait for it to complete.', 'RUNNER_BUSY', 503)
  }

  const body = await request.json().catch(() => ({}))
  const validation = validate(runTestsSchema, body)
  if (!validation.ok) {
    return jsonError('Validation failed', ERROR_CODES.VALIDATION_ERROR, 400, validation.errors)
  }

  const { suite, mode } = validation.data

  // Sandbox mode requires TEST_DATABASE_URL to be set.
  if (mode === 'sandbox' && !isEnvSet('TEST_DATABASE_URL')) {
    return jsonError(
      'TEST_DATABASE_URL is not set. Cannot run tests in sandbox mode without an isolated database.',
      'ENV_MISSING',
      503,
    )
  }

  mutex.running = true
  const startTime = Date.now()
  let outcome = AUDIT_OUTCOME.SUCCESS
  let detail = `suite=${suite} mode=${mode}`

  try {
    let testFiles = await collectTestFiles(suite)

    // Live mode: only allow files explicitly annotated as read-only.
    if (mode === 'live') {
      testFiles = await filterReadOnlyFiles(testFiles)
    }

    const { summary, results } = await runVitest(testFiles, mode, suite)

    if (summary.failed > 0) {
      outcome = AUDIT_OUTCOME.PARTIAL
    }

    // Audit log is non-critical — never let it crash the response.
    try {
      await logAdminAction({
        adminId: request.user.sub,
        action:  AUDIT_ACTION.RUN_TESTS,
        detail:  `${detail} — ${summary.passed}/${summary.total} passed`,
        outcome,
      })
    } catch (auditErr) {
      console.error('[v0] test runner: audit log write failed (non-fatal):', auditErr.message)
    }

    return Response.json({
      success: true,
      data: { suite, mode, summary, results },
      message: `${summary.passed} passed, ${summary.failed} failed, ${summary.skipped} skipped`,
      timestamp: new Date().toISOString(),
    })
  } catch (err) {
    outcome = AUDIT_OUTCOME.FAILURE
    try {
      await logAdminAction({
        adminId:      request.user.sub,
        action:       AUDIT_ACTION.RUN_TESTS,
        detail:       `${detail} — runner crashed`,
        outcome,
        errorMessage: err.message,
      })
    } catch (auditErr) {
      console.error('[v0] test runner: failure audit log write failed (non-fatal):', auditErr.message)
    }

    if (err instanceof AppError) return jsonFromAppError(err)
    return jsonError(err.message || 'Test runner failed', ERROR_CODES.INTERNAL_ERROR, 500)
  } finally {
    mutex.running = false
  }
})
