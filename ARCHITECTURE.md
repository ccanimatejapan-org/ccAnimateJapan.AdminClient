# 前端架構說明

本專案前端使用 **Vue 3（Composition API）+ Vite + Pinia + axios**，採**功能模組（feature-module）架構**：每個功能放在 `src/modules/{feature}/`，跨模組共用的平台程式放在 `src/shared/`。

> 架構目標：每個東西都有明確的家。頁面只負責「流程編排（orchestration）」，可重用狀態邏輯放 composable、純資料轉換放 util、畫面放 component、API 交換放 api、樣式放 scss。**避免再出現上千行的單一頁面檔。**

## 狀態碼 / 開團（跨 repo）

活動/訂單的狀態碼**權威定義在後端**，前端只是鏡像；改任何狀態值務必同步後端與本 repo：

- 權威登記表：[`../ccAnimateJapan.AdminAPI/docs/STATUS_CODES.md`](../ccAnimateJapan.AdminAPI/docs/STATUS_CODES.md)
- 開團 / 運費 / 補運費怎麼運作：[`../ccAnimateJapan.AdminAPI/docs/GROUP_BUY.md`](../ccAnimateJapan.AdminAPI/docs/GROUP_BUY.md)
- 本 repo 的狀態鏡像檔：
  - `src/modules/activity/utils/activityMapper.js`（活動狀態 `ActivityEnum` 0 尚未開始 / 1 進行中 / 2 已結束、選項 `activityStatusOptions`、運費模式 `ShippingMode`、分攤規則 `ShippingShareRule`、開團狀態 `GroupBuyStatus` + 中文標籤）
  - `src/modules/order/utils/orderStatuses.js`（訂單 / 付款 / 物流 / 訂單商品 / 補運費付款 各狀態；另含由狀態推出的規則 `isOrderItemsLocked`：訂單狀態 ≥ 4（預購已完成）之後不可再改訂單商品，鏡像後端 `OrderItemRules.AreItemsLocked`，**改後端閾值要同步改這裡**）
  - `src/modules/inventory/utils/inventoryProductGroups.js`（行內常數 `ACTIVITY_STATUS_ENDED = 2`，對應後端 `ActivityEnum.Ended`；庫存清單用它判斷活動是否已結束，已結束活動的 0 / 0 商品不顯示）
  - `src/modules/order/utils/activityOrderStatus.js`（可下單 / 唯讀活動狀態；只有 `Started (1)` 進行中可新建訂單，其他狀態僅可讀）
  - `src/modules/wishPool/utils/wishPoolDecisions.js`（許願池回覆 `Pending` / `Opened` / `NotOpened`，與活動 `groupBuyStatus` 分開）
  - `src/modules/systemCode/utils/systemCodeKinds.js`（出貨方式的地址類型 `ADDRESS_KIND_OPTIONS` 1 賣貨便 / 2 面交 / 3 宅配地址，權威在顧客端 WebAPI，後台只唯讀顯示）
  - `src/shared/constants/couponTypes.js`（優惠方式 `DISCOUNT_TYPE` 1 固定金額 / 2 百分比；發券 LINE 通知狀態 `COUPON_NOTIFICATION_STATUS` 1 待發送 / 2 已發送 / 3 發送失敗 / 4 不發送）與 `src/shared/constants/pointLedger.js`（點數原因 `POINT_LEDGER_REASON` 1 活動發點 / 2 取消／退款收回 / 3 後台手動調整 / 4 兌換扣點）；放 shared 是因為優惠券、顧客、活動等多個模組都會用到
  - `src/modules/systemCode/utils/statusCodeReference.js`（系統代碼管理的「狀態碼參考」唯讀分頁：STATUS_CODES.md 的 14 組。標籤直接引用上面各鏡像檔，只有補運費的 `0`、地址類型、活動永久清理狀態寫在這支檔案裡；**新增 / 刪除一組狀態也要改這裡**）

## 目錄總覽

```text
src/
├─ app/                 # 啟動：main.js、App.vue、pinia.js
├─ router/index.js      # 組裝各模組 routes + 全域登入守衛（含 JWT 過期檢查、legacy #/ 與 /activity 導頁）
├─ layouts/             # DefaultLayout.vue（左側選單 + 頁首/搜尋/登出/包住 router-view；登入後掛載登入過期監聽、待辦彙總輪詢、Ctrl K 全域搜尋）
│                       #   AppSidebar.vue（左側選單，資料來自 shared/constants/navigation.js）
├─ assets/              # 隨程式碼打包的靜態資源：logo/brand-logo.jpg（瀏覽器分頁 favicon，見下方「靜態資源」）
├─ styles/              # 全域 SCSS：variables.scss(tokens)、reset.scss、index.scss
├─ shared/              # 平台層（不依賴 modules/）
│  ├─ api/              # httpClient.js(axios)、apiResponse.js
│  ├─ components/       # 全站共用 UI（AppButton、FormField、PageShell、CustomSelect、ProductTable、
│  │                    #   DetailDrawer、ProductDetailDrawer、RowActionsMenu、AppBreadcrumbs、ColumnPicker、ActionIcon、
│  │                    #   ToggleSwitch（啟用 / 停用開關，role="switch"，模組色用 accent 傳入）…）
│  ├─ composables/      # useTableSort、useTablePagination、useDetailDrawer、useDialogScrollLock、
│  │                    #   useConfirmDialog、useImageUpload、useMultiImageUpload、useLeaveGuard、
│  │                    #   useSessionExpiryWatcher、useColumnPreferences、useElementWidth（ResizeObserver 量元素寬度）
│  ├─ stores/           # uiStore(Pinia,loading、全域錯誤彈窗)、authStore(Pinia)、authSession.js(token helper，含 JWT 過期判斷)
│  ├─ utils/            # format、html、tableSort、tableColumns、detailNavigation、validation、formData、download、
│  │                    #   clipboard、queryString、sessionWatcher、preferences（介面偏好存 localStorage，存取失敗回預設值；含 JSON 版 readJsonPreference / writeJsonPreference / removePreference）、
│  │                    #   systemCodeOptions（作品 / 活動種類 / 商品種類 / 出貨方式下拉的「已停用」過濾與標示，見「功能備註：系統代碼管理」）
│  └─ constants/        # routes.js（ROUTE_NAMES）、navigation.js（左側選單分組；登入頁品牌圖塊也用它的圖示與模組色）、imageTypes.js（上傳圖片允許的格式，各圖片選擇器共用）、productLimits.js（商品 / 庫存手動輸入數值的上限，鏡像後端 `ProductValueLimits`）、actionIcons.js（只放圖示的動作按鈕用的圖示路徑，搭配 `components/ActionIcon.vue`）
└─ modules/             # 功能模組
   ├─ dashboard/  auth/  activity/  activityProduct/
   └─ systemCode/  inventory/  order/  report/  wishPool/  customer/  search/  coupon/
```

每個模組內部結構（依需要）：

```text
modules/{feature}/
├─ pages/        # 路由頁面（薄 orchestration）：XxxPage.vue
├─ components/   # 該功能的展示元件（表單 Dialog 等）
├─ composables/  # 該功能的可重用狀態邏輯（useXxx.js）
├─ utils/        # 該功能的純函式（mapper / 欄位定義 / payload builder…）
├─ api/          # 該功能的 API（xxxApi.js，呼叫 httpClient）
├─ styles/       # 該功能頁面的 scss（由頁面以 <style src> 外掛）
└─ routes.js     # 該功能的路由（使用 ROUTE_NAMES）
```

## 平台層（shared/）規範

### `shared/api`
- `httpClient.js`：唯一的 axios 實例。**攔截器自動帶 `Authorization: Bearer <token>`**、處理 401（清 token、同步 `authStore`、導回登入，`handleUnauthorized` 含防重入；token 過期的偵測見下方「功能備註：登入過期」）、全域 loading 計數、120s 逾時轉 408。後端 envelope `{ status, data, message }` 由 `apiResponse.unwrapApiResponse()` 解開（**沿用「數字版」成功判斷 `Number(status)<400`**）；攔截器回傳 envelope，呼叫端取 `response?.data`。
- 二進位下載（PDF 等）走 `apiBlob(path, { accept, expectContentType, fallbackFileName })` → `{ blob, fileName }`，搭配 `shared/utils/download.triggerBlobDownload`。
- **api 模組不要自己帶 auth header**（攔截器負責）。登入等不需 token 的請求可帶 `{ skipAuthHandling: true }`。
- **全域錯誤彈窗**：攔截器遇到伺服器端錯誤（後端 `status` ≥ 500、連不到伺服器 status 0、逾時 408），會用 `serverErrorReport.js` 的 `shouldReportServerError` / `buildServerErrorReport` 組好錯誤資訊，交給 `uiStore.reportServerError`。`App.vue` 掛載的 `shared/components/ServerErrorDialog.vue` 會彈窗顯示後端的中文原因、錯誤代碼（後端 500 回應的 `errorId`，等於後端 log 的 TraceId）、請求與時間，並可「複製錯誤資訊」。同一個請求、同樣的訊息只留一筆，最多 5 筆。`apiBlob` 收到 JSON 錯誤時也一樣處理。不彈窗的情況：`silent` 請求（背景輪詢）、帶 `{ suppressErrorDialog: true }` 的請求、`axios` 主動取消的請求，以及 400 / 404 / 409 這類可預期的錯誤（仍由各頁面自己顯示）。呼叫端一樣會收到 `ApiError`，頁面原本的錯誤訊息不受影響。連不到伺服器時，訊息統一為 `NETWORK_ERROR_MESSAGE`（不再是 axios 的 "Network Error"）。

### `shared/stores`（Pinia）
- `uiStore`：全域 loading 遮罩（reference counter + 顯示延遲/最短顯示防抖），以及全域錯誤彈窗的清單（`serverErrors` / `reportServerError` / `dismissServerErrors`）。由 httpClient 攔截器驅動。
- `authStore`：反應式登入狀態（`isAuthenticated`/`displayName`/`signIn`/`signOut`/`syncFromStorage`），底層用 `authSession.js`。Pinia 元件外（httpClient、router 守衛）清掉 token 後，用 `syncAuthStoreFromStorage()` 把 store 的 `token` 同步回來。
- `authSession.js`：localStorage token 純函式（`getAdminToken`/`setAdminToken`/`clearAdminToken`/`getValidAdminToken`/`isAdminAuthenticated`/`getTokenExpiry`/`isTokenExpired`/…）。httpClient 與 router 守衛直接用它（不進 Pinia context）。判斷「是否登入」用 `isAdminAuthenticated()`（含 JWT `exp` 檢查）；`getAdminToken()` 只回傳儲存的原始 token，不檢查是否過期。localStorage 讀寫一律包 try/catch（儲存空間被封鎖時視為沒有 token，不丟例外）。

### 樣式
- 全域 reset / tokens 放 `src/styles/`（scss）。元件色彩/間距盡量用 `variables.scss` 的 token。
- 頁面樣式外掛到模組 `styles/*.scss`，頁面以 `<style scoped lang="scss" src="../styles/xxx.scss">` 引入（保持 scoped、同時讓 SFC 變薄）。葉子元件可用內嵌 `<style scoped lang="scss">`。

## 路由
- route name 集中在 `shared/constants/routes.js` 的 `ROUTE_NAMES`；各模組 `routes.js` 只引用、不硬寫字串。
- `router/index.js` 把各模組 `routes` 以 `...xxxRoutes` 組進 `DefaultLayout` children（登入頁為頂層）。**頁面採 lazy load**（`() => import(...)`）。
- 新增頁面流程：補 `ROUTE_NAMES` → 在模組 `routes.js` 加 route → 在 `router/index.js` spread 進來。
- 全域守衛用 `isAdminAuthenticated()` 判斷登入（含 JWT 過期檢查）：沒登入或 token 已過期，開任何頁面（含 `/`、`/dashboard`）都會導到 `/pages/login`。

## 資料流（一般頁面）

```text
XxxPage.vue (orchestration)
  -> useXxx() composable（狀態/互動）
       -> xxxApi.js -> httpClient -> backend
       -> utils（純轉換）
  -> 子元件（props in / emit out）
```

