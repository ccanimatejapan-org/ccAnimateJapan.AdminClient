import { httpClient } from '@/shared/api/httpClient'

// httpClient attaches the admin token and unwraps the response envelope automatically,
// so these functions add no auth headers. List endpoints return the `data` payload;
// mutation endpoints return the full envelope (callers read `response?.data`).

export const listActivities = async () => {
  const response = await httpClient.get('/api/activities')
  return response?.data || []
}

export const getActivityById = async (activityId) => {
  const activities = await listActivities()
  return activities.find((activity) => Number(activity.id) === Number(activityId)) || null
}

export const listDeletedActivities = async () => {
  const response = await httpClient.get('/api/activities?isDelete=true')
  return response?.data || []
}

export const listActivityTypes = async () => {
  const response = await httpClient.get('/api/activities/activity-types?includeDisabled=true')
  return response?.data || []
}

export const createActivity = (formData) => httpClient.post('/api/activities', formData)

export const updateActivity = (formData) => httpClient.post('/api/activities/update', formData)

export const copyActivity = (activityId, formData) => httpClient.post(`/api/activities/${activityId}/copy`, formData)

export const deleteActivity = (activityId) => httpClient.post(`/api/activities/${activityId}/delete`)

export const restoreActivity = (activityId) => httpClient.post(`/api/activities/${activityId}/restore`)

// 活動發點預覽（集點區塊的人數）。silent：在詳細資料抽屜裡切上一筆 / 下一筆時不蓋全域 loading。
export const previewActivityPoints = async (activityId, { silent = true } = {}) => {
  const response = await httpClient.get(`/api/activities/${activityId}/points/preview`, { silent })
  return response?.data || null
}

// 發放本活動點數。回 { issuedCount, skippedCount }；還有狀態 1–3 的訂單時後端回 400（不寫入）。
export const issueActivityPoints = async (activityId) => {
  const response = await httpClient.post(`/api/activities/${activityId}/points/issue`)
  return response?.data || null
}
