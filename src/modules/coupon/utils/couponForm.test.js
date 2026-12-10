import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildCouponTypePayload,
  buildIssuePayload,
  buildIssueResultMessage,
  buildRecipientQuery,
  countCharacters,
  createEmptyCouponTypeForm,
  createEmptyRecipientFilters,
  parseOptionalInteger,
  toPreviewCouponType,
  validateCouponTypeForm,
  validateIssueForm,
} from './couponForm.js'

const validFixed = { name: '新會員 100 元券', discountType: 1, value: '100', maxDiscount: '', minAmount: '1000', validDays: '30' }
const validPercent = { name: '95 折券', discountType: 2, value: '5', maxDiscount: '200', minAmount: '', validDays: '14' }

test('parseOptionalInteger: blank is null, non-integers are NaN', () => {
  assert.equal(parseOptionalInteger(''), null)
  assert.equal(parseOptionalInteger('  '), null)
  assert.equal(parseOptionalInteger(null), null)
  assert.equal(parseOptionalInteger('12'), 12)
  assert.equal(parseOptionalInteger(7), 7)
  assert.ok(Number.isNaN(parseOptionalInteger('1.5')))
  assert.ok(Number.isNaN(parseOptionalInteger('abc')))
})

test('countCharacters counts emoji as one character like the backend', () => {
  assert.equal(countCharacters('生日快樂🎂'), 5)
  assert.equal(countCharacters(null), 0)
})

test('coupon type form accepts valid fixed and percent coupons', () => {
  assert.equal(validateCouponTypeForm(validFixed), '')
  assert.equal(validateCouponTypeForm(validPercent), '')
  assert.equal(validateCouponTypeForm({ ...validPercent, maxDiscount: '' }), '')
})

// 與 AdminAPI CouponRulesTests.ValidateNewCouponType_RejectsInvalid 同一組訊息
test('coupon type form rejects invalid values with the backend messages', () => {
  const cases = [
    [{ ...validFixed, name: '  ' }, '請輸入券種名稱'],
    [{ ...validFixed, name: '券'.repeat(51) }, '券種名稱最多 50 字'],
    [{ ...validFixed, discountType: 3 }, '請選擇折扣方式（固定金額或百分比）'],
    [{ ...validFixed, value: '0' }, '折扣金額要是 1–100,000 元'],
    [{ ...validFixed, value: '100001' }, '折扣金額要是 1–100,000 元'],
    [{ ...validPercent, value: '100' }, '折掉的 % 要是 1–99（95 折請填 5）'],
    [{ ...validPercent, value: '2.5' }, '折掉的 % 要是 1–99（95 折請填 5）'],
    [{ ...validPercent, maxDiscount: '0' }, '最多折多少元要是 1–100,000 元（不限請留空）'],
    [{ ...validPercent, minAmount: '-1' }, '使用門檻要是 0–10,000,000 元（不填＝無門檻）'],
    [{ ...validPercent, validDays: '0' }, '有效天數要是 1–3,650 天'],
    [{ ...validPercent, validDays: '' }, '有效天數要是 1–3,650 天'],
  ]
  for (const [form, expected] of cases) assert.equal(validateCouponTypeForm(form), expected)
})

test('coupon type payload drops maxDiscount for fixed coupons and sends blank threshold as null', () => {
  assert.deepEqual(buildCouponTypePayload({ ...validFixed, maxDiscount: '500' }), {
    name: '新會員 100 元券',
    discountType: 1,
    value: 100,
    maxDiscount: null,
    minAmount: 1000,
    validDays: 30,
  })
  assert.deepEqual(buildCouponTypePayload(validPercent), {
    name: '95 折券',
    discountType: 2,
    value: 5,
    maxDiscount: 200,
    minAmount: null,
    validDays: 14,
  })
})

test('preview appears only once the numbers are valid (name may still be blank)', () => {
  assert.equal(toPreviewCouponType(createEmptyCouponTypeForm()), null)
  assert.equal(toPreviewCouponType({ ...validFixed, name: '' }).value, 100)
})

const now = new Date('2026-12-08T17:00:00Z') // 台灣 2026-12-09 01:00
const validIssue = {
  memberIds: [12, 34],
  couponTypeId: 3,
  expiresOn: '2026-12-09',
  reason: '客訴補償',
  notifyLine: true,
  lineMessage: '',
}

test('issue form: today (Taiwan) is allowed, yesterday is rejected', () => {
  assert.equal(validateIssueForm(validIssue, now), '')
  assert.equal(validateIssueForm({ ...validIssue, expiresOn: '2026-12-08' }, now), '到期日不能早於今天（台灣日期）')
})