## 測試
- 純函式 / 業務規則用 Node 內建 `node:test`（`*.test.js` colocate）。執行：
  `node --import ./tools/test-alias.register.mjs --test`（loader 讓 `@/` alias 在測試中可解析）。
- 優先測：mapper、filters、欄位定義、payload builder、狀態表、`shippableOrders` 之類聚合邏輯、shared utils。

## 跨模組相依
- `shared/` **不可** import `modules/`。
- 模組之間原則上不互相 import；但本專案領域天然巢狀（活動 ⊃ 商品 ⊃ 訂單 ⊃ 庫存、報表跨多域），少數**領域相依**是允許的。目前實際存在的（皆以 `@/modules/...` import，可用 Grep 核對）：
  - `inventory → activityProduct`：api（`activityProductApi`）與 utils（`productMapper`、`productFilters`、`productPricing`、`productTableColumns`）；`inventory` 目前沒有 import `order`。
  - `order → activity`：utils（`activityMapper`，含活動狀態 `ActivityEnum`）。
  - `report → activity`（utils：`activityMapper`）與 `report → order`（utils：`orderStatuses`）。
  - `customer → order`（components：`OrderStatusChip`，訂單狀態標籤）、`dashboard → order`（components：`OrderStatusChip`；utils：`orderDisplay`，首頁兩週內的訂單）與 `dashboard → activity`（utils：`activityMapper`，待辦活動的預購 / 現貨與活動狀態文字）、`activityProduct → activity`（`activityApi`）、`activity → systemCode`（`systemCodeApi` 的 `listAnimateTypes`）。
  - `search → order`（api：`listOrders`；utils：`orderDisplay`、`orderStatuses`）與 `search → customer`（api：`listCustomers`；utils：`customerFilters`）：Ctrl K 全域搜尋同時查訂單與顧客。
  - `customer → coupon`（components：`IssueCouponDialog`，顧客詳情的「發券」；utils：`couponDisplay`，券的狀態標籤與台灣日期工具 `getTaiwanDateString` / `isValidDateString` / `formatTaiwanDate`，顧客詳情的優惠券清單與 `customer/utils/customerBirthday.js` 的生日檢查用；`inviteSettings` 的 `formatInviteMemberName`，`customer/utils/customerInvite.js` 顯示邀請人用；styles：`customer/components/PointAdjustDialog.vue` 以 `<style scoped lang="scss" src="../../coupon/styles/coupon-dialog.scss">` 共用優惠券對話框的外觀，這是相對路徑、Grep `@/modules` 找不到）。`coupon` 不 import `customer`。
  - `systemCode → activity`（utils：`activityMapper`）、`systemCode → order`（utils：`orderStatuses`）、`systemCode → wishPool`（utils：`wishPoolDecisions`）：只有 `utils/statusCodeReference.js`（狀態碼參考分頁）用，直接拿各模組的狀態常數，標籤才和其他頁面一致。
  - `layouts/DefaultLayout.vue → order`（`stores/newOrdersStore`，未處理訂單輪詢與選單徽章）、`→ dashboard`（`stores/dashboardSummaryStore`，庫存 / 許願池徽章）、`→ search`（`components/GlobalSearchDialog`、`utils/globalSearch`）；layout 不屬於 `shared/`，可以 import 模組。
  新增此類相依前先想清楚方向，避免循環；上面清單與實際不符時請一併更新。

## 新增功能放哪裡
- 新 API：在該模組 `api/xxxApi.js` 加函式（呼叫 httpClient），endpoint 字串只出現在 api 檔。
- 新頁面：模組 `pages/` 加 `XxxPage.vue`（薄）；複雜 UI 拆到模組 `components/`。
- 可重用互動：模組 `composables/`（若跨模組共用 → `shared/composables/`）。
- 純資料轉換：模組 `utils/`（若跨模組共用 → `shared/utils/`）。
- 指向 WebClient 的公開頁連結若只屬於單一功能，放在該功能 `utils/`（例如活動的 `activityFormUrl.js`），避免回到頁面內硬寫路徑。

## 命名慣例
- 頁面：`XxxPage.vue`（PascalCase）。元件：PascalCase。
- Composable：`useXxx.js`。API 模組：`xxxApi.js`。Util：以用途命名。
- route name：`ROUTE_NAMES.XXX`。

## 既有模組
`dashboard`（今日待辦）、`auth`（登入；左側淺色品牌面板＝方眼點底 + 錯落的圖塊（標誌 + `shared/constants/navigation` 的 `MODULE_NAV_ITEMS` 各模組圖示與代表色，跟側欄同一份）+ 系統名稱，不放說明文字；窄螢幕只剩標誌頂列）、`activity`（活動）、`activityProduct`（活動商品）、`systemCode`（系統代碼管理：作品 / 活動種類 / 商品種類 / 出貨方式，加上唯讀的狀態碼參考）、`inventory`（庫存）、`order`（訂單）、`customer`（顧客）、`report`（報表分析）、`wishPool`（許願池）、`search`（Ctrl K 全域搜尋，沒有自己的頁面）、`coupon`（優惠券與點數：券種、手動發券、已發出的券、點數兌換規則、邀請好友）。

## 功能備註：左側選單

- **單一來源**：功能入口（名稱、路徑、圖示、代表色、分組）集中在 `src/shared/constants/navigation.js` 的 `NAV_GROUPS`。左側選單 `layouts/AppSidebar.vue` 依分組顯示（今日待辦／商品／銷售／行銷／分析與設定），登入頁品牌面板的圖塊用 `MODULE_NAV_ITEMS`（排除今日待辦本身）的圖示與代表色。首頁不再放功能入口卡片（功能都從選單進）。新增功能入口只改這個檔，`path` 要與模組 `routes.js` 一致（`navigation.test.js` 檢查 key / path 不重複、圖示存在）。
- **`label` vs `title`**：`label` 是選單上的短名稱（例如「訂單」），`title` 是完整功能名稱（例如「訂單管理」；原本給首頁卡片用，目前沒有畫面使用）。
- **目前頁面標示**：`isNavItemActive(item, path)` 比對路徑本身與子路徑，所以 `/activities/42/products` 會標示「活動與商品」。
- **外觀**：側欄是淺色（白底 + 右側細分隔線，跟白色頁首連成 L 形外框）。每個入口的圖示放在該模組代表色（`accent`）的淡色小圖塊裡，目前頁面整列淡染模組色、圖塊變實色——跟登入頁品牌圖塊同一套語彙。頁首（`DefaultLayout`）沿用同一套：10px 圓角搜尋框、登入者是頭像圖塊（名稱第一個字）+ 名稱、登出是無框按鈕（hover 淡灰底，同側欄「收合選單」）。頁首不放新訂單鈴鐺：未處理數看側欄訂單徽章，清單在首頁「兩週內的訂單」（未處理排最前面）。
- **徽章**：項目以 `badge` 指定來源鍵（`NAV_BADGES`：訂單 `newOrders`、庫存 `outOfStock`、許願池 `pendingWishes`），`DefaultLayout` 把數字對應進 `badgeCounts` 傳給選單：訂單用 `newOrdersStore.count`；庫存缺貨數與許願池待處理數用 `dashboardSummaryStore`（見「功能備註：首頁今日待辦」）。兩個 store 都由 `DefaultLayout` 掛載時開始輪詢、卸載時停止。選單只讀 store，不另外打 API。螢幕報讀文字用 `getNavBadgeAriaLabel`（單位在 `NAV_BADGE_UNITS`：「筆未處理」「項缺貨」「筆待處理」）。
- **收合與窄螢幕**：寬螢幕可收合成只剩圖示（224px → 68px），偏好以 `cc-admin.sidebar-collapsed` 存 localStorage（`shared/utils/preferences.js`，無痕或被封鎖時回預設值、不丟錯）。≤ 860px 時側欄改為從左滑出的抽屜，由頁首漢堡鈕開啟，點背景、按 Esc 或換頁就關閉；此時收合設定不套用。

## 功能備註：精簡表格與詳細資料抽屜

目的是讓一般筆電寬度不用左右捲動：表格只留判斷與操作需要的欄位，其餘欄位點**名稱**後在右側抽屜看。

- **欄位定義保留全部欄位**：收起來的欄位在欄位定義加 `hidden: true`，表格元件用 `shared/utils/tableColumns.getVisibleColumns` 過濾後才畫表頭與儲存格（儲存格依 `column.key` 輸出，不是依位置）。隱藏欄位仍留在定義裡，因為 `useTableSort` 的預設排序要用（活動 `activityPeriod`、商品 `updatedAt`）。
  - 活動（`activity/utils/activityTableColumns.js`）：顯示 名稱（含縮圖）/ 狀態 / 預購 / 活動期間 / 操作；地址、運費模式、開團狀態、類型、動漫、官方出貨期間、備註收進 `ActivityDetailDrawer`。
  - 商品（`activityProduct/utils/productTableColumns.js`，活動商品頁與庫存管理共用 `shared/components/ProductTable.vue`）：顯示 名稱（含縮圖與圖片張數）/ 售價 / 庫存（庫存管理多一欄訂購數量）/ 庫存狀態 / 操作；商品類型、台幣 / 日幣成本與匯率、活動模式、備註、更新時間與全部圖片收進 `shared/components/ProductDetailDrawer.vue`。
  - 訂單（`order/utils/orderColumns.js`）：顯示 訂單編號 / 訂購人 / 帳號後五碼 / 金額 / 訂單狀態 / 建立時間 / 操作；LINE 名稱收起來，改在訂單明細看（寬螢幕排在表格右邊、較窄時從右側滑出，見「功能備註：訂單管理頁」）。帳號後五碼預設顯示，搭配「待對帳」篩選直接在列表核對入帳。點訂單編號開明細，正在看的那列會標底色。
  - 顧客（`customer/utils/customerTableColumns.js`）：Email、電話收起來，點顧客名稱開原本的顧客詳情視窗。
  - 許願池（`wishPool/utils/wishPoolTableColumns.js`）：顯示 許願商品（縮圖 + 作品 + 活動名稱）/ 支持數 / 開團決定 / 建立時間 / 操作；編號、商品圖片、商品連結收進 `wishPool/components/WishPoolDetailDrawer.vue`（藍色 `#2f6f8f`）。抽屜由 `WishPoolTable` 自己管理（`useDetailDrawer(sortedItems)` + `useDialogScrollLock`），表格與抽屜都能改開團決定。
  - 原本的「備註預覽 + 備註彈窗」（`ActivityNoteDialog` / `useNoteDialog`）已移除，備註改在抽屜內顯示（`sanitizeHtml`）。
- **列操作選單** `shared/components/RowActionsMenu.vue`（訂單、顧客）：每列一個「⋯」按鈕，`items = [{ key, label, danger?, disabled? }]`，選了就 `select(key)`。危險動作（刪除 / 停用）一律放**最後**、紅字、上方分隔線。選單 teleport 到 body 用 fixed 定位（不被表格的 `overflow` 裁掉，下方放不下就往上開）；捲動、縮放視窗、點外面、Tab 都會關閉；方向鍵 / Home / End 移動，Esc 關閉並把焦點還給「⋯」。元件是多個根節點，不要從外面傳 class。
- **麵包屑** `shared/components/AppBreadcrumbs.vue`：`items = [{ label, to? }]`，最後一項是目前頁面。活動商品頁用它取代原本的 `router.back()` 返回鍵（首頁 / 活動與商品 / 活動名稱・商品管理），直接開網址或從別處進來也回得到正確的上一層。
- **按鈕一律只放圖示、同一動作同一個圖示**：
  - 圖示路徑只有一份：`shared/constants/actionIcons.js`（`ACTION_ICON_PATHS`：edit / plus / trash / copy / link / check / close / ban / products / stockIn / stockOut / history / download / upload / mail / line / status / preorderDone / stocked / search / filterReset / columns / chevronLeft / chevronRight / menu / bell / logout），用 `shared/components/ActionIcon.vue` 畫。頁面標題的大圖示用 `navigation.js` 的 `NAV_ICON_PATHS`（與左側選單同一個圖），不要在頁面另外寫 path。`actionIcons.test.js` 會掃所有 `.vue`，用到不存在的圖示名稱會失敗。
  - 工具列 / 頁首 / 分頁 / 清除條件：`AppButton` 帶 `icon` + `label`（不放 slot 文字）→ 變成方形圖示鈕，`label` 自動當 `title` 與 `aria-label`。primary 顏色可用 `--app-button-accent` / `--app-button-accent-hover` 改模組色（預設活動紅）。
  - 表格列上的按鈕：`shared/components/IconActionButton.vue`（`icon`、`label` 必填，`primary`、`accent` 模組色）。`label` 要寫清楚是哪一筆（例如「編輯活動：名稱」）。
  - 對話框右上關閉：`IconButton` 不放內容就是 close 圖示，`aria-label` 同時當 `title`。
  - 「欄位」按鈕（`ColumnPicker`）只剩圖示。
  - **保留文字的按鈕**：對話框底部的確認 / 取消、分頁籤、篩選 chip、下拉選項、「⋯」選單項目、排序表頭、可點的名稱、登入、報表期間快選、批次匯入視窗內部、頁首搜尋框（它長得像輸入框）。
  - **按不了就不顯示**：清除條件只在有條件時出現（`v-if`）；上一頁 / 下一頁在頭尾時加 `is-unavailable`（`visibility: hidden` 保留位置、仍 `disabled`）；訂單「一鍵改為…」只在活動已結束時出現；勾選工具列在超過上限時不出現「改狀態 / 寄確認信 / 發 LINE 通知」，沒有能寄的訂單時不出現「寄確認信」、沒有能發 LINE 的訂單時不出現「發 LINE 通知」；訂單表單的「新增商品 / 刪除商品」在商品鎖定時不出現；許願池列上已經是該決定的那顆不出現。送出中只停用、不拿掉。
