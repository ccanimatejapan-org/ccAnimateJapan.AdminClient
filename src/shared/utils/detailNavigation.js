// 詳細資料抽屜的上一筆 / 下一筆：以畫面上的排序結果為準，用 id 找位置（id 可能是數字或字串）。
export const findItemIndexById = (items, id) => {
  if (id === null || id === undefined || !Array.isArray(items)) return -1
  return items.findIndex((item) => String(item?.id) === String(id))
}

export const getAdjacentItem = (items, id, step) => {
  const index = findItemIndexById(items, id)
  if (index < 0) return null
  return items[index + step] ?? null
}
