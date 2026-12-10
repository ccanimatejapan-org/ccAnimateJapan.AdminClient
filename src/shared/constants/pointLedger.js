// memberPointLedger.reason 的鏡像（權威在 AdminAPI Application/Points/PointLedgerReasonCodes.cs，
// 見 docs/STATUS_CODES.md 第 13 組）。改值要四個 repo 一起改。
export const POINT_LEDGER_REASON = Object.freeze({
  ACTIVITY_ISSUED: 1,
  REVOKED: 2,
  ADMIN_ADJUSTED: 3,
  REDEEMED: 4,
})

export const POINT_LEDGER_REASON_OPTIONS = Object.freeze([
  { value: POINT_LEDGER_REASON.ACTIVITY_ISSUED, label: '活動發點' },
  { value: POINT_LEDGER_REASON.REVOKED, label: '取消／退款收回' },
  { value: POINT_LEDGER_REASON.ADMIN_ADJUSTED, label: '後台手動調整' },
  { value: POINT_LEDGER_REASON.REDEEMED, label: '兌換扣點' },
])

export const getPointLedgerReasonLabel = (value) =>
  POINT_LEDGER_REASON_OPTIONS.find((option) => option.value === Number(value))?.label || ''