- **抽屜外框** `shared/components/DetailDrawer.vue`：右側滑出、`accent` 套模組色（活動紅、商品 / 庫存綠、訂單橘）、開啟時焦點在關閉鈕、Tab 只在抽屜內循環、Esc 或點背景關閉、關閉後焦點回到原本點的名稱（焦點已經被移到別處時不搶回來）。操作按鈕放 `actions` slot，套 `.drawer-action` / `.drawer-action--primary`，**只放圖示**（`shared/components/ActionIcon.vue`，圖示路徑在 `shared/constants/actionIcons.js`），名稱放在按鈕的 `title`（滑過提示）與 `aria-label`。**按不了的按鈕不顯示**：動作按鈕用 `v-if` 拿掉（例如許願池已經是「已開團」就不出現「設為已開團」；送出中的暫時狀態只停用、不拿掉，避免按下後整排按鈕閃一下），上一筆 / 下一筆在第一筆 / 最後一筆時藏起來（`visibility: hidden` 保留位置、仍 `disabled`），只有一筆時整組不出現。
  - `inline` 模式（目前只有訂單頁寬螢幕使用）：不蓋住頁面、直接排在版面裡當側欄，不鎖焦點、不搶焦點、沒有背景遮罩；Esc 只在焦點位於側欄內時關閉（避免同時開著的表單視窗按 Esc 連側欄一起關）。模式不能在開著時切換，要切換請用 `key` 重新掛載。
- **狀態** `shared/composables/useDetailDrawer(itemsRef)`：只記住選取的 id，資料每次從目前清單找（重新載入後抽屜顯示新資料；該筆被篩掉或刪除時抽屜自動關閉）。上一筆 / 下一筆走傳進來的清單順序（`shared/utils/detailNavigation.js`）：活動頁是目前分頁籤排序後的清單、活動商品頁是篩選 + 排序後的完整清單（可跨表格分頁）、庫存管理是畫面順序（活動分組 → 組內排序，收合的分組也走得到）。
- **抽屜按鈕先關抽屜再做事**（編輯、複製、進貨 / 出貨 / 明細…），避免抽屜和表單視窗疊在一起。頁面把 `isDetailOpen` 併入 `useDialogScrollLock` 的條件。
- 抽屜顯示的是表格已有的資料，不另外打 API（訂單明細例外：要取 `GET /api/orders/{id}` 才有商品與收件資料）。

## 功能備註：表格「欄位」自選

活動、活動商品、庫存管理、訂單、顧客、許願池的列表上方都有「欄位」按鈕，讓管理員自己勾選要顯示的欄位，設定記在瀏覽器（每個列表各自記）。

- **欄位定義**：`hidden: true` 是預設收起；`locked: true` 是一定要顯示、不出現在選單裡的欄位（訂單 `id`、顧客 / 活動 / 商品 `name`，以及許願池 `animateTypeName`、`productImageUrl`——圖片網址顯示成文字沒有意義）。`actions` 欄一律不能關。沒有專屬儲存格樣式的欄位（例如預設收起、被使用者打開的備註、成本、更新時間）由表格的最後一個 `v-else` 用 `shared/utils/tableColumns.getColumnCellText(column, item)` 顯示成單行文字（`getDisplay` 優先，否則 `getValue`；空值顯示「—」；過長用全域 `.table-text-cell` 截斷、滑過看全文）。所以要讓欄位打開時好看，在欄位定義補 `getDisplay`（例如商品 `costTwd` 顯示 `NT$ x`、`updatedAt` 走 `formatDateTime`、活動 `officialShippingPeriod`、許願池 `id` 顯示 `#id`）。
- **純函式** `shared/utils/tableColumns.js`：`isColumnToggleable` / `getToggleableColumns`、`applyColumnVisibility(columns, overrides)`（`overrides = { [key]: true 顯示 / false 隱藏 }`，只影響可開關的欄位，回傳新物件不改原定義）、`normalizeColumnOverrides`（只留和預設不同、而且還存在的欄位，欄位改名或刪除後舊設定自動被清掉）。
- **狀態** `shared/composables/useColumnPreferences(storageKey, columns)` → `{ columns, columnOptions, hasCustomColumns, setColumnVisible, resetColumns }`。存的是整理過的 overrides（`shared/utils/preferences.js` 的 `readJsonPreference` / `writeJsonPreference`；沒有自訂時 `removePreference` 把 key 刪掉）。localStorage key：`cc-admin:columns:activities`、`cc-admin:columns:activity-products`、`cc-admin:columns:inventory`、`cc-admin:columns:orders`、`cc-admin:columns:customers`、`cc-admin:columns:wish-pool`。
- **按鈕** `shared/components/ColumnPicker.vue`：只有圖示（三欄格子），`options`（`columnOptions`）、`hasCustom`、`accent`（模組色）、`label`（無障礙名稱，也是滑過提示）；勾選發出 `toggle(key, checked)`，「恢復預設」發出 `reset`。有自訂時按鈕變模組色並帶一個小圓點。面板 teleport 到 body、fixed 定位（和 `RowActionsMenu` 同做法）：點外面、捲動頁面、縮放視窗、Tab 離開都會關閉，Esc 關閉並把焦點還給按鈕。
- **排序仍用原本的欄位定義**：頁面把套用後的 `columns` 傳給表格（`ProductTable` / `ActivityTable` / `CustomerTable` / `WishPoolTable` 的 `columns` prop；訂單頁直接在頁面用），表格內 `useTableSort` 照樣拿預設欄位定義，所以隱藏欄位當預設排序依據不受影響。
- 收起來的欄位仍可在點名稱開啟的詳細資料（抽屜 / 訂單明細 / 顧客詳情）看到，選單裡有這句提示。

## 功能備註：活動功能頁籤與 `activityId` 網址參數

- **活動商品頁的頁籤** `activityProduct/components/ActivitySectionTabs.vue`（麵包屑下方）：活動資訊 / 商品（目前頁，附商品數）/ 訂單 / 庫存，都是 `RouterLink`，從某個活動直接跳到其他功能的同一個活動。
- 這些頁面都認得網址的 `?activityId=`：
  - **活動列表**（`ActivityListPage`）：活動載入完後打開該活動的詳細資料抽屜。活動被目前的搜尋條件篩掉時先清除搜尋；再用 `activity/utils/activityListTabs.js` 的 `findActivityListTabKey` 切到它所在的狀態分頁。找不到（例如已刪除）顯示「找不到活動 #id（可能已刪除）。」。處理完把 `activityId` 從網址移除（`router.replace`），之後換分頁、關抽屜不會又被打開；已經在頁面上時網址再帶 `activityId` 也會處理（watch）。
  - **訂單管理**（`OrderListPage`）：選取該活動，必要時先切到它所在的流程分頁（見「功能備註：訂單管理頁」的流程分頁籤）。
  - **庫存管理**（`InventoryPage`）：只顯示該活動的商品（`inventory/utils/inventoryProductGroups.js` 的 `filterInventoryProductsByActivity`，在 `useInventoryProducts` 的其他篩選之前套用）。篩選列最上方顯示「只顯示活動：活動名稱 ✕」，按 ✕ 或「清除篩選」會把 `activityId` 從網址拿掉、回到全部活動。資料載入完時用 `pickInventoryModeWithProducts` 選模式：目前模式（現貨 / 預購）沒有這個活動的商品、另一個有，就切過去；之後重新載入（例如進貨完）只在目前模式空掉時才切換。

## 功能備註：運費模式 / 補運費 / 訂單總額

**活動表單（`activity` 模組 `ActivityFormDialog.vue` + `useActivityForm.js`）**

- **活動期間的結束時間預設為 20:00**：管理員從日期區間選擇器選取活動結束日期時，`activityEndDate` 帶入當日 `20:00`；官方出貨期間與列表日期篩選仍以當日 `23:59` 作為結束邊界。
- **現貨活動不顯示運費模式與開團設定**：整段運費/開團 UI 以 `v-if="form.isPreOrder"` 包住；切到現貨時 watch 會把官方出貨期間清空、運費模式強制回 `NoShipping`、分攤規則回 `ByQuantity`、關閉「允許顧客補運費」，避免殘留預購設定被存入或卡驗證。
- **預購**才顯示且必填「官方出貨期間」：表單欄位與 API payload 使用 `officialShippingStartTime` / `officialShippingEndTime`；現貨 payload 不送官方出貨欄位，列表與表格以 `-` 顯示。
- **複製活動**共用活動表單的 `copy` mode：點擊複製先預填來源活動（名稱加「（複製）」），狀態強制 `NotStarted (0)`，預購開團狀態強制 `Recruiting`、現貨為 `NotRequired`；儲存時才以 multipart `POST /api/activities/{sourceId}/copy` 建立副本，不把來源 id 塞進 payload `id`。
- **表單純規則集中在 `src/modules/activity/utils/activityFormRules.js`**：create/edit/copy mode mapping、validation、multipart entries 組裝都在純函式，供 composable 與 colocated `node:test` 共用，避免引入 Vue runtime。
- **預購**才顯示運費模式：`PerItemPrepaid`（境內固定運費：每件預收＋運費成本＋成團數量）、`FreeOverAmount`（滿額免運：免運門檻＋**運費成本**，未達門檻時由顧客分攤該整筆運費）、`NoShipping`（買了就免運：開團數量）。
- **分攤規則唯讀、由運費模式決定**：不給管理員選（`deriveShareRule(mode)`：`FreeOverAmount→ByAmount`、其餘 `→ByQuantity`），前端僅唯讀顯示、後端強制決定。

**訂單顯示（`order` 模組 `OrderListPage.vue` + `orderColumns.js`）**

- 訂單「金額 / 訂單總額」一律顯示後端算好的 **`grandTotal`（= 商品小計 `total` − 優惠券折抵 `discountAmount` + 補運費 `shippingFee`）**，前端不自行加總；明細另列「商品小計 / 優惠券 / 補運費」拆解（有折抵或補運費 > 0 時，各列只在有值時出現）。列表排序基準也用 `grandTotal`。詳見 [後端計算顯示值] 原則。

**報表 / 顧客金額口徑（`report`、`customer` 模組）**

- 報表的營收類數字都由後端算好、口徑是「商品小計 − 優惠券折抵」（不含補運費）：`ReportKpiCards.vue` 多一張「優惠券折扣總額」（`kpis.discountTotal`），卡片下方的 `.kpi-note` 寫明口徑；損益（`utils/profitReport.js` + `MarginPanel.vue`）的「商品營收」已扣掉折抵，另有一列扣項「其中扣掉的優惠券折扣」（`discountAmount`，只在 > 0 時出現，顯示用、不再相減）與商品表的「優惠券折扣」欄（後端依各商品小計比例分攤）。熱銷商品的營收仍是未扣折扣的商品小計。
- 顧客詳情的「累計消費」＝後端 `totalSpent`（商品小計 − 優惠券折抵 ＋ 補運費，不含已取消訂單），滑過提示寫明口徑。

