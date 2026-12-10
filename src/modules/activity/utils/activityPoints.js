// 活動詳情的「集點」區塊與發放確認（畫面 A7）。規則權威在 AdminAPI（PointRepository.IssueActivityAsync）：
// 活動裡沒取消的訂單都到預購已完成（4–7）才能發；同一位會員不管幾張單都只發 1 點；可以重複按，只補發還沒拿到的人。

export const getActivityPointNotReadyMessage = (count) => `還有 ${count} 張訂單還沒到預購已完成`

// 四格統計
export const getActivityPointStats = (preview) => [
  { key: 'eligible', label: '符合資格', value: `${preview?.eligibleCount ?? 0} 人`, highlight: true },
  { key: 'issued', label: '已發過', value: `${preview?.alreadyIssuedCount ?? 0} 人`, highlight: false },
  { key: 'issuable', label: '本次可發', value: `${preview?.issuableCount ?? 0} 人`, highlight: true },
  {
    key: 'notReady',
    label: '還沒到預購已完成',
    value: `${preview?.notReadyOrderCount ?? 0} 張`,
    highlight: false,
    warn: (preview?.notReadyOrderCount ?? 0) > 0,
  },
]

// 按鈕不能按的原因；可以按回 ''。
export const getActivityPointBlockReason = (preview) => {
  if (!preview) return ''
  if (preview.notReadyOrderCount > 0) return getActivityPointNotReadyMessage(preview.notReadyOrderCount)
  if (preview.issuableCount > 0) return ''
  return preview.eligibleCount > 0 ? '符合資格的會員都已經發過了' : '目前沒有符合資格的會員'
}

// 確認對話框的三列（+1／略過／不符合）
export const getActivityPointConfirmRows = (preview) => {
  const issuable = preview?.issuableCount ?? 0
  const multi = preview?.multiOrderCount ?? 0
  return [
    {
      key: 'issue',
      tag: '+1',
      tone: 'plus',
      text: `${issuable} 位會員各得 1 點`,
      note: multi > 0 ? `其中 ${multi} 位有兩張以上訂單，也只給 1 點` : '',
    },
    {
      key: 'skip',
      tag: '略過',
      tone: 'skip',
      text: `已發過 ${preview?.alreadyIssuedCount ?? 0} 位`,
      note: '',
    },
    {
      key: 'notQualified',
      tag: '不符合',
      tone: 'off',
      text: `${preview?.notQualifiedCount ?? 0} 位會員`,
      note: '訂單已取消，或到預購已完成但款項還沒收到',
    },
  ]
}

export const buildActivityPointIssueMessage = (result) => {
  const issued = result?.issuedCount ?? 0
  const skipped = result?.skippedCount ?? 0
  if (!issued) return skipped ? `沒有新發出的點數（已發過 ${skipped} 位）。` : '沒有新發出的點數。'
  return `已發給 ${issued} 位會員各 1 點${skipped ? `，略過已發過的 ${skipped} 位` : ''}。`
}
