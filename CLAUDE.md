# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> 本文件以繁體中文為主，協助 Claude Code 及新加入的開發者快速上手。

## 專案概述

ccAnimateJapan 的**後台管理介面**，技術棧 **Vue 3（Composition API）+ Vite + Pinia + axios**，採功能模組（feature-module）架構。功能：活動 / 商品、系統代碼管理（作品 animateType、活動種類、商品種類：新增 / 改名 / 停用；出貨方式：改名 / 停用；狀態碼參考：唯讀）、庫存異動、不分活動的訂單管理、顧客管理、優惠券（券種、手動發券與 LINE 通知、已發出的券、點數兌換規則、邀請好友設定與紀錄）、報表分析（apexcharts）、開團 / 運費模式設定。資料來自後端 `ccAnimateJapan.AdminAPI`，登入採 JWT bearer。

**`ARCHITECTURE.md` 是本專案前端架構最完整、最權威的說明**（資料夾責任、模組邊界、資料流、命名、新功能放哪、狀態碼鏡像）。**做任何結構性調整前請先閱讀它。** 本文件只補「光看檔案結構不容易看出」的重點。

## 工作流程規範（重要）

- **每次修改完成後都要做 code review**（由 Claude 進行，可用 `/code-review`），再進入下一個變更。
- **工具分工**：規劃＝Claude（分析需求、設計策略、拆步驟）；實作＝Codex；code review＝Claude。
- **不要自動 commit**：調整完成後僅將變更留在工作目錄（unstaged），不要 `git add` / `commit` / `push`，由使用者最後檢查後自行提交。

## 文件同步規則（改功能就改文件）

新增或修改功能時，**必須同步更新相關文件**，並與程式碼一起 commit（不要事後補）：架構 / 模組邊界 → [`ARCHITECTURE.md`](ARCHITECTURE.md)；狀態值 → 同步各鏡像檔並確認與後端 [`STATUS_CODES.md`](../ccAnimateJapan.AdminAPI/docs/STATUS_CODES.md) 一致；開團 / 運費行為 → 後端 [`GROUP_BUY.md`](../ccAnimateJapan.AdminAPI/docs/GROUP_BUY.md)。

## 常用指令

```bash
npm run dev        # Vite dev server（http://127.0.0.1:5173，對應 AdminAPI CORS）
npm run build      # 建置到 dist/（也是主要驗證方式）
npm run preview    # 預覽 build 產物

# 測試（Node 內建 node:test，*.test.js colocate；loader 讓 @/ alias 可解析）
node --import ./tools/test-alias.register.mjs --test
```

目前**沒有 lint 指令**；改完以 `npm run build` 驗證。

## 重要慣例