## 功能備註：登入過期（JWT exp）

- 後台登入用 JWT（存 localStorage，有效 120 分鐘，無續期）。過去路由守衛只檢查「token 存在」，儀表板又不一定會打 API 而等不到 401，所以關掉頁面隔幾天再開，畫面會停在首頁。現在 `authSession.js` 會解析 JWT payload 的 `exp`（`getTokenExpiry`，base64url + UTF-8），`isTokenExpired(token, { now, leewayMs })` 判斷是否過期。
- **過期策略**：距離 `exp` 不到 10 秒（`TOKEN_EXPIRY_LEEWAY_MS`）就視為已過期（避免請求送出途中才失效）；**格式錯誤的 token、沒有 `exp`、`exp` 不是數字，一律視為已過期**（後端簽發的 token 一定帶 `exp`，讀不出來就不是有效憑證，直接重新登入）。
- `isAdminAuthenticated()` / `getValidAdminToken()`：有 token 且未過期才算登入；過期或無效時**清除 token（含舊 `adminSession` key 的遷移）並視為未登入**。因此 router 守衛與根路徑 redirect 在重新開啟頁面時，過期的登入都會導到登入頁。
- **頁面保持開著、分頁被切走很久再切回來**：沒有 API 請求就不會有 401，所以 `DefaultLayout`（只有登入後才掛載）呼叫 `shared/composables/useSessionExpiryWatcher`，在 `visibilitychange`（變成可見）與 `window` 的 `focus` 時重新檢查（純函式 `shared/utils/sessionWatcher.js`，元件卸載時移除監聽）；發現失效就走跟 401 相同的 `httpClient.handleUnauthorized`（清 token、同步 `authStore`、導回登入頁，含防重入）。目前不設定時器，頁面持續開著且沒切走時，仍由下一個 API 的 401 處理。
- 注意：多數 composable 開頭的 `if (!getAdminToken())` 只是「有沒有 token」的前置檢查，不含過期判斷；過期時請求會以 401 收場並走上述導頁。

## 功能備註：訂單管理頁（`order` 模組）

- 左側活動列表只列活動（名稱、類型、狀態、未處理筆數徽章），**不再有「可訂購商品」摘要區塊**。頁面載入與切換活動時**不再取商品清單**：`products`（`/api/orders/activities/{id}/products`）只給「編輯訂單」視窗的商品下拉選單使用，改由 `useOrderForm.openEditOrder` 在打開視窗時才呼叫 `useOrders.loadProducts()`（與訂單明細同時發出，視窗顯示時已備妥）。
- **活動分頁（尚未結單 / 已結單 / 預購已完成 / 商品已入庫 / 已完成）由後端依「該活動所有非取消訂單的最低訂單狀態」歸類**（見後端 `OrderActivityTab`），所以訂單狀態一改，活動可能就要換分頁。
- **狀態變更後立即重整**：編輯訂單儲存、批次改狀態（`一鍵改為…`、勾選後的「改狀態」）、刪除訂單、寄送確認信（單筆或勾選批次；後端會把狀態改成「已寄送訂單確認信」，且先改狀態再寄信，所以成功或失敗都重整）完成後，頁面呼叫 `refreshOrderPage`：`useOrders.refreshAfterOrderChange()`（重新取得活動列表、目前活動的訂單、開著的訂單明細）加上 `newOrdersStore.refresh()`（側欄徽章與活動徽章；首頁卡片由 `dashboardSummaryStore` 在換頁時更新）。重整會**停留在目前分頁 / 活動 / 搜尋條件 / 頁碼**（活動列表以 `preserveSelection` 載入，純函式 `utils/orderActivitySelection.js`）；只有目前活動已不屬於這個分頁（例如批次改成「預購已完成」後移到下一個分頁）時，才退回列表第一個活動並回到第 1 頁。
- **訂單編號顯示**：訂單管理頁的**列表第一欄（欄位名稱「訂單編號」）、右側明細標題、刪除確認視窗**顯示顧客看到的訂單編號（`orderNo`，如 `CJ202610230003`），沒有編號的訂單（後台自建、較早的）退回內部 id（`#265`），統一走 `utils/orderDisplay.js` 的 `formatOrderNumber`。該欄排序仍用內部 id。列表 API（`OrderResponse`）與明細 API 都帶 `orderNo`。
  - **刻意保留內部 id 的地方**：明細標題上方的小字 `ORDER #id`（讓管理員仍看得到內部 id；有 `orderNo` 的訂單會同時看到兩種號碼，這是刻意的）。
  - **目前仍顯示內部 id 的地方**：寄確認信與發送 LINE 通知成功後的狀態訊息（`useOrderRowActions.js`，`訂單 #id 確認信已寄送…`／`訂單 #id LINE 通知已發送…`，尚未改用 `formatOrderNumber`）；顧客管理的顧客詳情（`CustomerDetailDialog.vue`）與庫存進貨視窗（`ProductStockTransactionDialog.vue`）的訂單清單——後兩者是因為後端 `CustomerOrderResponse` 與庫存用的 `ShippableOrderResponse` 沒有 `orderNo` 欄位，前端沒有資料可顯示；要改需先讓後端回傳。
- **搜尋框**（列表上方「搜尋」欄）：關鍵字可以是**訂單編號、訂購人、LINE 名稱**的任一段文字，規則集中在純函式 `utils/orderSearch.js` 的 `matchesOrderKeyword`（由 `useOrders` 的 `filteredOrders` 呼叫）：全形轉半形並忽略大小寫；以空白分隔的每個詞都要在三個欄位的任一個出現，順序不拘（`chen amy` 找得到 `Amy Chen`）；訂單編號比對的是列表第一欄實際顯示的值（沒有 `orderNo` 的舊訂單用 `#id` 搜尋，有編號的訂單則搜不到 `#id`）。這是**前端篩選**：頁面已載入目前活動的全部訂單（`listAllOrdersByActivity`），搜尋不打 API，所以改這個搜尋框的規則不需要動後端。（後端不分活動的 `GET /api/orders?keyword=` 另有自己的比對規則，給 Ctrl K 全域搜尋用，見「功能備註：Ctrl K 全域搜尋」。）
- **勾選訂單批次操作**：表格最左邊是勾選欄（不在「欄位」選單裡、不能關）。表頭勾選框只作用在**目前這一頁**（全選 / 部分 / 沒有），其他頁的勾選保留；篩選、搜尋、重新載入、換活動後看不到的訂單自動取消勾選（`pruneSelectedIds`），批次不會改到畫面外的訂單。有勾選時篩選區下方出現批次工具列（`.selection-toolbar`，淺奶油底 + 左側橘色邊條，捲動時黏在上方）：「N 筆已選取」加圖示 + 文字的膠囊按鈕：改狀態（status，橘色實心）/ 寄確認信（mail）/ 發 LINE 通知（line，綠色字）/ 取消選取（close，透明）。純函式在 `utils/orderSelection.js`，狀態與動作在 `composables/useOrderBulkSelection.js`，確認視窗 `components/OrderSelectionBulkDialog.vue`（和活動層級的 `OrderBulkStatusConfirmDialog` 是兩個不同入口）。
  - **改狀態**：只能選 3 顧客已付款 ～ 7 訂單已完成（`BULK_SELECTION_STATUS_OPTIONS`），**不提供批次取消**；已取消的訂單前端先排除、後端也會跳過。呼叫 `orderApi.bulkUpdateOrderStatus(orderIds, orderStatus)` → `POST /api/orders/bulk-status`，一次最多 **200** 筆（`MAX_BULK_ORDER_COUNT`，超過時工具列提示、批次按鈕不出現；與後端 `OrderService.MaxBulkOrderCount` 一致）。改為 3 時後端會一併把付款狀態設為「款項已收到」、補運費「未付款自行運費」改為「已付款自行運費」；改為 6 時**不會**自動發 LINE 到貨通知（視窗內有提示，需要時再用「發 LINE 通知」手動發送）。結果訊息列出更新筆數、沒變動的筆數（原本就是該狀態或已取消）與前端略過的已取消筆數。這個入口不限活動是否已結束（活動層級的「一鍵改為…」才限已結束）。
  - **寄確認信**：只寄狀態 1、2 的訂單（`canSendConfirmationEmail`，與後端 `MarkConfirmationEmailSentAsync` 的守衛一致），其他狀態直接略過；全部都不能寄時按鈕停用。前端依序一筆一筆呼叫 `POST /api/orders/{id}/send-confirmation-email`（`silent`，視窗按鈕顯示「寄送中 n / N」），單筆失敗不影響其他筆，全部跑完才 `refreshOrderPage` 一次；訊息列出寄出 / 失敗 / 略過筆數，失敗明細最多列 5 筆（用 `formatOrderNumber`）。
  - **發 LINE 通知**：只發「狀態 1、2、6 且已綁定 LINE」的訂單（`canSendLineNotification`：`isLineNotificationStatus` + 列表的 `hasLineAccount === true`，後者由後端 `OrderResponse.hasLineAccount` 提供；其他狀態後端回 409）。卡片依狀態和單筆發送相同：狀態 1、2 發訂單確認卡片、6 發到貨 / 出貨聯絡卡片（`isLineArrivalCard`，視窗列出兩種各幾筆）；**不改訂單狀態**、可重複發送。和寄確認信共用 `runSequentially`：依序呼叫 `POST /api/orders/{id}/send-line-notification`（`silent`，不開全域 loading 與錯誤彈窗，失敗收進結果），完成後仍走 `refreshOrderPage` 與清空勾選，與其他批次一致。結果訊息列出發送 / 失敗 / 未綁定 LINE / 狀態不能發送（3～5、7、已取消，`statusSkippedCount`）筆數（`describeBulkLineResult`），失敗明細同樣最多 5 筆（`describeBulkFailures`）；常見失敗是賣貨便訂單的活動沒設定 7-11 賣貨便連結。視窗提醒每則推播都計入 LINE 官方帳號每月訊息額度。
  - 送出期間（`isBulkSubmitting`）勾選框、工具列與視窗的關閉都停用；完成後清空勾選。改狀態失敗時關閉視窗、保留勾選方便重試。
