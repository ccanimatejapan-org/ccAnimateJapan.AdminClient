import { test } from 'node:test'
import assert from 'node:assert/strict'

import { ApiError } from './apiResponse.js'
import {
  addServerErrorReport,
  buildServerErrorReport,
  formatServerErrorReports,
  isServerSideError,
  shouldReportServerError,
} from './serverErrorReport.js'

test('isServerSideError covers 5xx, network failures and timeouts but not client errors', () => {
  for (const status of [0, 408, 500, 502, '500']) assert.equal(isServerSideError(status), true, `status ${status}`)
  for (const status of [400, 401, 404, 409, '409']) assert.equal(isServerSideError(status), false, `status ${status}`)
})

test('shouldReportServerError skips silent requests and callers that opt out', () => {
  const error = new ApiError('boom', 500, null)
  assert.equal(shouldReportServerError(error, {}), true)
  assert.equal(shouldReportServerError(error, { silent: true }), false)
  assert.equal(shouldReportServerError(error, { suppressErrorDialog: true }), false)
  assert.equal(shouldReportServerError(new ApiError('bad', 400, null), {}), false)
  assert.equal(shouldReportServerError(null, {}), false)
})

test('buildServerErrorReport keeps the backend message, error id and request without the query string', () => {
  const error = new ApiError('資料重複', 500, { status: '500', message: '資料重複', errorId: 'abc123' })
  const report = buildServerErrorReport(
    error,
    { method: 'post', url: '/api/orders/1/update?debug=1' },
    new Date('2026-12-01T03:04:05Z'),
  )

  assert.deepEqual(report, {
    message: '資料重複',
    status: 500,
    errorId: 'abc123',
    request: 'POST /api/orders/1/update',
    occurredAt: '2026-12-01T03:04:05.000Z',
  })
})

test('addServerErrorReport collapses repeats of the same request and keeps the newest first', () => {
  const a = { request: 'GET /a', message: 'x', occurredAt: '1' }
  const b = { request: 'GET /b', message: 'x', occurredAt: '2' }
  const aAgain = { ...a, occurredAt: '3' }

  assert.deepEqual(addServerErrorReport(addServerErrorReport([], a), b), [b, a])
  assert.deepEqual(addServerErrorReport([b, a], aAgain), [aAgain, b])
  assert.equal(addServerErrorReport([b, a], { request: 'GET /c', message: 'y' }, 2).length, 2)
})

test('formatServerErrorReports includes the error id so it can be looked up in the API log', () => {
  const text = formatServerErrorReports([
    { message: '資料重複', status: 500, errorId: 'abc123', request: 'POST /api/x', occurredAt: '2026-12-01T03:04:05Z' },
  ])

  assert.match(text, /訊息：資料重複/)
  assert.match(text, /錯誤代碼：abc123/)
  assert.match(text, /請求：POST \/api\/x/)
})