- **路徑別名**：`@` → `src`。
- **模組結構**：功能放 `src/modules/{feature}/`（`pages/ components/ composables/ utils/ api/ styles/ routes.js`，依需要）。`src/shared/` 放跨模組共用平台程式，**不可 import `src/modules/`**；模組之間原則上不互相 import，少數**領域相依**允許（如 `inventory` 用 `activityProduct` 的 api / utils、`order` 與 `report` 用 `activity` 的 mapper）——實際清單見 `ARCHITECTURE.md`「跨模組相依」。
- **路由**：route name 集中在 `src/shared/constants/routes.js` 的 `ROUTE_NAMES`，各模組 `routes.js` 只引用；頁面 lazy load。新增流程：補 `ROUTE_NAMES` → 模組 `routes.js` → `router/index.js` spread 進來。
- **API 寫法**：一律走 `src/shared/api/httpClient.js`（唯一 axios 實例）。攔截器**自動帶 `Authorization: Bearer`**、處理 401、解開 envelope `{status,data,message}`（`unwrapApiResponse`，成功判斷 `Number(status)<400`）。**api 檔不要自己帶 auth header**；endpoint 字串只出現在 api 檔。二進位下載走 `apiBlob`。
- **登入狀態**：JWT 存 localStorage。判斷是否登入用 `authSession.isAdminAuthenticated()`（含 `exp` 檢查，過期即清除 token）；`getAdminToken()` 只回傳原始 token、不檢查過期。重新開啟頁面由 router 守衛處理，頁面常開、分頁切回由 `DefaultLayout` 的 `useSessionExpiryWatcher` 處理，401 走 `httpClient.handleUnauthorized`（皆會同步 `authStore`）。細節見 `ARCHITECTURE.md`「功能備註：登入過期」。
- **訂單管理頁**（細節都在 `ARCHITECTURE.md`「功能備註：訂單管理頁」）：
  - **重整**：任何會改變訂單狀態 / 所屬分頁的動作（編輯儲存、批次改狀態、刪除、寄確認信），完成後都要走頁面的 `refreshOrderPage`（活動列表 + 訂單 + 明細 + 未處理數；商品清單只在打開編輯視窗時才取），不要只呼叫 `loadOrders`；載入函式用 request token 防止舊回應蓋掉新資料。
  - **備註與帳號後五碼**：商品備註長度上限用 `ORDER_ITEM_INFO_MAX_LENGTH`（80，前後端多處各自寫死，須一致）；「帳號後五碼」為選填，列表預設顯示這一欄。
  - **待對帳篩選**：狀態膠囊的「待對帳」＝訂單狀態 2 且付款狀態 2（`isPendingReconciliation`，後端 `?orderStatus=2&paymentStatus=2` 同條件），篩選值 `'reconcile'`。
  - **訂單編號顯示**：列表第一欄、明細標題、刪除確認視窗走 `formatOrderNumber`（有 `orderNo` 用它，否則 `#id`）；確認信成功訊息、顧客詳情、庫存進貨目前仍顯示內部 id，原因見 `ARCHITECTURE.md`。
  - **商品鎖定**：訂單狀態 ≥ 4（預購已完成）之後商品唯讀（`isOrderItemsLocked`，後端 `OrderItemRules.AreItemsLocked` 同規則，閾值要一起改）。
  - **已取消是終點**：已存狀態 8 的訂單狀態下拉鎖住；「刪除」只對已取消的訂單出現（`canDeleteOrder`）。把有用券的訂單改成取消時顯示退券提示（`getCancelCouponNotice`：原狀態 1–3 會退券、4–7 不退），是後端 `OrderRepository.UpdateAsync` 規則的鏡像，後端改了要一起改。
  - **勾選批次**（`utils/orderSelection.js`）：改狀態只允許 3～7、最多 200 筆、跳過已取消；確認信只寄狀態 1、2；LINE 通知只發狀態 1、2、6 且已綁定 LINE（列表 `hasLineAccount`）的訂單，明細面板在其他狀態不顯示 LINE 按鈕，卡片依狀態（6 到貨卡片、1/2 訂單確認卡片）。這些都是後端規則（`OrderService.BulkUpdateOrderStatusAsync`、`MarkConfirmationEmailSentAsync`、`OrderLineNotificationRules`）的鏡像，後端改了要一起改。
- **下拉選單**統一用 `CustomSelect`，依模組套紅 / 橘 / 綠 / 黃 / 莓紅（優惠券 `coupons`）tone。
- **顯示值由後端算**：如訂單金額一律顯示後端的 `grandTotal`（＝商品小計 `total` − 優惠券折抵 `discountAmount` + 補運費 `shippingFee`），前端不自行加總；報表營收也是後端算好的「商品小計 − 優惠券折抵」；庫存只顯示 API 的 `amount` / `isOutStock`。
- **樣式**：頁面 scss 以 `<style scoped lang="scss" src="../styles/xxx.scss">` 外掛（保持 scoped、SFC 變薄）；色彩 / 間距用 `src/styles/variables.scss` 的 token。
- **測試 colocate**：`*.test.js` 放來源檔旁；優先測 mapper / filters / 欄位定義 / payload builder / 狀態表 / 聚合邏輯 / shared utils。

## 狀態碼 / 開團

活動 / 訂單的狀態碼**權威在後端**，前端是鏡像；改任何狀態值務必同步後端與本 repo。鏡像檔清單與說明見 `ARCHITECTURE.md` 的「狀態碼 / 開團」段；權威登記表與運作見後端：

- 狀態登記表：[`../ccAnimateJapan.AdminAPI/docs/STATUS_CODES.md`](../ccAnimateJapan.AdminAPI/docs/STATUS_CODES.md)
- 開團 / 運費 / 補運費：[`../ccAnimateJapan.AdminAPI/docs/GROUP_BUY.md`](../ccAnimateJapan.AdminAPI/docs/GROUP_BUY.md)