- **發送 LINE 通知**：訂單明細（`OrderDetailPanel`）最上方的按鈕列只放圖示（`ActionIcon`；名稱與「寄送中…」「下載中…」等狀態放在 `title` 滑過提示與 `aria-label`，進行中時圖示閃爍；按不了的不顯示：沒綁 LINE、或訂單狀態不是 1、2、6（`isLineNotificationStatus`）就沒有 LINE 鈕，別筆正在寄信 / 發 LINE 時先藏起來，這一筆自己在寄送中則保留），在「編輯訂單」「寄確認信」旁有獨立的 LINE 綠色按鈕「LINE 通知」（`.order-detail__action--line`），呼叫 `orderApi.sendOrderLineNotification` → `POST /api/orders/{id}/send-line-notification`，由後端以 LINE Messaging API 推播 Flex 卡片。**只有狀態 `1` 顧客已下單、`2` 已寄送訂單確認信、`6` 已聯絡顧客出貨事項可以發**（`3`～`5` 已付款後再提醒匯款不合適，`7` 已完成、`8` 已取消不需再通知；後端對這些狀態回 409）。**卡片內容依訂單狀態而定**（後端決定，前端只改按鈕文字）：狀態 `1`、`2` 送「訂單確認」卡片（引導顧客至 Email 查收確認信與匯款資訊）；狀態 `6` 送「到貨／出貨通知」卡片，配送方式為 7-11 賣貨便時卡片附上活動的賣貨便賣場按鈕（見下方「7-11 賣貨便賣場連結」）。另外，**系統不會自動發送 LINE 通知**（訂單轉為 `6`、批次改狀態、出庫都不會），一律由管理員手動按鈕發送。邏輯在 `useOrderRowActions.js` 的 `sendLineNotification`（`sendingLineOrderId` / `isSendingLineNotification` 防重複點擊）：成功顯示「訂單 #id LINE 通知已發送至 {recipient}。」（`recipient` 為會員 LINE 顯示名稱或 LINE userId），失敗顯示後端訊息。**與寄確認信互相獨立**：後端不改訂單狀態，所以發送後**不重整**列表，也不會因此寄信；要兩者都做需分別點兩個按鈕。明細沒有 `memberLineUserId`（後台自建、未綁定或已刪除會員的訂單）或發送中時按鈕停用；`title`/`aria-label` 由 `utils/orderDisplay.js` 的 `getLineNotificationActionLabel` 決定，優先順序為「此訂單未綁定顧客 LINE 帳號」→「LINE 通知發送中」→ 依 `isArrivalLineNotificationStage`（`Number(orderStatus) === 6`）顯示「發送 LINE 到貨／出貨通知」或「發送 LINE 通知」。**可發送的狀態（1、2、6）與選卡片的條件，和後端 `OrderLineNotificationRules` 是兩份獨立實作，後端改了要同步改前端。**
- **7-11 賣貨便賣場連結（活動層級 `storePickupUrl`）**：每個活動可設定一個賣貨便賣場網址，供到貨／出貨 LINE 卡片的賣場按鈕使用。選填、可清除；有填時必須是 `http://` 或 `https://` 網址（`utils/orderDisplay.js` 的 `isValidStorePickupUrl`，空白視為有效＝清除；後端仍應自行驗證）。兩個設定入口：
  - **批次改為「預購已完成」（`4`）時**：`OrderBulkStatusConfirmDialog` 只在 `orderStatus === 4` 時顯示「7-11 賣貨便賣場連結（選填）」輸入框，預填 `initialStorePickupUrl`（頁面傳入 `selectedActivity.storePickupUrl`）。按確認時先驗證，不合法則顯示行內錯誤、不送出；合法則 `confirm` 事件帶 `{ storePickupUrl }`，頁面的 `confirmBulkStatusUpdate` 以第 4 個參數傳給 `orderApi.bulkUpdateActivityOrderStatus`，放進 `POST /api/orders/activity/{id}/bulk-status` 的 `storePickupUrl` 欄位（空字串＝清除）。其他目標狀態 `confirm` 帶 `{}`，payload 不含 `storePickupUrl`（`undefined` 代表不更動）。
  - **訂單列表上方的 `.store-pickup-bar`**（`.orders-header` 與 `.filter-panel` 之間，樣式在 `styles/order-list.scss`）：選了活動且位於「預購已完成」或「商品已入庫」分頁時一定顯示，其他分頁只在已設定連結時顯示。已設定時顯示連結（新分頁開啟，`rel="noopener noreferrer"`；只有通過 `isValidStorePickupUrl` 的值才綁 `href`）與「編輯賣貨便連結」，未設定時顯示提示與「設定賣貨便連結」。按鈕開啟 `ActivityStorePickupUrlDialog`（驗證後 `save` 帶出 trim 過的網址，留空即清除），頁面呼叫 `orderApi.updateActivityStorePickupUrl` → `POST /api/orders/activity/{id}/store-pickup-url`（body `{ storePickupUrl }`），成功後 `refreshOrderPage` 重整（活動列表帶回新值）、關閉視窗並顯示「已更新／已清除活動 7-11 賣貨便賣場連結」；失敗時錯誤顯示在視窗內並保留輸入。
  - 資料來源是活動列表 API（`/api/orders/activities`）每個活動的 `storePickupUrl` 欄位，前端不另外快取。
- **訂單明細的位置**：點訂單編號（或「⋯」選單的「查看明細」）開明細，外框用 `shared/components/DetailDrawer`（橘色 `#c48445`，標題是訂單編號、上方小字 `ORDER #id`，有上一筆 / 下一筆）。訂單頁版面（`.orders-layout`，用 `shared/composables/useElementWidth` 量寬度）**≥ 1340px**（`ORDER_DETAIL_INLINE_MIN_WIDTH`＝活動欄 240 + 表格欄 684 + 明細 380 + 間距）時是 `inline` 模式：明細排在表格右邊、不蓋住表格、不鎖捲動；較窄時從右側滑出蓋在表格上（鎖捲動、焦點鎖在抽屜內）。兩種模式切換時 `DetailDrawer` 以 `key` 重新掛載，焦點與 Esc 行為才會跟著換。抽屜模式下開編輯 / 確認視窗時先把抽屜收起來（`isDetailRendered`），視窗關掉後再出現。
- **訂單明細內容**（`components/OrderDetailPanel.vue`，只負責顯示與發出事件，動作仍由頁面處理）：最上方是帶 icon + 文字的按鈕列（編輯訂單 / 寄確認信 / LINE 通知 / 下載 PDF）；接著是**訂單進度條**：狀態 1–7 共 7 格（`utils/orderStatuses.js` 的 `ORDER_PROGRESS_STEPS` / `getOrderProgress`，已取消 `8` 不算一步、整條變灰），下方文字「第 n / 7 步：狀態名稱・付款：…」；再來是欄位清單：訂購人 / LINE 名稱（`memberDisplayName`）/ Email / 帳號後五碼 / 配送方式 / 收件電話（`recipientPhone`）/ 收件地址（`address`）/ 訂單狀態 / 建立時間，有補運費時多一列「自行補運費」，訂單用過券時多一列「優惠券」（券名＋`#memberCouponId`；券已退回時寫「已退回給顧客」），訂購會員在這個活動有點數紀錄時多一列「點數」（後端 `activityPointStatus`：`issued`「本活動已發 1 點」/ `revoked`「本活動的點數已收回」/ `revokedZero`「…已用掉，沒有扣回」；是**這位會員在這個活動**的狀態，同會員同活動的每張訂單都一樣，標籤走 `utils/orderDisplay.js` 的 `getActivityPointStatusLabel`，沒有紀錄不顯示）；最後是商品清單與訂單總額（`grandTotal`，有折抵或補運費時列出「商品小計 / 優惠券 −NT$… / 補運費」，折抵列標籤走 `utils/orderDisplay.js` 的 `getOrderDiscountLabel`，紅字 `.order-detail__discount`）。收件電話與地址是顧客下單當下的快照，由後端 `GET /api/orders/{id}` 回傳，沒有值（後台自建、較早的訂單、面交無地址）顯示 `-`。
- **鍵盤切換**：明細開著時按 ↑ / ↓ 切換上一筆 / 下一筆（順序同表格目前排序；畫面上不放操作說明）。正在輸入框裡打字、開著視窗、按著修飾鍵，或其他元件已經處理掉這個按鍵（`defaultPrevented`，例如「⋯」選單裡的方向鍵）時不動作。已經開著明細時切換用 `getOrderDetail(id, { silent: true })`，不跳全域 loading 遮罩，明細面板自己變淡（`aria-busy`）。
- **流程分頁籤**：分頁籤前面標步驟編號（1 尚未結單 → 5 已完成），後面顯示該階段的活動數。數字來自 `useOrders.loadTabSummaries`：頁面載入與 `refreshAfterOrderChange` 時，背景（`silent`）把每個分頁的 `/api/orders/activities?tab=` 都取一次存進 `activitiesByTab`；目前分頁用畫面上的活動列表，某分頁取失敗就不顯示它的數字（`tabActivityCounts` 為 `null`）。同一份資料也給 `findActivityTab(activityId)`：網址帶 `activityId` 進來、但活動不在目前分頁時（例如從活動商品頁的「訂單」頁籤進來），`applyRouteSelection` 先切到該活動所在的分頁再選取。網址另帶 `orderId` 時（首頁兩週內的訂單、顧客詳情的訂單、Ctrl K 全域搜尋），除了暫時標示那一列，也直接打開它的明細（先 `nextTick` 等換活動的 watcher 關掉舊明細，再開新的）。
- **訂單狀態快速篩選**：搜尋框下方的 `components/OrderStatusFilter.vue` 是一排狀態膠囊（全部 + 待對帳 + 各狀態，附筆數），筆數以「已套用關鍵字搜尋」後的訂單計算（`buildOrderStatusFilterOptions(orders, selected)`；目前選的狀態就算 0 筆也保留，方便取消）。篩選值是 `''`（全部）、狀態碼，或 `ORDER_RECONCILE_FILTER`（`'reconcile'`），列表用 `matchesOrderStatusFilter` 套用（`useOrders.filteredOrders`）。**「待對帳」**＝訂單狀態 2 且付款狀態 2（顧客已在顧客端回填匯款後五碼，`isPendingReconciliation`），有符合的訂單才出現、排在「全部」後面，顏色用「要我處理」那組；與後端 `GET /api/orders?orderStatus=2&paymentStatus=2` 同條件（STATUS_CODES.md「待對帳」），改一邊要一起改。訂單列表是整個活動一次載入後在前端篩，所以不帶後端的 `paymentStatus` 參數。顏色與 `OrderStatusChip` 共用 `styles/_order-status-tones.scss` 的 `order-status-tones($block)` mixin，改顏色只改那裡。
- **編輯 / 新增訂單表單**（`OrderFormDialog`、`utils/orderForm.js`）：「帳號後五碼」為**選填**（前後端都不擋，留空後端存 `null`）；商品備註 / 規格長度上限用 `orderForm.js` 匯出的 `ORDER_ITEM_INFO_MAX_LENGTH`（**80**）。三處（輸入框 `maxlength`、載入編輯表單 `createOrderItemFromDetail`、組 payload `buildBaseOrderPayload`）都走這個常數。
  - **80 是前後端多處各自寫死的同一個數字，調整時要一起改**，否則編輯存檔會把顧客備註截斷：後端 AdminAPI `Application/Orders/OrderItemRules.MaxInfoLength`、WebAPI `Application/Cart/Handlers/AddCartItemHandler.MaxNoteLength`（顧客加入購物車的備註上限）、WebClient 的 `cart/stores/cartStore.js`、`cart/utils/cartMapper.js` 與 `product/components/ProductAddDialog.vue`（`maxlength="80"`）。
- **預購已完成後不可再改商品**：編輯視窗開啟時，若訂單**已存的**狀態 ≥ 4（預購已完成、商品已入庫、已聯絡顧客出貨事項、訂單已完成、訂單已取消；純函式 `utils/orderStatuses.js` 的 `isOrderItemsLocked`，`useOrderForm` 的 `isItemsLocked`），商品下拉、商品備註、數量、「新增商品」與每列「刪除」全部停用並顯示說明；訂購人、Email、帳號後五碼、配送方式、訂單 / 付款狀態仍可改，補運費付款狀態在有補運費時仍可選（補運費金額欄本來就唯讀）。編輯視窗把訂單狀態從別的狀態切到「顧客已付款」（3）時，補運費「未付款」（1）會自動帶成「已付款」（2），管理員儲存前可以改回；只在切換的那一下帶，後端不強制（`utils/orderForm.js` 的 `applyOrderStatusSelection`）。視窗內改狀態下拉不會立刻解鎖：要改商品必須先把狀態調回「顧客已付款」（≤ 3）並儲存，再重新開啟。後端有同樣的檢查（`OrderItemRules.AreItemsLocked`，商品不同回 `409`），所以前端只是提示、不是唯一防線；**前後端閾值是兩份獨立實作，改後端閾值要同步改前端 `isOrderItemsLocked`**（見上方「狀態碼 / 開團」的鏡像清單）。
- **已取消是終點、只有已取消可以刪除**（鏡像後端 `OrderRepository.UpdateAsync` / `DeleteAsync`，見後端 `STATUS_CODES.md`「已取消 `8` 是終點」）：
  - 編輯視窗打開的是**已存狀態 `8`** 的訂單（`useOrderForm.editingOrder` → `OrderFormDialog` 的 `originalOrder` prop，`isOrderCanceled`）時，訂單狀態下拉停用並顯示「訂單已取消，狀態不能再改；其他欄位（如付款狀態改成「退款已完成」）仍可修改。」，商品鎖定的說明改由這句取代。
  - 「刪除」只對已取消的訂單出現：列的「⋯」選單（`getOrderRowMenuItems`，`canDeleteOrder`）與編輯視窗底部的刪除鈕都一樣；刪除確認視窗文字是「確定要刪除已取消的訂單 X？刪除後無法復原。」（取消當下保留量就已排除，刪除不動庫存與券）。
  - **取消時的退券提示**：在編輯視窗把有用券（`memberCouponId`）的訂單從別的狀態切到「訂單已取消」時，狀態下拉下方顯示 `getCancelCouponNotice` 的文字：原狀態 1–3 → 綠色「…取消後「券名」會自動退回給顧客（已過期的到期日改成取消日＋20 天）。」，付款狀態 3 再加「顧客已付款，請記得手動退款 {grandTotal}。」、付款狀態 2 加「顧客已回報匯款，核對入帳後請記得手動退款 …」；原狀態 4–7 → 「…取消後「券名」不會退回。」。判斷用的是**已存的**原狀態，與後端一致；門檻改了兩邊一起改。
