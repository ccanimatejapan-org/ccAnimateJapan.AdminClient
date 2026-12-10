import assert from 'node:assert/strict'
import test from 'node:test'
import { formatCustomerInviteCode, formatCustomerInviteCount, formatCustomerInviter } from './customerInvite.js'

const formatDate = () => '2026/12/10'

test('formatCustomerInviteCode: 原樣顯示（分大小寫），沒有時說明原因', () => {
  assert.equal(formatCustomerInviteCode('Kq7@Xm3$Tn'), 'Kq7@Xm3$Tn')
  assert.equal(formatCustomerInviteCode(null), '還沒有（顧客還沒打開過邀請好友頁）')
})

test('formatCustomerInviter: 名字、會員編號與填碼日期', () => {
  assert.equal(
    formatCustomerInviter({ memberId: 10, name: '王小明', displayName: 'Ming', createdAt: '2026-12-10T02:00:00Z' }, formatDate),
    '王小明（Ming） #10．2026/12/10 填碼',
  )
  assert.equal(formatCustomerInviter({ memberId: 10, name: '', displayName: 'Ming', createdAt: null }, formatDate), 'Ming #10')
  assert.equal(formatCustomerInviter(null, formatDate), '')
})

test('formatCustomerInviteCount: 0 位時換一句話', () => {
  assert.equal(formatCustomerInviteCount(2), '邀請了 2 位')
  assert.equal(formatCustomerInviteCount(0), '還沒有邀請到朋友')
  assert.equal(formatCustomerInviteCount(undefined), '還沒有邀請到朋友')
})
