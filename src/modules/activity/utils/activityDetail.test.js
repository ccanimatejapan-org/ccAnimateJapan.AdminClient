import assert from 'node:assert/strict'
import test from 'node:test'
import { getActivityShippingDetails } from './activityDetail.js'

const labels = (rows) => rows.map((row) => row.label)

test('spot activities have no shipping details', () => {
  assert.deepEqual(getActivityShippingDetails({ isPreOrder: false, shippingMode: 'NoShipping' }), [])
  assert.deepEqual(getActivityShippingDetails(null), [])
})

test('each shipping mode lists only the settings it uses', () => {
  assert.deepEqual(
    labels(getActivityShippingDetails({ isPreOrder: true, shippingMode: 'PerItemPrepaid' })),
    ['運費模式', '每件預收運費', '運費成本', '成團數量'],
  )
  assert.deepEqual(
    labels(getActivityShippingDetails({ isPreOrder: true, shippingMode: 'FreeOverAmount' })),
    ['運費模式', '免運門檻', '運費成本'],
  )
  assert.deepEqual(
    labels(getActivityShippingDetails({ isPreOrder: true, shippingMode: 'NoShipping' })),
    ['運費模式', '開團數量'],
  )
})

test('the top-up switch shows only for a failed group buy with a paid shipping mode', () => {
  const failed = getActivityShippingDetails({
    isPreOrder: true,
    shippingMode: 'FreeOverAmount',
    groupBuyStatus: 'Failed',
    allowCustomerShippingTopUp: true,
  })
  assert.deepEqual(failed.at(-1), { label: '允許顧客補運費', value: '是' })

  const noShippingFailed = getActivityShippingDetails({
    isPreOrder: true,
    shippingMode: 'NoShipping',
    groupBuyStatus: 'Failed',
  })
  assert.equal(labels(noShippingFailed).includes('允許顧客補運費'), false)
})

test('shipping values are formatted', () => {
  const rows = getActivityShippingDetails({
    isPreOrder: true,
    shippingMode: 'PerItemPrepaid',
    shippingModeText: '境內固定運費',
    perItemShipping: 60,
    shippingCost: 1200,
    groupBuyThreshold: 20,
  })
  assert.equal(rows[0].value, '境內固定運費')
  assert.match(rows[1].value, /60/)
  assert.match(rows[2].value, /1,200/)
  assert.equal(rows[3].value, '20 件')
})