- **編輯視窗的停用樣式**：補運費金額與補運費狀態、被鎖定的商品列（商品下拉 / 備註 / 數量 / 刪除）與「新增商品」統一成淡米色底、灰褐字、`cursor: not-allowed`（商品列只剩一筆時「刪除」的停用也是這個外觀）；底部「刪除 / 取消 / 儲存」處理中的停用樣式不在內。全域 `reset.scss` 的 `button:disabled` 是 `cursor: wait`（給「處理中」用），所以這個覆寫只做在 `OrderFormDialog.vue`（見該檔 style 區塊的註解），不要改全域。
- **競態**：`useOrders` 的活動 / 商品 / 訂單 / 明細載入、`newOrdersStore.refresh` 都用 request token（寫法同 `ReportsPage`），只採用最後一次發出的回應，舊回應晚到不會蓋掉新資料。儲存 / 刪除 / 批次 / 寄信 / 賣貨便連結的 in-flight 旗標（`isSavingOrder`、`isDeletingOrder`、`isBulkUpdatingStatus`、`useOrderBulkSelection` 的 `isBulkSubmitting`、`sendingConfirmationOrderId`、`isSavingStorePickupUrl`）在重整完成前都維持 true，防止重複送出。
- **訂單狀態顏色**：訂單列表的狀態欄、右側明細的「訂單狀態」、顧客詳情的近期訂單都用 `components/OrderStatusChip.vue`（文字 + 顏色）。顏色分組在 `utils/orderStatuses.js` 的 `getOrderStatusTone`，只影響顯示：`1` 顧客已下單＝紅（要處理）、`2` 已寄確認信＝橘（等顧客付款）、`3` 顧客已付款＝綠、`4–6`＝藍（商品流程中）、`7` 訂單已完成＝灰、`8` 訂單已取消＝灰加刪除線；不認得的狀態碼落到 `unknown`（灰）。**後端新增訂單狀態時要在這裡補分組**（`orderStatuses.test.js` 會檢查 `ORDER_STATUS_OPTIONS` 每個值都有分組）。

## 功能備註：首頁今日待辦

- 首頁就是「今日待辦」（`dashboard/pages/DashboardPage.vue`，標題旁顯示日期；登入者名稱在頁首，不放歡迎詞），只放要動手的事，不再放功能入口卡片：
  - **四張數字卡**（`DashboardTodoPanel.vue`，上緣用各自代表色）：未處理訂單 / 待確認付款 / 現貨缺貨 / 許願池待回覆，只有名稱和數字（不加說明文字），0 也顯示，點了到對應頁面。
  - **需要處理的活動**（左欄）：每列＝活動名稱＋說明（`describeActivityMeta`：預購 / 現貨 · 活動狀態或「已結束 MM/DD」· 截止時間）、待辦標籤（N 筆新訂單、N 筆待付款 → 訂單頁 `?activityId=`；N 項缺貨 → 庫存管理 `?activityId=`；未設定賣貨便連結 → 訂單頁 `?activityId=`）、右邊一個主要動作（`buildActivityPrimaryAction`，依急迫度只挑一個：寄確認信 → 設定連結 → 去進貨 → 看待付款；目前都是帶 `activityId` 前往該頁處理，首頁本身不直接改資料）。全部列出（不截斷），在卡片內捲動。
  - **即將到貨的訂單**（左欄，放在「需要處理的活動」下面；以活動為單位，不逐筆列訂單）：今天在官方出貨期間內、有有效訂單的活動。每列＝活動名稱＋說明（預購 / 現貨 · 出貨期間 MM/DD – MM/DD，`formatShippingPeriod`）、標籤（`buildArrivalActivityChips`：N 筆有效訂單；還有沒改成「商品已入庫」的才多一個 N 筆待入庫）、右邊「看訂單 →」到訂單頁 `?activityId=`。順序照後端（出貨期間結束日由近到遠），全部列出、在卡片內捲動。
  - **兩週內的訂單**（右欄，`DashboardRecentOrders.vue`，讀 `summary.recentOrders`）：下單日（台灣日期）在今天前後 7 天內的訂單，加上全部未處理（狀態 1）訂單（不論日期）。順序照後端：未處理在前，其餘依下單時間由新到舊。未處理的列有左側橘色條＋淡橘底與「未處理」標籤，其餘顯示 `OrderStatusChip`；標題旁顯示「N 筆未處理」。每列＝訂單編號（`formatOrderNumber`）、訂購人、金額（後端 `grandTotal`），第二行狀態、活動名稱與下單時間，點了到訂單頁 `?activityId=&orderId=`（`recentOrderRoute`）打開明細。
  - **版面**：寬螢幕（> 1100px）首頁剛好填滿視窗、整頁不捲動（`DashboardPage` 高度＝`100dvh` 扣頁首與 `.app-main` padding，下限 560px）；數字卡固定高，下方左欄兩張卡片各佔一半高度、右欄一張佔滿，清單（`.dash-card__scroll`）各自在卡片內捲動。寬度 ≤ 1100px 兩欄改上下排、回到整頁捲動，清單最高 480px；≤ 860px 數字卡改兩欄。
  - 下方三張卡片和數字卡一樣用代表色區分區塊（`dashboard/styles/dashboard-card.scss` 的 `dash-card--activity / --arrival / --orders`：上緣色條＋淡色標題列＋標題前色塊）：需要處理的活動＝活動紅 `#b84d55`、即將到貨的訂單＝庫存綠 `#277867`、兩週內的訂單＝訂單橘 `#c48445`。
  - 配色刻意偏淡：文字用深灰綠（`#33433c`）而非近黑，字重 500–700，不用 800 / 900。
- 資料：`dashboard/api/dashboardApi.getDashboardSummary` → `GET /api/dashboard/summary`（`silent`）。**數字規則都在後端 `DashboardRepository`**：新訂單＝狀態 1、待付款＝狀態 2（不分活動）；缺貨＝未刪除、非預購且狀態不是已結束的活動裡庫存 ≤ 0 的現貨商品；待處理許願＝未刪除、開團決定為「尚未回覆」（`Pending`）的許願；「未設定賣貨便連結」＝活動沒有 `storePickupUrl` 但有狀態 4–6、配送方式為 7-11 賣貨便的訂單；「即將到貨的訂單」（`arrivalActivities`）＝今天（台灣日期，起訖日當天都算）落在 `officialShippingStartTime`～`officialShippingEndTime` 內、有未取消訂單的未刪除活動，待入庫＝其中狀態 1–4 的訂單；「兩週內的訂單」（`recentOrders`）＝狀態 1，或下單日（台灣日期）在今天 ±7 天內的訂單，最多 500 筆。前端 `dashboard/utils/dashboardSummary.js` 只做整理（缺值 / 負數當 0、略過沒有 id 的活動 / 訂單、無效的結束時間 / 出貨期間 / 下單時間當 null、標出未處理 `isUnprocessed`）與組連結。
- 狀態：`dashboard/stores/dashboardSummaryStore`（Pinia，寫法同 `newOrdersStore`）：`DefaultLayout` 掛載時 `startPolling`（每 60 秒、分頁切回可見時、換頁時各更新一次）、卸載時 `stopPolling`（作廢途中的請求並清空）；request token 只採用最後一次回應。失敗時保留上次數字，首頁顯示「數字可能不是最新」；第一次就失敗才顯示錯誤。側欄的庫存 / 許願池徽章與首頁數字卡讀同一份 store。

## 功能備註：Ctrl K 全域搜尋

- 任何登入後的頁面按 **Ctrl K**（Mac 為 **⌘K**，輸入框裡也可以；再按一次關閉）或點頁首的「搜尋訂單、顧客」按鈕，開 `search/components/GlobalSearchDialog.vue`（由 `DefaultLayout` 開關，`isGlobalSearchShortcut` 判斷快捷鍵，加 Alt / Shift 的組合不攔）。
- 輸入後 250ms（`SEARCH_DEBOUNCE_MS`）同時查 `GET /api/orders?keyword=`（後端比對訂購人、訂單編號、LINE 名稱、Email；`#123` 或純數字也比對訂單 id）與 `GET /api/customers?keyword=`（顯示名稱、姓名、Email、電話），兩者都 `silent`、各取 6 筆（`SEARCH_RESULT_LIMIT`）。一邊失敗仍顯示另一邊，並提示；兩邊都失敗才顯示錯誤。request token 只採用最後一次搜尋。
- 結果分「訂單」「顧客」兩組（`buildSearchResultGroups`），↑ ↓ 在所有結果間移動（頭尾相接）、Enter 或點擊前往、Esc 關閉（捕獲階段處理並停止傳遞，不會連帶關掉底下的明細抽屜）。畫面上不放操作說明；還沒輸入時只剩輸入列，「每類只列前 6 筆」的提醒只在某一類剛好列滿時出現（`isResultLimited`）。訂單 → 訂單管理 `?activityId=&orderId=`（切到該活動並打開明細）；顧客 → 顧客管理 `?customerId=`（`CustomerListPage` 載入後打開該顧客詳情，已在顧客頁時網址變了也會處理）。關閉（沒前往結果）時焦點回到打開前的元素。
- 輸入框用 combobox / listbox / option 的 ARIA 寫法（`aria-activedescendant` 指向目前結果）。

## 靜態資源（assets / public）與 favicon

- `src/assets/logo/brand-logo.jpg`：品牌 logo（與 WebClient `src/assets/logo/brand-logo.jpg` 同一張）。`index.html` 以 `<link rel="icon" type="image/jpeg" href="/src/assets/logo/brand-logo.jpg" />` 當瀏覽器分頁圖示，Vite build 時會處理成帶 hash 的資源。
- `public/cc-admin-mark.svg`：頁首品牌標記與活動 / 顧客圖片的預設圖，以絕對路徑 `/cc-admin-mark.svg` 引用，與 favicon 無關。
- `assets/` 放隨程式碼打包的靜態檔；API 回傳的圖片 URL 與使用者上傳檔不放這裡。

## 功能備註：圖片上傳格式

- 所有圖片上傳（活動封面、作品、商品、商品批次匯入）只接受 **JPG、PNG、WebP、AVIF**，**不再接受 GIF**，與後端一致。格式清單、`<input accept>` 與錯誤訊息文字統一由 `src/shared/constants/imageTypes.js`（`ALLOWED_IMAGE_TYPES` / `ALLOWED_IMAGE_EXTENSIONS` / `ALLOWED_IMAGE_ACCEPT` / `ALLOWED_IMAGE_LABEL`）產生，各圖片選擇器與 `useImageUpload` / `useMultiImageUpload` 都引用它，不要在元件裡自己寫格式字串或只檢查 `image/*`。

## 功能備註：商品 / 庫存數值上限

- 商品的日幣成本、售價（≤ 10,000,000）、成本匯率（≤ 10）、現貨初始數量（≤ 100,000），以及庫存異動的單筆數量（≤ 100,000）、單位成本 / 售價（≤ 100,000,000）都有上限，常數集中在 `src/shared/constants/productLimits.js`，**必須與後端 `ccAnimateJapan.AdminAPI` 的 `Application/Common/ProductValueLimits.cs` 一致**（後端才是最後防線，超過會被擋）。
- 前端做兩件事：數字輸入欄加 `max`，以及送出前由純函式 `getProductLimitError`（`activityProduct/utils/productForm.js`）、`getStockLimitError`（`inventory/utils/stockTransactionRules.js`）檢查並顯示明確訊息。兩個表單都是 `novalidate`，所以光靠 `max` 屬性不會擋送出，驗證一定要走這些函式。
- 進貨有「30 秒內相同進貨視為重複送出」的後端防呆，回 `409`，訊息會直接顯示在庫存異動對話框（`err.message`）；不需要前端額外處理，但按鈕仍維持 `isSavingTransaction` 期間停用。