test('issue form: expiry at most 3650 days after Taiwan today (same as CouponRules)', () => {
  assert.equal(validateIssueForm({ ...validIssue, expiresOn: '2036-12-06' }, now), '')
  assert.equal(validateIssueForm({ ...validIssue, expiresOn: '2036-12-07' }, now), '到期日最多只能設到 10 年後')
})

test('issue form rejects missing members, coupon type, date, reason and long texts', () => {
  const cases = [
    [{ ...validIssue, memberIds: [] }, '請至少勾選一位會員'],
    [{ ...validIssue, memberIds: Array.from({ length: 1001 }, (_, i) => i + 1) }, '一次最多發給 1,000 位會員'],
    [{ ...validIssue, couponTypeId: null }, '請選擇券種'],
    [{ ...validIssue, expiresOn: '' }, '請選擇到期日'],
    [{ ...validIssue, reason: '   ' }, '請輸入發放原因'],
    [{ ...validIssue, reason: '字'.repeat(201) }, '發放原因最多 200 字'],
    [{ ...validIssue, lineMessage: '字'.repeat(61) }, '給顧客的一句話最多 60 字'],
  ]
  for (const [form, expected] of cases) assert.equal(validateIssueForm(form, now), expected)

  // 不傳 LINE 時一句話不檢查；60 個 emoji 剛好可以
  assert.equal(validateIssueForm({ ...validIssue, notifyLine: false, lineMessage: '字'.repeat(61) }, now), '')
  assert.equal(validateIssueForm({ ...validIssue, lineMessage: '🎉'.repeat(60) }, now), '')
})

test('issue payload dedupes members and drops the message when LINE is off or blank', () => {
  assert.deepEqual(buildIssuePayload({ ...validIssue, memberIds: [12, 12, 34], lineMessage: '  謝謝  ' }), {
    memberIds: [12, 34],
    couponTypeId: 3,
    expiresOn: '2026-12-09',
    reason: '客訴補償',
    notifyLine: true,
    lineMessage: '謝謝',
  })
  assert.equal(buildIssuePayload({ ...validIssue, lineMessage: '   ' }).lineMessage, null)
  assert.equal(buildIssuePayload({ ...validIssue, notifyLine: false, lineMessage: '謝謝' }).lineMessage, null)
})

test('issue result message depends on LINE settings', () => {
  assert.equal(buildIssueResultMessage({ issuedCount: 11, lineConfigured: true }, true), '已發 11 張券，LINE 通知排入發送。')
  assert.equal(
    buildIssueResultMessage({ issuedCount: 11, lineConfigured: false }, true),
    '已發 11 張券，但 LINE 通知尚未設定，設定後會自動補送。',
  )
  assert.equal(buildIssueResultMessage({ issuedCount: 1, lineConfigured: true }, false), '已發 1 張券（沒有傳 LINE 通知）。')
})

test('recipient query keeps only filled conditions', () => {
  assert.deepEqual(buildRecipientQuery(createEmptyRecipientFilters()), {
    error: '',
    query: {
      keyword: undefined,
      joinedFrom: undefined,
      joinedTo: undefined,
      birthMonth: undefined,
      minOrders: undefined,
      maxOrders: undefined,
    },
  })
  const { query } = buildRecipientQuery({
    keyword: ' 小明 ',
    joinedFrom: '2026-01-01',
    joinedTo: '',
    birthMonth: '12',
    minOrders: '3',
    maxOrders: '',
  })
  assert.deepEqual(query, {
    keyword: '小明',
    joinedFrom: '2026-01-01',
    joinedTo: undefined,
    birthMonth: 12,
    minOrders: 3,
    maxOrders: undefined,
  })
  assert.equal(buildRecipientQuery({ ...createEmptyRecipientFilters(), minOrders: '0' }).query.minOrders, 0)
})

test('recipient query rejects invalid ranges', () => {
  const base = createEmptyRecipientFilters()
  const errorOf = (filters) => buildRecipientQuery({ ...base, ...filters }).error
  assert.equal(errorOf({ joinedFrom: '2026-12-01', joinedTo: '2026-11-01' }), '加入日期的「起」不能晚於「迄」')
  assert.equal(errorOf({ joinedFrom: '2026-02-30' }), '加入日期格式不正確')
  assert.equal(errorOf({ birthMonth: '13' }), '生日月份要是 1–12 月')
  assert.equal(errorOf({ minOrders: '-1' }), '下單數要是 0 以上的整數')
  assert.equal(errorOf({ minOrders: '1.5' }), '下單數要是 0 以上的整數')
  assert.equal(errorOf({ minOrders: '5', maxOrders: '3' }), '下單數的「至少」不能大於「最多」')
  assert.equal(errorOf({ keyword: '字'.repeat(101) }), '搜尋文字最多 100 字')
})
