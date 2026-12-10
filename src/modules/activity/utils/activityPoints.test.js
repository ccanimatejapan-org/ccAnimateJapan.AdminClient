import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildActivityPointIssueMessage,
  getActivityPointBlockReason,
  getActivityPointConfirmRows,
  getActivityPointStats,
} from './activityPoints.js'

const preview = {
  eligibleCount: 28,
  alreadyIssuedCount: 0,
  issuableCount: 28,
  multiOrderCount: 4,
  notQualifiedCount: 3,
  notReadyOrderCount: 0,
  canIssue: true,
}

test('stats show the four counts with units', () => {
  assert.deepEqual(
    getActivityPointStats(preview).map((stat) => [stat.label, stat.value]),
    [
      ['符合資格', '28 人'],
      ['已發過', '0 人'],
      ['本次可發', '28 人'],
      ['還沒到預購已完成', '0 張'],
    ],
  )
  assert.equal(getActivityPointStats({ ...preview, notReadyOrderCount: 2 })[3].warn, true)
})

test('block reason: orders in status 1–3 come first', () => {
  assert.equal(getActivityPointBlockReason(preview), '')
  assert.equal(getActivityPointBlockReason({ ...preview, notReadyOrderCount: 2 }), '還有 2 張訂單還沒到預購已完成')
  assert.equal(
    getActivityPointBlockReason({ ...preview, issuableCount: 0, alreadyIssuedCount: 28 }),
    '符合資格的會員都已經發過了',
  )
  assert.equal(
    getActivityPointBlockReason({ ...preview, eligibleCount: 0, issuableCount: 0 }),
    '目前沒有符合資格的會員',
  )
  assert.equal(getActivityPointBlockReason(null), '')
})

test('confirm rows match screen A7', () => {
  const rows = getActivityPointConfirmRows(preview)
  assert.equal(rows[0].text, '28 位會員各得 1 點')
  assert.equal(rows[0].note, '其中 4 位有兩張以上訂單，也只給 1 點')
  assert.equal(rows[1].text, '已發過 0 位')
  assert.equal(rows[2].text, '3 位會員')
  assert.equal(getActivityPointConfirmRows({ ...preview, multiOrderCount: 0 })[0].note, '')
})

test('issue result message', () => {
  assert.equal(buildActivityPointIssueMessage({ issuedCount: 28, skippedCount: 0 }), '已發給 28 位會員各 1 點。')
  assert.equal(
    buildActivityPointIssueMessage({ issuedCount: 2, skippedCount: 26 }),
    '已發給 2 位會員各 1 點，略過已發過的 26 位。',
  )
  assert.equal(buildActivityPointIssueMessage({ issuedCount: 0, skippedCount: 28 }), '沒有新發出的點數（已發過 28 位）。')
})