## 功能備註：現貨商品初始數量（新增 / 複製）

- 現貨活動**新增**商品時，「商品數量」為必填且必須是 ≥ 1 的整數（`createEmptyProductForm` 的 `amount` 預設為空白，`useProductForm` 的 `validateProductForm` 用 `getSpotAmountError` 檢查）；後端 `CreateProductHandler` 對 0 或未送回 `400`。
- 現貨活動**複製**商品時，`useProductForm.copyProduct` 不直接呼叫 API，而是開啟 `components/ProductCopyDialog.vue` 輸入副本的初始數量；確認後由 `confirmCopyProduct` 用 `getSpotCopyAmountError`（≥ 1 的整數且 ≤ `MAX_STOCK_QUANTITY`）檢查，再以 body `{ amount }` 呼叫 `.../products/{productId}/copy`，後端替副本寫一筆進貨。API 失敗的訊息顯示在視窗內、視窗保持開啟。
- 預購活動的新增與複製不需要數量（送 `amount: 0` / 不帶 body），複製仍是按下就直接複製。
- 複製整個活動不在此規則內：副本活動裡的現貨商品庫存仍為 0，要到庫存管理進貨。

## 功能備註：商品批次匯入（預購）

- **入口**：`activityProduct` 模組的商品頁（`ActivityProductsPage.vue`）工具列「批次匯入商品」按鈕，**只在預購活動顯示**；切換活動時會關閉視窗。按鈕開啟 `components/ProductImportDialog.vue`，狀態與流程集中在 `composables/useProductImport.js`，純函式（圖片清單整理、預覽結果 mapper、payload builder）在 `utils/productImport.js`，API 在 `api/activityProductApi.js`，樣式在 `styles/product-import-dialog.scss`。
- **三個步驟**（`IMPORT_STEPS`）：選擇檔案（下載範本、選 Excel、以選資料夾或拖曳加入圖片）→ 預覽與檢查 → 匯入結果。範本下載時帶入商品頁設定的成本匯率 / 售價匯率（`activityRateDefaults`）。
- **資料流**：預覽階段只送 Excel 與**圖片清單**（檔名 / 大小 / 類型，不送圖片本身）到 `.../products/import/preview`，後端回逐列驗證結果；有任何錯誤列時不能匯入（`canImport`）。正式匯入送預覽結果整理出的 `payload`（JSON）加上「Excel 有用到的圖片」到 `.../products/import`，**不會再送 Excel**。後端會重新驗證，前端驗證只是提早提示。
- **前端鏡像後端限制**（`utils/productImport.js`，改後端上限時要一起改）：Excel ≤5MB、圖片每張 ≤5MB、最多 500 張、總共 ≤200MB、檔名不分大小寫比對。
- **逾時與 loading**：圖片量大，正式匯入走 `silent: true`（不顯示全域 loading 遮罩，由視窗自己顯示上傳進度），逾時放寬到 15 分鐘。
- **失敗語意**：後端回應「整批成功或整批不寫入」，因此收到後端明確的失敗回覆時，畫面顯示後端訊息，並可「回到預覽」修正後重送。**但若是網路中斷或逾時（沒有收到後端回應），後端可能已經寫入**；後端沒有防重複機制，重送會建立重複商品。因此 `utils/productImport.js` 的 `describeImportFailure` 把「沒有後端 envelope 回覆」且狀態為 0（斷線）、408（前端逾時）、502 / 503 / 504（閘道逾時）的錯誤視為「結果不確定」：結果頁顯示「無法確認匯入結果」、**拿掉「回到預覽」**（`useProductImport` 的 `isOutcomeUnknown`；`backToPreview` 也會擋下），對話框 emit `outcome-unknown`，商品頁（`handleImportOutcomeUnknown`）重新載入列表並留下提醒，使用者要先確認列表，需要重送時關閉視窗重新開啟。
- **匯入中離開頁面**：對話框用 `shared/composables/useLeaveGuard`（純函式在 `shared/utils/leaveGuard.js`）在匯入進行中攔截關閉分頁 / 重新整理（`beforeunload`）與站內換頁（`onBeforeRouteLeave`、`onBeforeRouteUpdate`，會跳出確認）。使用者仍選擇離開時，請求不會被中止，但結果會遺失，回到商品列表重新載入即可看到實際結果。

## 功能備註：庫存顯示

- 庫存頁由 `inventory` 模組透過 `GET /api/product-stock-transactions/inventory-products` 一次取得包含 `activityId`、`activityName`、`isPreOrder`、`activityStatus`（所屬活動狀態，**只有這支庫存清單端點會帶**）、庫存與有效訂購數量的扁平商品清單；切換畫面分類不重複呼叫 API。
- 可見規則（`inventoryProductGroups.js` 的 `filterInventoryProductsByInventoryVisibility`）：庫存 `amount` 或訂購量 `orderedAmount` 不是 0 的商品一律顯示；**現貨商品庫存 0 也顯示**（活動未結束時），才能在這裡進貨——商品編輯的數量欄是唯讀的，庫存只能從庫存管理異動，所以複製活動產生或已賣完、庫存 0 的現貨商品不能被藏起來；預購商品庫存與訂購量皆為 0 時不顯示；已結束活動（`activityStatus = 2`，API 在庫存清單才帶這個欄位）的 0 / 0 商品也不顯示，避免清單雜亂。`activityStatus` 缺值（舊版後端）當作未結束。頁籤筆數、搜尋結果、活動分組與空狀態皆以過濾後的商品集合計算。API 列轉換在 `inventoryProductMapper.js`。
- 畫面先以「現貨／預購」頁籤區分 `isPreOrder`，再於頁籤內依活動分成可收合區塊。名稱、商品類型與庫存狀態篩選及欄位排序皆在前端套用。
- 庫存頁不使用商品層級分頁；資料切分與活動分組規則集中於 `modules/inventory/utils/inventoryProductGroups.js`，活動區塊 UI 位於 `modules/inventory/components/InventoryActivityGroup.vue`。
- **異動明細可刪紀錄**（`ProductStockTransactionHistoryDialog.vue` + `useStockTransactionHistory`）：每列右邊「刪除」→ 明細視窗上方出現確認列（不另開視窗），確定後呼叫 `POST /api/product-stock-transactions/{id}/delete`，成功就重新載入明細與商品清單（`onChanged: refreshProducts`）並在頁面上方顯示成功訊息；失敗訊息顯示在確認列。規則都在後端：進貨刪了會讓庫存變負數回 409（顯示後端訊息）；出貨只刪紀錄、訂單仍維持已出貨（確認列文字 `getStockTransactionDeleteNote` 照這個規則寫，後端改了要一起改）。
- **異動明細可行內編輯**（同上兩個檔案）：每列「編輯」→ 該列數字欄變輸入框，Enter / ✓ 儲存、Esc / ✕ 取消，提示與錯誤訊息顯示在表格上方。**進貨**可改數量與單位成本；**出貨**只能改單位售價（數量與訂單綁定，要更正請刪除後重新出貨）。呼叫 `POST /api/product-stock-transactions/{id}/update`，成功後與刪除一樣重新載入明細與商品清單。編輯與刪除互斥（同時只會有一列在編輯或等待刪除確認，儲存 / 刪除中其他按鈕停用）；沒改任何值直接結束編輯不打 API。前端驗證與 payload 在 `stockTransactionRules.js`（`getStockTransactionEditError`、`buildStockTransactionUpdatePayload`），鏡像後端 `UpdateProductStockTransactionHandler`；進貨數量改小會讓庫存變負數回 409（顯示後端訊息）。
- **庫存清單重整不跳回頂端**：`useInventoryProducts` 有兩種載入。`loadProducts` 只用在初次進頁，會把清單換成「正在載入商品...」；新增進出貨、明細修改或刪除之後改用 `refreshProducts`（背景重整），舊清單留在畫面上直接換資料、不卸載，所以捲動位置、活動展開狀態與目前的現貨 / 預購分頁都維持原樣，背景重整失敗也保留舊清單、只顯示錯誤。兩者共用 request token，只採用最後一次請求的回應。

## 功能備註：系統代碼管理（`systemCode` 模組）

- **頁面**：`/system-codes/:kind`（`kind` = `animate-types` 作品 / `activity-types` 活動種類 / `product-types` 商品種類 / `delivery-types` 出貨方式 / `status-codes` 狀態碼參考；沒給或不認得導回作品）。舊網址 `/animate-types` 轉到作品分頁。同一頁分頁切換，進頁時四種可編輯的代碼一起載入（分頁上的數字＝啟用中筆數；狀態碼參考是前端常數、不打 API，分頁上標「唯讀」）。種類設定（說明、使用數欄位、停用影響、改名提醒、`canCreate`、`keepOneEnabled`、`hasAddressKind`）集中在 `utils/systemCodeKinds.js`，`key` 必須與後端 `SystemCodeKinds` 白名單一致。
- **只做新增、改名、停用 / 重新啟用**：不排序、不實體刪除。列表每列：作品頭像、名稱、使用數（活動 / 商品 / 許願 / 訂單 / 會員地址，後端算）、**啟用開關**（`role="switch"`，共用 `shared/components/ToggleSwitch.vue`，優惠券的券種開關也用它）、**編輯圖示**；右上角只有 **＋ 圖示**按鈕新增（`canCreate=false` 的種類不顯示）。新增 / 編輯在右側面板（≤1080px 移到列表上方）。停用要先確認（`SystemCodeDisableDialog` 列出使用數與停用後影響），重新啟用直接做。已停用的列變淡、編輯鍵停用（後端也擋，要先重新啟用）。
- **出貨方式**（`delivery-types`）：**只能改名與停用 / 重新啟用，不開放新增**（後端 create 回 400）。每列名稱旁顯示地址類型（賣貨便 / 面交 / 宅配地址），編輯面板唯讀顯示、不能改。**至少要保留一個啟用中的**：最後一個啟用中的那列開關鎖住（`aria-disabled`，滑過提示原因，列上也寫「最後一個啟用中，不能停用」），判斷用 `systemCodeForm.isLastEnabledLocked`，要傳整份清單、不是篩選後的；後端停用時同一句 SQL 再檢查一次（回 409）。
- **訂單表單怎麼處理已停用的出貨方式**：`orderApi.listDeliveryTypes` 帶 `includeDisabled=true`；`useOrderForm` 的 `selectableDeliveryTypes` 用 `getSelectableCodes(deliveryTypes, 這張訂單原本的出貨方式)`，新增訂單只列啟用中的（預設第一個啟用中的），編輯舊訂單時原本已停用的那筆仍可保留（`OrderFormDialog` 以 `formatCodeOptionLabel` 加註「（已停用）」）。後端 update 也只放行「原本那筆」，換成別的只能選啟用中的。前台（WebAPI）結帳與會員地址簿本來就只列啟用中的，不需要改。
- **狀態碼參考**（`status-codes`，`components/StatusCodeReference.vue` + `utils/statusCodeReference.js`）：唯讀列出 STATUS_CODES.md 的 14 組（活動狀態、開團、運費模式、分攤規則、訂單、付款、訂單商品、補運費付款、地址類型、活動永久清理、許願池回覆、優惠方式、點數原因、發券 LINE 通知狀態），每組顯示 DB 欄位、值、顯示名稱、說明與「預設」標記（DB 沒有預設值的組不標）；上方搜尋可比對名稱、欄位、值（`filterStatusCodeGroups`，群組名稱或欄位相符時整組列出）。這些值本身是業務規則（例如訂單狀態 ≥ 4 鎖商品），所以不開放編輯。
- **名稱規則**（`utils/systemCodeForm.js`，鏡像後端 `SystemCodeRules`）：去空白後必填、≤100 字、同種類內不分大小寫不可重名（**含已停用**，因為商品匯入以名稱比對、作品圖片的 R2 key 以作品名命名）；只改大小寫不算重名。改名時面板顯示該種類的提醒（商品種類：舊匯入範本要重新下載）。
- **API**：活動種類、商品種類、出貨方式走 `api/system-codes/{kind}`（JSON；出貨方式只有改名）；作品因為有圖片，新增 / 編輯仍走 `api/activities/animate-types`（multipart），停用 / 啟用四種共用 `api/system-codes/{kind}/{id}/disable|enable`。
- **其他頁面怎麼處理已停用的代碼**：種類清單一律帶 `includeDisabled=true`（`activityApi.listActivityTypes`、`systemCodeApi.listAnimateTypes`、`activityProductApi.listProductTypes`），所以舊活動 / 商品用到已停用的種類時，表格與詳細資料仍顯示得出名稱。過濾規則集中在 `shared/utils/systemCodeOptions.js`：
  - **新增 / 編輯表單**（活動的活動類型與動漫、商品的商品類型）用 `getSelectableCodes(items, 目前值)`：只列啟用中的，外加「目前已選的那筆」（編輯舊資料時不會被清掉）；商品表單以「商品原本的類型」為準（`useProductForm` 的 `selectableProductTypes`），新增商品的預設類型是第一個啟用中的。
  - **篩選**（活動列表、活動商品、庫存）全部列出，已停用的加註「（已停用）」（`formatCodeOptionLabel`），方便找舊資料。

