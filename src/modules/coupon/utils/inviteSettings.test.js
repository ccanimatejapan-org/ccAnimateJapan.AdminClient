import assert from 'node:assert/strict'
import test from 'node:test'
import {
  INVITE_KEYWORD_MAX_LENGTH,
  buildInviteCouponTypeOptions,
  buildInviteSavedMessage,
  buildInviteSettingsPayload,
  createInviteSettingsForm,
  formatInviteCoupon,
  formatInviteMemberName,
  formatInviteSettingsUpdated,
  getInviteInactiveWarning,
  isInviteSettingsDirty,
  normalizeInviteKeyword,
  parseInviterFilter,
  validateInviteSettingsForm,
} from './inviteSettings.js'

const inviterType = { id: 1, name: '邀請好友 100 元券', discountType: 1, value: 100, maxDiscount: null, minAmount: 500, validDays: 30, isActive: true }
const inviteeType = { id: 2, name: '新朋友 100 元券', discountType: 1, value: 100, maxDiscount: null, minAmount: 0, validDays: 60, isActive: true }
const oldType = { id: 3, name: '舊券', discountType: 1, value: 50, maxDiscount: null, minAmount: 0, validDays: 14, isActive: false }
const couponTypes = [inviterType, inviteeType, oldType]

const savedSettings = {
  isEnabled: true,
  isEffective: true,
  inviterCouponTypeId: 1,
  inviteeCouponTypeId: 2,
  inviterCouponType: inviterType,
  inviteeCouponType: inviteeType,
  updatedAt: '2026-12-10T02:00:00Z',
  updatedAdminName: '王大明',
}

test('createInviteSettingsForm: 沒有設定（沒有資料列）時是關閉、兩個券種空的', () => {
  assert.deepEqual(createInviteSettingsForm(null), { isEnabled: false, inviterCouponTypeId: null, inviteeCouponTypeId: null })
  assert.deepEqual(createInviteSettingsForm(savedSettings), { isEnabled: true, inviterCouponTypeId: 1, inviteeCouponTypeId: 2 })
})

test('validateInviteSettingsForm: 開啟時兩個券種都必填，訊息和後端一樣', () => {
  assert.equal(
    validateInviteSettingsForm({ isEnabled: true, inviterCouponTypeId: null, inviteeCouponTypeId: 2 }, couponTypes),
    '開啟邀請功能時，請選擇邀請人拿到的券種',
  )
  assert.equal(
    validateInviteSettingsForm({ isEnabled: true, inviterCouponTypeId: 1, inviteeCouponTypeId: null }, couponTypes),
    '開啟邀請功能時，請選擇被邀請人拿到的券種',
  )
  assert.equal(validateInviteSettingsForm({ isEnabled: true, inviterCouponTypeId: 1, inviteeCouponTypeId: 2 }, couponTypes), '')
})

test('validateInviteSettingsForm: 開啟時選到停用中或不存在的券種要擋', () => {
  assert.equal(
    validateInviteSettingsForm({ isEnabled: true, inviterCouponTypeId: 1, inviteeCouponTypeId: 3 }, couponTypes),
    '券種「舊券」已停用，不能用在邀請好友',
  )
  assert.equal(
    validateInviteSettingsForm({ isEnabled: true, inviterCouponTypeId: 999, inviteeCouponTypeId: 2 }, couponTypes),
    '找不到這個券種',
  )
})

test('validateInviteSettingsForm: 關閉時可以留著停用中或空的券種', () => {
  assert.equal(validateInviteSettingsForm({ isEnabled: false, inviterCouponTypeId: 3, inviteeCouponTypeId: null }, couponTypes), '')
})

test('buildInviteSettingsPayload: 空值與非正整數送 null', () => {
  assert.deepEqual(buildInviteSettingsPayload({ isEnabled: 1, inviterCouponTypeId: '1', inviteeCouponTypeId: '' }), {
    isEnabled: true,
    inviterCouponTypeId: 1,
    inviteeCouponTypeId: null,
  })
  assert.equal(buildInviteSettingsPayload({ isEnabled: false, inviterCouponTypeId: 0 }).inviterCouponTypeId, null)
})

test('isInviteSettingsDirty: 有改才需要存', () => {
  assert.equal(isInviteSettingsDirty(createInviteSettingsForm(savedSettings), savedSettings), false)
  assert.equal(isInviteSettingsDirty({ isEnabled: false, inviterCouponTypeId: 1, inviteeCouponTypeId: 2 }, savedSettings), true)
  assert.equal(isInviteSettingsDirty({ isEnabled: true, inviterCouponTypeId: 1, inviteeCouponTypeId: 3 }, savedSettings), true)
  assert.equal(isInviteSettingsDirty({ isEnabled: false, inviterCouponTypeId: null, inviteeCouponTypeId: null }, null), false)
})