## 功能備註：優惠券（`coupon` 模組）

- **頁面**：`/coupons/:tab`（`tab` = `types` 券種 / `issued` 已發出的券 / `redemption` 點數兌換 / `invites` 邀請好友；沒給或不認得導回券種），側欄「行銷」群組的「優惠券與點數」，模組色莓紅（`#a8456f`，深色 `#8a3459`；`CustomSelect` 用 `tone="coupons"`）。所有規則權威在後端（AdminAPI `Application/Coupons/`、`Application/Points/`、`Application/Invites/`、`docs/API.md` 的 CouponTypesController / MemberCouponsController / PointRedemptionRulesController / InviteSettingsController / MemberInvitesController），前端只做同樣的檢查好提早提示。
- **券種**（`components/CouponTypeTable.vue`、`CouponTypeFormDialog.vue`）：右上 ＋ 新增；建立後**只能改名稱與啟用 / 停用**（優惠內容固定，要改請停用後新增）。開關（`ToggleSwitch`）切換後直接存，失敗時列表維持原值並顯示錯誤；停用的券種不能發券（票券圖示 disabled），已發出的券照常能用。新增表單的檢查與 payload 在 `utils/couponForm.js`（`validateCouponTypeForm` / `buildCouponTypePayload`，訊息與上限 `COUPON_LIMITS` 鏡像後端 `CouponRules`；`maxDiscount` 只有百分比券送），對話框下方即時預覽顧客看到的一句話（`couponDisplay.formatCouponSummary`）。
- **手動發券**（`components/IssueCouponDialog.vue` + `RecipientPicker.vue`）：同一個對話框給券種列（帶好券種）、「已發出的券」分頁右上（都不帶）與顧客詳情（帶好會員、挑會員區先收起，按「＋ 加其他會員」才展開）用。挑會員打 `GET /api/member-coupons/recipients`（關鍵字、加入日期、生日月份、下單數；超過上限時後端回 `tooMany`，畫面提示縮小條件），結果**不自動勾選**，用「全部勾選 / 全部取消」。一次最多 1,000 位；同一張券種、到期日、原因，後端一個交易全部發或全部不發。發完依 `buildIssueResultMessage` 顯示（有沒有勾 LINE、LINE 有沒有設定 `lineConfigured`）。
- **台灣日期**：到期日預設＝**台灣今天** + 券種有效天數（`getDefaultExpiryDate`），不能早於台灣今天（`isBeforeTaiwanToday`），日期輸入框的 `min` 也是台灣今天；一律用 `Intl.DateTimeFormat` 指定 `timeZone: 'Asia/Taipei'`（`couponDisplay.getTaiwanDateString`），**不看瀏覽器時區**。`expiresAt` 顯示成台灣日期（`formatTaiwanDate`）。後端 `CouponExpiry` 同規則。
- **LINE 通知**：對話框預設勾「發券後傳 LINE 通知」，附「給顧客的一句話」（選填，60 字，`countCharacters` 以字元計）與「最多傳送 N 則」額度提示。券先發、通知由後端背景服務慢慢送；「已發出的券」的 LINE 通知欄顯示 `lineNotifyStatus`（鏡像 `shared/constants/couponTypes.js` 的 `COUPON_NOTIFICATION_STATUS`），失敗 / 不發送的原因放滑過提示與小字。系統自動發的券這欄是空的。
- **已發出的券**（`components/MemberCouponTable.vue`）：`GET /api/member-coupons` 分頁（每頁 30），可依狀態（可使用 / 已使用 / 已過期，後端依現在時間算）、券種（含已停用）、會員編號篩選；第一次切到這個分頁才載入，發券或改名後重抓。載入用 request token。
- **顧客詳情**（`customer/components/CustomerDetailDialog.vue`）：統計格多「可用優惠券」（`usableCouponCount`）；最下面「優惠券」段列出 `coupons`（後端最多 50 張，可使用的排前面），右上票券圖示發券（已停用的顧客不能發）。發完回到詳情，重抓詳情並在最上面顯示結果。聯絡資料多「生日」與「修改」：顧客在前台只能填一次，填錯由後台改（`POST /api/customers/{id}/birthday`，可清空；`customer/utils/customerBirthday.js` 鏡像後端檢查：不能是未來的台灣日期、不早於 1900-01-01），錯誤顯示在欄位旁。
- **點數（1B）**：規則權威在後端（AdminAPI `Application/Points/`、`docs/API.md` 的 PointsController、`docs/ARCHITECTURE.md`「點數」）。一個活動一位會員最多 1 點，餘額＝流水加總。
  - **活動發點**（`activity/components/ActivityPointsSection.vue`，放在活動詳細資料抽屜 `ActivityDetailDrawer` 的備註下面）：打開抽屜就背景（`silent`）取 `GET /api/activities/{id}/points/preview`，四格數字「符合資格 / 已發過 / 本次可發 / 還沒到預購已完成」（`activity/utils/activityPoints.js`）。這個活動還有訂單在狀態 1–3、或沒人可發時按鈕停用並寫原因；按「發放本活動點數」先重抓預覽再開確認視窗（Teleport 到 body、z-index 40，Esc 只關確認視窗、不關抽屜），確認後 `POST …/points/issue`，不論成敗都重抓預覽。會員有兩張以上訂單也只給 1 點、已發過的略過，都在確認視窗寫清楚。
  - **顧客詳情**（`CustomerDetailDialog`）：統計格多「點數」；優惠券段下面多「點數紀錄」（`GET /api/customers/{id}/points`，與詳情同時取，最近 30 筆，`useCustomers.loadPointState`；載入失敗只影響這一段）。每列顯示 `+1` / `−5` / `0`、原因（活動發放 / 收回 / 手動調整 / 兌換）與細節（`customer/utils/customerPoints.js` 的 `getPointLedgerDetail`；收回時點數已用掉記 `0`，寫「點數已用掉，沒有扣回」）。
  - **手動調整**（`customer/components/PointAdjustDialog.vue`）：點數紀錄右上的集點卡圖示開啟（點數沒載入時停用；已停用的顧客也能調）。加點 / 扣點、1–99 點、原因必填 200 字，即時顯示「調整後」；扣超過餘額時直接顯示「點數不足，最多可扣 N 點」並停用確認（訊息與上限鏡像後端 `PointRules`）。成功後關視窗、顧客詳情上方顯示結果並只重抓點數（`refreshCustomerPoints`）。
  - **取消 / 退款收回**由後端在儲存訂單時自動做，前端不另外提示；訂單明細的「點數」列會反映結果（見「功能備註：訂單管理頁」的訂單明細內容）。
- **點數兌換規則（1C）**（`/coupons/redemption`，`components/RedemptionRuleTable.vue`、`RedemptionRuleFormDialog.vue`、`utils/redemptionRuleForm.js`）：規則權威在後端（AdminAPI `Application/Points/PointRules.cs`、`docs/API.md` 的 PointRedemptionRulesController）。
  - **列表**：需要點數 / 換成券種 / 券的內容（直接帶券種的）/ 已兌換 / 上架開關；後端排序（上架中且券種啟用的在前、再依點數）。第一次切到這個分頁才載入，載入用 request token。開關切換後打 `activate` / `deactivate`，成功或失敗都重抓（排序依上架狀態；被擋時顯示後端訊息）。券種停用時後端會把它的規則一起下架，開關 `locked` 並寫「券種已停用，不能上架」；券種重新啟用後規則**不會**自動上架。在「券種」分頁停用或改名券種後，規則已載入就重抓。
  - **新增**（右上 ＋，沒有啟用中的券種時停用）：只有「需要點數（1–999）」「換成券種（只列啟用中的，打開時順便重抓券種）」與「直接上架 / 先不上架」；下面顯示券的內容、有效期限與顧客在集點卡看到的一句話（`formatRedemptionPreview`）。選到的券種已有上架規則時用頁面已載入的列表先提示（`findActiveRuleForCouponType` / `getActiveRuleWarning`，選「先不上架」仍可建立）；後端部分唯一索引是最後一道，撞到回 409，訊息顯示在對話框並重抓列表。建立後點數與券種都不能改，要改請下架後新增。檢查訊息與順序（先點數、再券種）鏡像後端 `PointRules.ValidateRedemptionRule`。
- **邀請好友（1D）**（`/coupons/invites`，`components/InviteSettingsPanel.vue`、`MemberInviteTable.vue`、`utils/inviteSettings.js`、`styles/invite-settings.scss`）：規則權威在後端（AdminAPI `Application/Invites/InviteRules.cs`、`docs/API.md` 的 InviteSettingsController / MemberInvitesController）。分頁內容整個放在 `InviteSettingsPanel`（`v-if` 掛載，每次切進來重抓設定與紀錄），訊息用 `status` / `error` / `clear-messages` 事件交給頁面的 `MessageBlock`；存檔被擋時發 `refresh-coupon-types` 讓頁面重抓券種。
  - **設定**（`GET /api/invite-settings`、`POST /api/invite-settings/update`，只有一組；沒有資料列時後端回關閉）：「開啟 / 關閉」＋「邀請人拿到」「被邀請人拿到」兩個 `CustomSelect`（只列啟用中的券種；目前選著的券種已停用時也列出並標「（已停用）」，`buildInviteCouponTypeOptions`）。表單有改才能按「儲存設定」，旁邊有「還原」與「最後儲存：日期 管理員」。前端檢查 `validateInviteSettingsForm` 鏡像後端訊息與順序：開啟時先邀請人、再被邀請人必填，再看券種存在且啟用中；關閉時不檢查（可以留著停用中或空的券種）。開著但有券種被停用（`isEffective=false`）時顯示琥珀色提示（`getInviteInactiveWarning`）：前台不會出現邀請碼欄位、也不會發券。
  - **邀請紀錄**（`GET /api/member-invites`，每頁 30，新的在前）：時間 / 邀請人 / 被邀請人 / 被邀請人的券 / 邀請人的券（券名、狀態、台灣到期日；狀態後端算）。關鍵字比對邀請人（姓名、LINE 名稱、email、電話、lineUserId，上限 100 字）；網址 `?inviter=會員id` 只看那位邀請人（`parseInviterFilter` 只接受正整數），工具列顯示可清除的篩選膠囊，清除＝`router.replace` 拿掉 query。載入用 request token，頁數超過總頁數時退回最後一頁。
  - **顧客詳情**（`CustomerDetailDialog` 最下面「邀請好友」段，`customer/utils/customerInvite.js`）：邀請碼（分大小寫，等寬字；`null`＝顧客還沒打開過前台邀請好友頁）、邀請人（姓名 #id．填碼日期）、邀請到的朋友 N 位；有邀請到人時「查看」發 `view-invites(memberId)`，`CustomerListPage` 關掉詳情並導到 `/coupons/invites?inviter=id`。