test('buildInviteCouponTypeOptions: 只列啟用中的，目前選著的停用券種也留著並標示', () => {
  const options = buildInviteCouponTypeOptions(couponTypes, null)
  assert.deepEqual(options.map((option) => option.value), [1, 2])

  const withInactive = buildInviteCouponTypeOptions(couponTypes, 3)
  assert.deepEqual(withInactive.map((option) => option.value), [1, 2, 3])
  assert.equal(withInactive[2].label, '舊券（無門檻，折 NT$50，14 天）（已停用）')
  assert.equal(withInactive[2].isActive, false)
})

test('getInviteInactiveWarning: 開著但券種停用才提示，並列出停用的券種', () => {
  assert.equal(getInviteInactiveWarning(savedSettings), '')
  assert.equal(getInviteInactiveWarning({ ...savedSettings, isEnabled: false, isEffective: false }), '')
  assert.equal(getInviteInactiveWarning(null), '')

  const warning = getInviteInactiveWarning({ ...savedSettings, isEffective: false, inviteeCouponType: oldType })
  assert.match(warning, /券種「舊券」已停用/)
  assert.match(warning, /前台目前不會出現邀請碼欄位/)

  const same = getInviteInactiveWarning({ ...savedSettings, isEffective: false, inviterCouponType: oldType, inviteeCouponType: oldType })
  assert.match(same, /券種「舊券」已停用/)
  assert.doesNotMatch(same, /「舊券」、「舊券」/)

  assert.match(getInviteInactiveWarning({ ...savedSettings, isEffective: false, inviteeCouponType: null }), /還沒選好券種/)
})

test('buildInviteSavedMessage: 開啟列出兩個券種，關閉說明不影響已發的券', () => {
  assert.equal(
    buildInviteSavedMessage(savedSettings),
    '已儲存：邀請功能開啟。邀請人拿「邀請好友 100 元券」，被邀請人拿「新朋友 100 元券」；只影響之後的邀請。',
  )
  assert.equal(buildInviteSavedMessage({ isEnabled: false }), '已儲存：邀請功能關閉，前台不會出現邀請碼欄位。已發的券不受影響。')
})

test('formatInviteSettingsUpdated: 沒存過不顯示', () => {
  const formatDate = () => '2026/12/10'
  assert.equal(formatInviteSettingsUpdated(savedSettings, formatDate), '最後儲存：2026/12/10 王大明')
  assert.equal(formatInviteSettingsUpdated({ ...savedSettings, updatedAdminName: null }, formatDate), '最後儲存：2026/12/10')
  assert.equal(formatInviteSettingsUpdated({ updatedAt: null }, formatDate), '')
})

test('formatInviteMemberName: 姓名優先，LINE 名稱不同時放括號', () => {
  assert.equal(formatInviteMemberName('王小明', 'Ming'), '王小明（Ming）')
  assert.equal(formatInviteMemberName('王小明', '王小明'), '王小明')
  assert.equal(formatInviteMemberName('', 'Ming'), 'Ming')
  assert.equal(formatInviteMemberName(null, '  '), '未填名字')
})

test('formatInviteCoupon: 券名、到期日（台灣日期）與狀態', () => {
  assert.deepEqual(
    formatInviteCoupon({ id: 9, couponTypeName: '新朋友 100 元券', expiresAt: '2027-02-07T15:59:59Z', usedAt: null, status: 'usable' }),
    { name: '新朋友 100 元券', expiry: '2027/02/07 前', status: 'usable', statusLabel: '可使用' },
  )
  assert.equal(formatInviteCoupon({ status: 'used' }).statusLabel, '已使用')
})

test('parseInviterFilter: 只接受正整數', () => {
  assert.equal(parseInviterFilter('12'), 12)
  assert.equal(parseInviterFilter(['7', '8']), 7)
  assert.equal(parseInviterFilter(undefined), null)
  assert.equal(parseInviterFilter('0'), null)
  assert.equal(parseInviterFilter('-1'), null)
  assert.equal(parseInviterFilter('1.5'), null)
  assert.equal(parseInviterFilter('abc'), null)
})

test('normalizeInviteKeyword: 去空白並限制長度', () => {
  assert.equal(normalizeInviteKeyword('  王小明 '), '王小明')
  assert.equal(normalizeInviteKeyword('a'.repeat(150)).length, INVITE_KEYWORD_MAX_LENGTH)
  assert.equal(normalizeInviteKeyword(null), '')
})
