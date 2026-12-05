# UniEscrow Adversarial Multi-Case Flow & `break-ui` Audit Report

- **Auditor:** `flow-tester`
- **Audit Scope:** Mandatory 14-Case Functional/Adversarial Matrix + `audit-context-building` Call-Chain Invariant Analysis + `break-ui` Worst-Case Surface Stress Audit
- **Regression Suite:** `tests/e2e/multi-case-audit.test.ts`
- **Isolated Execution Command (Zero lock on live `uniescrow.db`):**
  ```powershell
  Set-Location "C:\Users\vule1\.gemini\antigravity\scratch\uniescrow"; $env:DATABASE_URL="file:./test-audit.db"; npx prisma db push --skip-generate; npx vitest run tests/e2e/multi-case-audit.test.ts
  ```
- **Test Run Summary:** **14 / 29 passing** (**15 failing tests** intentionally asserting expected post-fix behavior to expose confirmed backend/API bugs; `npx tsc --noEmit` **0 errors**).

---

## 1. Mandatory 14-Case Audit Matrix Overview

| Case | Flow / Surface Audited | Verdict | Passing Baseline | Bugs Exposed |
| :--- | :--- | :--- | :--- | :--- |
| **1** | Alias / `#` Prefix Formatting Consistency (`K-1024`, `M-018`, `#M-001`) | **BUGS FOUND** | Standard `K-xxxx`/`M-xxx` clean | `LOW-01`, `MED-01` |
| **2** | Demo Switcher, Role Portal Guards & `Navbar` Wallet Sync | **BUGS FOUND** | Seeded switch + `/api/auth/me` sync | `CRIT-01`, `HIGH-01`, `HIGH-02`, `MED-02` |
| **3** | Client Partial Underpayment (`300k`/`800k`) -> 2nd Webhook & Wallet Completion | **BUGS FOUND** | Clean 2-step webhook & wallet merge | `CRIT-02`, `HIGH-03`, `MED-03` |
| **4** | Order Budget Boost Invariant (`boostOrderBudget`) | **PASS (minor `NaN` edge)** | Proportional bond + state guards | Covered in `HIGH-08` |
| **5** | Admin Reject Funded Order & Client Cancel Open Order (100% Refund) | **PASS (draft lock edge)** | Atomic 100% unlock + state guards | Linked to `CRIT-03` |
| **6** | Pending KYC Mentor (`#M-099`) Gate -> Admin Approval -> Novice `20%` Claim | **UI BUG FOUND** | Backend gate + `20%` / `50k` floor pass | `MED-04` (`/admin` tier select) |
| **7** | Admin In-House Self-Fulfillment (`claimOrderInHouseByAdmin`) Double-Blind | **BUGS FOUND** | Single-admin `0đ` bond + `100%` rev pass | `HIGH-04`, `HIGH-05`, `LOW-02` |
| **8** | Ghosting / Overdue Bond Slash + Order Rescue Re-open (`refundClientOrder: false`) | **BUGS FOUND** | 50/50 bond split math passes | `HIGH-06`, `MED-05` |
| **9** | Deliverable Watermark Gate -> Revision -> Re-delivery v2 -> Accept -> Review | **BUGS FOUND** | 403 gate, metadata strip, v2, review pass | `HIGH-07`, `LOW-03` |
| **10** | Dispute Lifecycle (Refund Client / Pay Mentor / Partial Split VND Conservation) | **BUGS FOUND** | Standard 3 outcomes conserve 100% VNĐ | `CRIT-04`, `MED-06` |
| **11** | Withdrawal Request Double-Spend Guard & Admin Withdrawal Queue | **BUGS FOUND** | Atomic `createWithdrawalRequest` passes | `HIGH-09`, `HIGH-10` |
| **12** | Unmatched Bank Webhook Manual Matching (`/api/admin/payments/match`) | **BUGS FOUND** | Exact & overpaid match pass | `CRIT-03`, `HIGH-11` |
| **13** | 4-Layer Chat DLP + 3-Strike Mute + XSS / Boundary Inputs | **BUGS FOUND** | Chat VN digits, QR PNG, 3-strike, XSS pass | `HIGH-08`, `HIGH-12`, `MED-07` |
| **14** | `break-ui` Worst-Case UI Surface Audit (7 Components, `375px`, Empty States) | **BUGS FOUND** | Filename 80-char clamp & zero-XSS pass | `UI-01` .. `UI-14` (Section 4) |

---

## 2. Confirmed Backend & Full-Stack Bugs by Severity

### `CRITICAL` Severity

#### `CRIT-01` — Unauthenticated Arbitrary Account Takeover via `/api/auth/demo-switch`
- **Owner:** `architect` (`src/lib/auth.ts:296-310`) & `portal-app` (`src/app/api/auth/demo-switch/route.ts:5-19`)
- **Unenforced Assumption:** `switchDemoPersonaByEmail(email)` assumes callers only pass seeded `@uniescrow.local` demo personas (`nothing found` enforcing domain allowlist or `NODE_ENV` check).
- **Impact:** Any anonymous caller can `POST /api/auth/demo-switch` with `{"email": "real.user@university.edu.vn"}` (or any real Admin/Mentor/Client email) and receive a valid signed `uniescrow_session` cookie with zero password verification.
- **Reproduction:** Fails in `Case 2 > blocks passwordless /api/auth/demo-switch takeover of non-demo user accounts` (`200 OK` returned instead of `403`).
- **Proposed Fix:**
  - In `src/lib/auth.ts:296` (`architect`) and/or `src/app/api/auth/demo-switch/route.ts:8` (`portal-app`), restrict `switchDemoPersonaByEmail` strictly to emails ending in `@uniescrow.local` (or an explicit allowlist of seeded demo emails) and reject all others with `new AuthError("Chỉ cho phép chuyển đổi nhanh các tài khoản dùng thử (@uniescrow.local).", 403)` (and disable when `process.env.DISABLE_DEMO_SWITCH === "true"`).

#### `CRIT-02` — `GET /api/orders/[orderCode]` & `OrderPayClient` Report Full `800k` Shortfall Instead of `500k` After `300k` Partial Deposit (VietQR Overcharges Client)
- **Owner:** `portal-app` (`src/app/api/orders/[orderCode]/route.ts:47-50`, `src/app/(client)/client/orders/[orderCode]/pay/page.tsx:54`, `src/components/portal/OrderPayClient.tsx:48-51`)
- **Root Cause:** When a Client underpays `300.000đ` on an `800.000đ` order via webhook, `webhook-processor.ts:563-571` holds the `300.000đ` in `Wallet.availableBalance` (`order.escrowLockedAmount` stays `0`) and updates `PaymentIntent` (`status = "PARTIAL"`, `receivedAmount = 300_000`). However:
  1. `src/app/api/orders/[orderCode]/route.ts:47-50` computes `remainingShortfall = Math.max(0, workspaceOrder.orderAmount - workspaceOrder.escrowLockedAmount)` (`800_000 - 0 = 800_000`), completely ignoring `intent.receivedAmount` (`300_000`) and `user.availableBalance`!
  2. `src/components/portal/OrderPayClient.tsx:48-51` & `pay/page.tsx:54` do the exact same subtraction (`orderAmount - escrowLockedAmount`), overwriting `VietQrBox`'s transfer amount to **`800.000đ` instead of `500.000đ`**. A Client scanning the QR to pay the second installment transfers `800.000đ` (`1.100.000đ` total — `300.000đ` overcharged!).
- **Reproduction:** Fails in `Case 3 > returns accurate 500k remainingShortfall in GET /api/orders/[orderCode] after 300k partial deposit` (`received: 800000`, `expected: 500000`).
- **Proposed Fix (`portal-app`):**
  - Compute `const orderUnfunded = Math.max(0, orderAmount - escrowLockedAmount);` and when `order.status === "DRAFT_UNPAID"`, compute `remainingShortfall = Math.max(0, orderUnfunded - Math.min(user.availableBalance, receivedAmount))` (or `Math.max(0, expectedAmount - receivedAmount)` capped by `Math.max(0, orderUnfunded - user.availableBalance)` when wallet still holds the partial deposit) in `src/app/api/orders/[orderCode]/route.ts:47-50`, `pay/page.tsx:34-56`, and `OrderPayClient.tsx:48-58` (preferring `data.paymentIntent?.remainingShortfall` in `OrderPayClient`). Also sync `simAmount` when `remainingShortfall` decreases.

#### `CRIT-03` — Manual Matching of Underpaid `UNMATCHED` Webhook (`/api/admin/payments/match`) Prematurely Locks Partial Escrow, Leaves `PaymentIntent` Desynced, Breaks Follow-up Webhooks, and Traps Client Funds
- **Owner:** `portal-app` (`src/app/api/admin/payments/match/route.ts:60-119`) & `architect` (`src/modules/orders/order.service.ts:447-477`)
- **Root Cause:** Following the call chain across `match/route.ts` -> `webhook-processor.ts` -> `cancelOpenOrderByClient`:
  1. When Admin manually matches a `300k` `UNMATCHED` transaction onto an `800k` `DRAFT_UNPAID` order, `match/route.ts:62-80` locks `300k` directly into `lockedClientEscrow` (`order.escrowLockedAmount = 300_000n`) while leaving `order.status = "DRAFT_UNPAID"`, leaving `PaymentIntent` untouched at `receivedAmount = 0n, status = "PENDING"`, and hardcoding `PaymentTransaction.matchStatus = "MATCHED"` (`line 116`).
  2. When the Client subsequently transfers the remaining `500k` with the correct `UEORD...` memo, `webhook-processor.ts:391-394` computes `remainingExpected = intent.expectedAmount (800k) - intent.receivedAmount (0) = 800k`, sees `500k < 800k`, and marks it **`UNDERPAID` instead of locking escrow and funding the order** — even though `300k` is already locked + `500k` is in wallet = `800k`!
  3. Worse still, if the Client tries to cancel that `DRAFT_UNPAID` order, `cancelOpenOrderByClient` (`src/modules/orders/order.service.ts:447-477`) only handles `DRAFT_UNPAID` when `escrowLockedAmount === 0n` and only transitions `["FUNDED_PENDING_APPROVAL", "PUBLISHED_OPEN"]` — throwing `409 Conflict` and **permanently trapping the Client's `300k` in `lockedClientEscrow`**!
- **Reproduction:** Fails in `Case 12 > handles underpaid manual match consistently with PARTIAL PaymentIntent and rejects matching onto SETTLED orders` (`expected 'MATCHED', received 'UNDERPAID'`).
- **Proposed Fix:**
  - `portal-app` (`src/app/api/admin/payments/match/route.ts`): First validate `order.status === "DRAFT_UNPAID"` (return HTTP `409` if already funded/settled/cancelled), claim the transaction atomically via `tx.paymentTransaction.updateMany({ where: { id: body.transactionId, matchStatus: "UNMATCHED" }, ... })`, and mirror `webhook-processor.ts`: if `wallet.availableBalance` (after `depositToWalletFromWebhook`) `< shortfall`, keep funds in `availableBalance` (do NOT lock partial escrow), update the order's `FUND_ORDER` `PaymentIntent` (`receivedAmount: { increment: paymentTx.amount }, status: "PARTIAL"`), and set `matchStatus: "UNDERPAID"`; if `>= shortfall`, lock exact `shortfall`, mark order `FUNDED_PENDING_APPROVAL`, mark `PaymentIntent` `COMPLETED`, and set `matchStatus: excess > 0n ? "OVERPAID" : "MATCHED"`.
  - `architect` (`src/modules/orders/order.service.ts:447-470`): Include `"DRAFT_UNPAID"` in `cancelOpenOrderByClient` even when `escrowLockedAmount > 0n` so any partial lock is refunded 100%, and mark pending/partial `PaymentIntent` rows `EXPIRED`.

#### `CRIT-04` — Dispute `SPLIT` Resolution with `100%` Client Refund (`clientRefundAmount === orderAmount`) Permanently Freezes Mentor's Security Bond
- **Owner:** `architect` (`src/modules/orders/order.service.ts:1281-1290`)
- **Root Cause:** In `resolveDisputeByAdmin` (`resolution === "SPLIT"`), when `clientRefundAmount === orderAmount`, `remainderForMentorSide` is `0n`. Lines `1285-1290` skip `settleCompletedOrder` and execute `tx.order.update({ data: { status: "CANCELLED_REFUNDED" } })` **without unlocking `mentorWallet.lockedMentorBond` and without setting `order.mentorBondLocked = false`**. Mentor's entire bond (`e.g. 120.000đ–345.000đ`) remains permanently stranded in `lockedMentorBond` on a terminal order!
- **Reproduction:** Fails in `Case 10 > releases Mentor lockedMentorBond when SPLIT dispute refunds 100% (clientRefundAmount === orderAmount)` (`lockedMentorBond: 120000`, `expected: 0`).
- **Proposed Fix (`architect`):**
  - In `src/modules/orders/order.service.ts:1285-1290`, when `remainderForMentorSide === 0n`: if `params.slashBond` is true, call `slashMentorBond` (with `refundClientOrder: false` since client escrow was just refunded on line 1271); otherwise unlock `order.mentorBondAmount` from `mentorWallet.lockedMentorBond` back to `mentorWallet.availableBalance` with a `RELEASE_MENTOR_BOND` `LedgerEntry` and update `order` with `{ status: "CANCELLED_REFUNDED", mentorBondLocked: false }`.

---

### `HIGH` Severity

#### `HIGH-01` — `Navbar` Demo Switcher Ignores `persona.redirectTo`, Dumping Users onto Access-Denied / Wrong-Role Screens
- **Owner:** `forum-ui` (`src/components/forum/Navbar.tsx:40-73, 115-141`)
- **Root Cause:** `DEMO_PERSONAS` defines `redirectTo` (`"/client"`, `"/mentor"`, `"/admin"`), but `handleDemoSwitch` never reads `persona.redirectTo` — it only calls `router.refresh()` on the current URL:
  - Switching from `Admin #M-001` on `/admin` to `#K-1024` or `#M-018` traps the user on `/admin`'s red `"Truy cập bị từ chối — Chỉ dành cho Ban Quản Trị (ADMIN)"` screen (`admin/page.tsx` returns `null`, layout renders error box with no link to `/client` or `/mentor`).
  - Switching on `/client` -> `#M-018`, `/mentor` -> `#K-1024`, or `/workspace/[code]` -> `#M-099` dumps the user onto red access-denied screens.
  - Switching on `/client` or `/mentor` -> `Admin #M-001` leaves Admin on an empty Client/Mentor portal (`0` orders) instead of `/admin` because `ADMIN` passes `allowed` in `(client)/layout.tsx:20` and `(mentor)/layout.tsx:20`.
- **Proposed Fix (`forum-ui`):**
  - In `Navbar.tsx:133-135`: if the user is currently on a role-restricted route (`/admin`, `/client`, `/mentor`, `/workspace`), navigate via `router.push(persona.redirectTo); router.refresh();` (or always `router.push(persona.redirectTo)` when switching personas, and `router.push("/")` in `handleLogout` when standing on protected routes).

#### `HIGH-02` — `Navbar` Wallet Balance Stays Stale Across `<Link>` Route Transitions & Workspace/Webhook Polling
- **Owner:** `forum-ui` (`src/components/forum/Navbar.tsx:82-113`) & `portal-app` (`src/components/portal/WorkspaceClient.tsx:84-106`, `src/components/portal/OrderPayClient.tsx:40-73`)
- **Root Cause:**
  1. All 5 layouts pass `user` / `initialUser` (`SessionUser | null`), so `resolvedInitial` in `Navbar.tsx:82` is **never `undefined`**. Consequently, `Navbar.tsx:99` (`if (resolvedInitial !== undefined) return;`) **disables `/api/auth/me` revalidation on every `pathname` change**! Because Next.js App Router preserves parent layouts across client `<Link>` navigations without re-running them, navigating from `/client/orders/[code]/pay` -> `/client` or `/workspace/[code]` -> `/mentor` shows stale wallet balances in `Navbar`.
  2. When `OrderPayClient` detects external webhook funding via 2s polling (`OrderPayClient.tsx:47-63`) or when `WorkspaceClient` detects order settlement via 2.5s polling (`WorkspaceClient.tsx:90-95`), neither calls `router.refresh()` or notifies `Navbar`.
- **Proposed Fix:**
  - `forum-ui` (`Navbar.tsx:98-113`): Fetch `/api/auth/me` on `pathname` changes (and listen for a lightweight `window.addEventListener("uniescrow:wallet-sync", ...)` event) regardless of whether `resolvedInitial` was passed on first SSR mount.
  - `portal-app` (`OrderPayClient.tsx:51`, `WorkspaceClient.tsx:93`): Trigger `router.refresh()` (and/or dispatch `"uniescrow:wallet-sync"`) whenever `order.status` transitions (e.g. `DRAFT_UNPAID -> FUNDED_PENDING_APPROVAL` or `* -> SETTLED`).

#### `HIGH-03` — `webhook-processor.ts` Strands Order in `DRAFT_UNPAID` When Wallet Balance Changed Between Partial Installments
- **Owner:** `payment-hub` (`src/modules/payments/webhook-processor.ts:391-444, 457-492`)
- **Root Cause:** When Client (`0đ` initial wallet) deposits `300k` partial on an `800k` order, withdraws/spends `100k` (`200k` left), and sends a `500k` 2nd webhook (`wallet = 700k < 800k`), lines `459-465` increment `intent.receivedAmount` to `800k` (`=== intent.expectedAmount`) with `status = "PARTIAL"`, returning `remainingShortfall = 100_000`. When the Client then sends the `100k` 3rd webhook (`wallet = 800k`), line `391` computes `remainingExpected = intent.expectedAmount - intent.receivedAmount = 0n`, triggering line `409` (`if (remainingExpected === 0n || ...)`) which marks the payment `OVERPAID` with **`lockedEscrowAmount: 0`** and leaves the order stuck in `DRAFT_UNPAID`! (Same flaw exists in `BOOST_ORDER` at lines `171-233`).
- **Reproduction:** Fails in `Case 3 > locks 800k escrow on 3rd webhook top-up if wallet spent part of 1st partial deposit in between` (`lockedEscrowAmount: 0`, `expected: 800000`).
- **Proposed Fix (`payment-hub`):**
  - In `src/modules/payments/webhook-processor.ts:390-495`: compute `const orderNeeded = order.status === "DRAFT_UNPAID" && order.orderAmount > order.escrowLockedAmount ? order.orderAmount - order.escrowLockedAmount : 0n;`. Only take the early `OVERPAID` exit on line `409` when `order.status !== "DRAFT_UNPAID" || orderNeeded === 0n`. After `depositToWalletFromWebhook`, check `wallet.availableBalance >= orderNeeded`: if true, lock `orderNeeded` and transition to `FUNDED_PENDING_APPROVAL` (`excess = walletAfterLock_delta`); if false, keep `intent.status = "PARTIAL"` and return `remainingShortfall = orderNeeded - wallet.availableBalance`.

#### `HIGH-04` — Double-Blind Role Leak (`ADMIN_SYSTEM` / `uploadedByRole: "ADMIN"`) When Any Non-Assigned Admin Team Member Chats or Uploads on an `fulfilledInHouse` Order
- **Owner:** `portal-app` (`src/modules/chat/chat.service.ts:242-245, 724-728, 763-767, 823`)
- **Root Cause:** In `resolveParticipantContext` (`chat.service.ts:243`), `isMentor` is `Boolean(order.mentorId && order.mentorId === user.id)`. When a second Admin in Ban Chuyên Môn (`user.role === "ADMIN"`, `user.id !== order.mentorId`) sends a message or uploads a deliverable on an `order.fulfilledInHouse === true` order:
  - `sendOrderMessage` (`line 763`) sets `senderRole = "ADMIN_SYSTEM"` (`[Hệ Thống Trung Gian]`) instead of `"MENTOR"` (`Chuyên gia #M-001 • Ban Chuyên Môn`).
  - `persistSanitizedAttachment` (`lines 724, 823`) records `OrderFile.uploadedByRole = "ADMIN"`, which `toMaskedWorkspaceOrderDto` (`dto-mapper.ts:349`) exposes directly to the Client!
- **Reproduction:** Fails in `Case 7 > preserves double-blind MENTOR role when a second Admin team member chats/delivers on an in-house order` (`expected 'MENTOR', received 'ADMIN_SYSTEM'`).
- **Proposed Fix (`portal-app`):**
  - In `src/modules/chat/chat.service.ts:243`: treat `isInHouseMentor = Boolean(order.fulfilledInHouse && user.role === "ADMIN" && !isClient)` as `isMentor` so all Ban Chuyên Môn staff act seamlessly under `senderRole: "MENTOR"` and `uploaderRole: "MENTOR"` (`Chuyên gia #M-001 • Ban Chuyên Môn`). Also mask `uploadedByRole === "ADMIN"` to `"MENTOR"` for Client views in `dto-mapper.ts:349`.

#### `HIGH-05` — `claimOrderInHouseByAdmin` Allows Admin Self-Claiming (`order.clientId === admin.id`), Corrupting Role Resolution & Bypassing Deliverable Lock
- **Owner:** `architect` (`src/modules/orders/order.service.ts:665-676`)
- **Root Cause:** Unlike `claimOrderAsMentor` (`line 538`), `claimOrderInHouseByAdmin` does not reject `order.clientId === admin.id`. When the same Admin user is both `clientId` and `mentorId`, `chat.service.ts:242, 724, 763` evaluates `isClient = true` first, tagging Admin's deliverables with `uploadedByRole = "CLIENT"` (which bypasses the watermarked deliverable gate at `dto-mapper.ts:342`).
- **Reproduction:** Fails in `Case 7 > blocks claimOrderInHouseByAdmin self-dealing when Admin is also the order clientId`.
- **Proposed Fix (`architect`):**
  - Add `if (order.clientId === admin.id) { throw new OrderDomainError("Không thể nhận nội bộ đơn hàng do chính tài khoản này đăng.", 400); }` at `src/modules/orders/order.service.ts:671`.

#### `HIGH-06` — `slashMentorBond` Rescue Mode (`refundClientOrder: false`) Leaves Dirty Heartbeat/Claim Timestamps, Zeroes `mentorBondAmount`, and Preserves Ghosted Mentor's Chat Alias
- **Owner:** `architect` (`src/modules/ledger/escrow.service.ts:653-661`, `src/modules/orders/order.service.ts:559-575`)
- **Root Cause:** When rescuing an order (`refundClientOrder: false`), `escrow.service.ts:653-661` sets `status: "PUBLISHED_OPEN"`, `mentorId: null`, `mentorBondAmount: 0n`, `mentorBondLocked: false`, **without**:
  1. Restoring `mentorBondAmount` via `calculateRequiredMentorBond(order.orderAmount, "TIER_2_VERIFIED")` (leaving forum/admin displays showing `0đ` required bond).
  2. Clearing `claimedAt`, `heartbeat50DueAt`, `heartbeat50DoneAt`, `heartbeat50Note`, `heartbeat80DueAt`, `heartbeat80DoneAt`, `heartbeat80Note`, `deliveredAt`, `deliveryNote`, `fulfilledInHouse: false`.
  3. Clearing `heartbeat50DoneAt`/`heartbeat80DoneAt` in `claimOrderAsMentor` (`order.service.ts:565-575`) — so the rescuing Mentor 2 inherits Ghosting Mentor 1's completed `50%` heartbeat!
  4. Resetting `ChatRoom.mentorAlias` (`"Đang chờ Chuyên gia giải cứu nhận đơn"`) and calling `recalculateMentorReputation` on the slashed mentor (so 2x slashed mentors are never demoted per `reputation.service.ts:79`).
- **Reproduction:** Fails in `Case 8 > slashes ghosting mentor bond 50/50, cleanly resets heartbeat/claim fields on rescue, and lets Mentor 2 finish using intact escrow`.
- **Proposed Fix (`architect`):**
  - In `src/modules/ledger/escrow.service.ts:653-661`: reset all claim/heartbeat/delivery timestamps & notes to `null`, set `mentorBondAmount: params.refundClientOrder ? 0n : calculateRequiredMentorBond(order.orderAmount, "TIER_2_VERIFIED")`, update `db.chatRoom.updateMany({ where: { orderId: order.id }, data: { mentorAlias: "Chờ Chuyên gia nhận đơn" } })`, and invoke `recalculateMentorReputation(order.mentorId, db)`. Also explicitly null stale `heartbeat*DoneAt`/`heartbeat*Note` inside `claimOrderAsMentor` and `claimOrderInHouseByAdmin`.

#### `HIGH-07` — `uploadOrderDeliverable` Writes Files & Inserts Orphaned `OrderFile` Rows Before Checking Order Status
- **Owner:** `portal-app` (`src/modules/chat/chat.service.ts:800-839`)
- **Root Cause:** `uploadOrderDeliverable` calls `persistSanitizedAttachment` (`lines 821-832`) — writing files to `storage/orders/...` and creating two `OrderFile` rows (`FINAL_DELIVERABLE` + `WATERMARKED_PREVIEW`) — **before** `submitDeliverable` (`line 834`) validates `order.status`. Calling `uploadOrderDeliverable` on a `SETTLED`, `DISPUTED`, or `CANCELLED_REFUNDED` order throws `OrderDomainError` after leaving 2 orphaned `OrderFile` records attached to the order!
- **Reproduction:** Fails in `Case 9 > rejects uploadOrderDeliverable on SETTLED or DISPUTED orders BEFORE persisting orphaned OrderFile rows` (`filesAfter: 2`, `expected: 0`).
- **Proposed Fix (`portal-app`):**
  - Validate `["IN_PROGRESS", "REVISION_REQUESTED", "SUBMITTED_QA_PENDING", "DELIVERED_AWAITING_CLIENT"].includes(ctx.order.status)` at `src/modules/chat/chat.service.ts:820` **before** calling `persistSanitizedAttachment` (throwing `ChatValidationError` / `OrderDomainError` 400).

#### `HIGH-08` — Past-Deadline Orders Accepted & `NaN` Inputs (`orderAmount`, `stars`, `withdrawAmount`) Trigger Unhandled HTTP `500` Crashes
- **Owner:** `architect` (`src/modules/orders/order.service.ts:117-133, 282-290, 1260-1267, 1329-1336`, `src/modules/ledger/wallet.service.ts:102-109`)
- **Root Cause:**
  1. `createOrderDraft` (`order.service.ts:126-132`) checks `Number.isNaN(deadlineDate.getTime())` but **never checks `deadlineDate.getTime() <= Date.now()`**, allowing orders with deadlines in 2020/yesterday to be created and published.
  2. `BigInt(Math.round(params.orderAmount))` (`order.service.ts:120`) throws unhandled `RangeError` (`HTTP 500` via `apiErrorResponse`) when `params.orderAmount` is `NaN` or `Infinity` (e.g., `POST /api/orders` with `{"orderAmount": "abc"}`). Same in `boostOrderBudget` (`line 285`), `resolveDisputeByAdmin` (`line 1262`), and `createWithdrawalRequest` (`wallet.service.ts:105`).
  3. `submitOrderReview` (`order.service.ts:1329-1332`) runs `const stars = Math.round(params.stars); if (stars < 1 || stars > 5)` — when `params.stars` is `NaN`, both comparisons evaluate `false`, passing `NaN` straight into Prisma (`HTTP 500`)!
- **Reproduction:** Fails in `Case 13 > rejects past deadlines and NaN amounts/stars with 400 (never unhandled 500)`.
- **Proposed Fix (`architect`):**
  - Guard `if (typeof val === "number" && !Number.isFinite(val))` before every `BigInt(Math.round(...))` and `if (!Number.isFinite(params.stars))` in `submitOrderReview`, throwing `OrderDomainError` / `EscrowInvariantError` (`400`).
  - In `createOrderDraft` (`order.service.ts:132`), enforce `if (deadlineDate.getTime() <= Date.now() + 30 * 60 * 1000) throw new OrderDomainError("Hạn chót bàn giao phải nằm trong tương lai (tối thiểu 30 phút).", 400);`.

#### `HIGH-09` — Missing Admin Withdrawal Approval/Rejection API Route, Missing `/admin` Queue UI, and Missing `bankAccountNo` in `/api/admin/overview`
- **Owner:** `portal-app` (`src/app/api/admin/overview/route.ts:231-238`, missing `src/app/api/admin/withdrawals/[requestId]/route.ts`, `src/components/portal/AdminCommandClient.tsx:20-141, 913-1023`)
- **Root Cause:**
  1. `wallet.service.ts:170` implements `processWithdrawalRequest`, **but zero API route invokes it**! Every user withdrawal deducts `availableBalance` and remains stuck in `PENDING` forever.
  2. `GET /api/admin/overview` (`lines 231-238`) queries `pendingWithdrawals` yet omits `bankAccountNo: w.bankAccountNoEncrypted`, so Admin cannot see which bank account number to pay!
  3. `AdminCommandClient.tsx` omits `pendingWithdrawals` from `AdminOverviewData` and renders zero withdrawal queue in `/admin`.
- **Reproduction:** Fails in `Case 11 > exposes bankAccountNo in /api/admin/overview and provides /api/admin/withdrawals/[requestId] approval/rejection endpoint`.
- **Proposed Fix (`portal-app`):**
  - Add `bankAccountNo: w.bankAccountNoEncrypted` to `pendingWithdrawals` in `src/app/api/admin/overview/route.ts:235`.
  - Create `src/app/api/admin/withdrawals/[requestId]/route.ts` (`POST` requiring `ADMIN`, accepting `{ action: "APPROVE" | "REJECT", note?: string }` and calling `processWithdrawalRequest`).
  - Render the Pending Withdrawals table with `Duyệt Đã Chuyển Khoản` / `Từ Chối & Hoàn Ví` buttons inside Tab 5 (`ledger`) of `AdminCommandClient.tsx` (and add a Withdrawal request form on `ClientDashboardClient.tsx` so refunded Clients can withdraw too).

#### `HIGH-10` — Non-Atomic Status Transition in `processWithdrawalRequest` Risks Concurrent Double-Refund on `REJECT`
- **Owner:** `architect` (`src/modules/ledger/wallet.service.ts:176-245`)
- **Root Cause:** `processWithdrawalRequest` reads `req` via `findUnique`, checks `req.status !== "PENDING"`, credits `wallet.availableBalance` (`lines 209-214`), and only at the end runs `tx.withdrawalRequest.update({ where: { id: req.id } })`. Two concurrent `REJECT` requests under Read Committed isolation (e.g. PostgreSQL target in `SPEC.md`) both pass `req.status !== "PENDING"` and credit `req.amount` twice!
- **Proposed Fix (`architect`):**
  - Perform an atomic state claim **first**: `const claimed = await tx.withdrawalRequest.updateMany({ where: { id: params.requestId, status: "PENDING" }, data: { status: params.action === "APPROVE" ? "APPROVED_PAID" : "REJECTED", note: ..., processedBy: params.adminId, processedAt: now } }); if (claimed.count === 0) throw new EscrowInvariantError(...);` and only then credit `availableBalance` if `params.action === "REJECT"`.

#### `HIGH-11` — `/api/admin/payments/match` Allows Matching Onto `SETTLED`/`CANCELLED` Orders, Uses Non-Atomic Status Update, and Returns `500` on Domain Errors
- **Owner:** `portal-app` (`src/app/api/admin/payments/match/route.ts:29-45, 111-119, 131-133`)
- **Root Cause:**
  1. Never checks `order.status === "DRAFT_UNPAID"` — entering a `SETTLED` or `CANCELLED_REFUNDED` order code silently deposits `paymentTx.amount` into that client's wallet (`200 OK`) and marks the bank tx `MATCHED` (`lockedAmount: 0`).
  2. Throws plain `new Error(...)` (`lines 33, 36, 43`), which `apiErrorResponse` maps to **`500 Internal Server Error`** instead of `404`/`409`.
- **Reproduction:** Covered in `Case 12 > handles underpaid manual match consistently with PARTIAL PaymentIntent and rejects matching onto SETTLED orders`.
- **Proposed Fix (`portal-app`):**
  - Throw `OrderDomainError` with `404` / `409` / `400` status codes, require `order.status === "DRAFT_UNPAID"`, and atomically claim the transaction with `updateMany({ where: { id: body.transactionId, matchStatus: "UNMATCHED" } })`.

#### `HIGH-12` — Off-Platform Contact Leaks Bypass DLP via `createOrderDraft` Fields & Public `submitOrderReview` Comments
- **Owner:** `architect` (`src/modules/orders/order.service.ts:92-125, 1320-1367`)
- **Root Cause:** Chat messages pass through `scanChatMessageForLeaks`, **but `createOrderDraft` (`title`, `publicSummary`, `privateInstructions`) and `submitOrderReview` (`publicComment`) perform zero DLP scanning**!
  - `privateInstructions` is visible to **all verified mentors** on `/mentor/market` before claiming, enabling instant off-platform Zalo/phone collusion without ever opening a chat room.
  - `submitOrderReview.publicComment` is published **immediately with zero Admin moderation** onto `/mentors/[publicCode]` and `/orders/[orderCode]`.
- **Reproduction:** Fails in `Case 13 > scans createOrderDraft fields and submitOrderReview publicComment for DLP contact leaks`.
- **Proposed Fix (`architect`):**
  - Import `scanChatMessageForLeaks` from `@/modules/dlp` inside `src/modules/orders/order.service.ts` and scan `title`, `publicSummary`, `privateInstructions` in `createOrderDraft` plus `publicComment` in `submitOrderReview`, throwing `new OrderDomainError(..., 422)` when `!scan.allowed`.

---

### `MEDIUM` & `LOW` Severity

#### `MED-01` — Unnormalized Admin Fallback Alias in `chat.service.ts` & Raw English Role Enums in `/api/admin/overview`
- **Owner:** `portal-app` (`src/modules/chat/chat.service.ts:253-255`, `src/app/api/admin/overview/route.ts:125, 191, 213`, `src/app/(client)/client/page.tsx:50`, `src/app/api/orders/route.ts:53`)
- **Root Cause:**
  1. `order.service.ts:722` and `dto-mapper.ts:171` normalize non-`M-` Admin `publicCode` values (e.g. `ADM-01`) to `M-001` on in-house orders, whereas `chat.service.ts:255`, `client/page.tsx:50`, and `api/orders/route.ts:53` interpolate `order.mentor?.publicCode` directly (`Chuyên gia #ADM-01 • Ban Chuyên Môn`).
  2. `api/admin/overview/route.ts:213` formats `openedByAlias` as `` `${d.openedBy.role} #${d.openedBy.publicCode}` `` (`"CLIENT #K-1024"`), mixing raw English enums with `"Khách #K-1024"` (`line 209`) and `"Khách hàng #K-1024"` (`dto-mapper.ts:226`).
- **Reproduction:** Fails in `Case 1 > normalizes non-M Admin publicCode to #M-001 in chat fallback and localizes Admin overview dispute aliases`.

#### `MED-02` — Portal Server Pages Execute DB Queries Without Role Guards
- **Owner:** `portal-app` (`src/app/(client)/client/page.tsx:13-34`, `src/app/(client)/client/orders/new/page.tsx:8-10`, `src/app/(mentor)/mentor/page.tsx:13-28`, `src/app/(mentor)/mentor/kyc/page.tsx:10-20`, `src/app/(mentor)/mentor/market/page.tsx:15-36`)
- **Root Cause:** Unlike `admin/page.tsx:9-12` (`if (user.role !== "ADMIN") return null;`), the Client and Mentor server `page.tsx` files do not check `user.role`. Because Next.js App Router runs `layout.tsx` and `page.tsx` in parallel, visiting `/client` as a `MENTOR` (or `/mentor` as a `CLIENT`) still executes 3 Prisma queries per request even though the layout hides `{children}`. `client/orders/new/page.tsx` doesn't call `getCurrentUser()` at all.
- **Proposed Fix (`portal-app`):** Add early `if (user.role !== "CLIENT" && user.role !== "ADMIN") return null;` in Client pages and `if (user.role !== "MENTOR" && user.role !== "ADMIN") return null;` in Mentor pages.

#### `MED-03` — Cancelling a `DRAFT_UNPAID` Order Leaves `PaymentIntent` Active (`PENDING` / `PARTIAL`)
- **Owner:** `architect` (`src/modules/orders/order.service.ts:447-458`)
- **Root Cause:** `cancelOpenOrderByClient` sets `order.status = "CANCELLED_REFUNDED"` without expiring open `FUND_ORDER` `PaymentIntent` rows (`status: "EXPIRED"`).

#### `MED-04` — `/admin` KYC Approval Dropdown Displays `TIER_1_NOVICE` (`#M-099`) But Secretly Submits `TIER_2_VERIFIED`
- **Owner:** `portal-app` (`src/components/portal/AdminCommandClient.tsx:607 vs 636`)
- **Root Cause:** Line `607` renders `<select value={kycTiers[m.userId] ?? m.tier ?? "TIER_2_VERIFIED"}>` (showing `#M-099`'s seeded `TIER_1_NOVICE` = `"Bậc 1 - Tập sự (Cọc 20%)"`), **but line `636` sends `tier: kycTiers[m.userId] ?? "TIER_2_VERIFIED"`** (omitting `?? m.tier`)! Clicking `"Duyệt VERIFIED"` without touching the dropdown promotes `#M-099` to `TIER_2_VERIFIED` (`15%` bond) instead of the displayed `TIER_1_NOVICE` (`20%` bond).
- **Proposed Fix (`portal-app`):** Change `AdminCommandClient.tsx:636` to `tier: kycTiers[m.userId] ?? m.tier ?? "TIER_2_VERIFIED"`.

#### `MED-05` — `/admin` Overdue Heartbeats Section Ignores `data.overdueHeartbeats` & Lacks an Order-Rescue (`refundClientOrder: false`) Button
- **Owner:** `portal-app` (`src/components/portal/AdminCommandClient.tsx:861-909`)
- **Root Cause:** The card header shows `({data.overdueHeartbeats.length})` (`line 863`), yet the table body (`lines 868-905`) maps `data.activeOrders` without displaying `missedStage` / `dueAt` from `overdueHeartbeats`, and only provides `"Phạt Cắt Cọc 50/50 & Hoàn Đơn Khách"` (`refundClientOrder: true`, `line 894`) with **no button for Order Rescue (`refundClientOrder: false`)**.
- **Proposed Fix (`portal-app`):** Render overdue alert badges (`missedStage`, `dueAt`) and add a `"Cắt Cọc 50/50 & Mở Lại Cứu Đơn"` button passing `refundClientOrder: false`.

#### `MED-06` — Dispute Settlement (`PAY_MENTOR` / `SPLIT`) Skips `recalculateMentorReputation`, and `/admin` UI Lacks Custom Split Input & Unslashed Refund Button
- **Owner:** `architect` (`src/modules/orders/order.service.ts:1236, 1283`) & `portal-app` (`src/components/portal/AdminCommandClient.tsx:788-850`)
- **Proposed Fix:** Call `recalculateMentorReputation` in `resolveDisputeByAdmin` when `!order.fulfilledInHouse && order.mentorId` (`architect`), and add a custom `clientRefundAmount` input + `"Hoàn 100% Khách (Trả Cọc CTV)"` (`slashBond: false`) button in `AdminCommandClient.tsx` (`portal-app`).

#### `MED-07` — Missing Maximum Length Validation on Chat Messages (`5,000+` chars) and Order Text Fields
- **Owner:** `portal-app` (`src/modules/chat/chat.service.ts:677`) & `architect` (`src/modules/orders/order.service.ts:102-116, 1333`)
- **Root Cause:** `sendOrderMessage` accepts unbounded multi-kilobyte/megabyte strings (`5,000+` chars) and runs multiple regex passes synchronously on the Node event loop. `createOrderDraft` and `submitOrderReview` likewise have no upper length bounds (`title` > 240 chars, `publicSummary` > 3,000 chars, `publicComment` > 2,000 chars).
- **Reproduction:** Fails in `Case 13 > rejects oversized 5,000-character chat messages with ChatValidationError (400)`.
- **Proposed Fix:** Enforce `if (cleanText.length > 2000) throw new ChatValidationError("Tin nhắn không được vượt quá 2.000 ký tự.", 400);` in `src/modules/chat/chat.service.ts:684` (`portal-app`), and enforce sensible max lengths (`title <= 240`, `publicSummary <= 2500`, `privateInstructions <= 10000`, `publicComment <= 2000`) in `order.service.ts` (`architect`).

#### `LOW-01` — Unstripped Leading `#` in `dto-mapper.ts` & `Navbar.tsx` Produces `##K-1024` / `##M-018` if `publicCode` Starts With `#`
- **Owner:** `architect` (`src/modules/orders/dto-mapper.ts:171, 181, 182, 206, 226, 328, 390, 451, 468, 710`) & `forum-ui` (`src/components/forum/Navbar.tsx:238-239`)
- **Reproduction:** Fails in `Case 1 > strips leading # in DTO mappers so pre-prefixed #K / #M codes never render double ##` (`"Khách hàng ##K-1024"`).
- **Proposed Fix:** Strip leading `#` (`code.replace(/^#+/, "")`) in a shared helper inside `dto-mapper.ts` (matching `auth.ts:106`) and `Navbar.tsx:237`.

#### `LOW-02` — Public Mentor Dossier Bio for `#M-001` Explicitly Mentions `"Ban Quản Trị"`
- **Owner:** `architect` (`prisma/seed.ts:255`)
- **Detail:** `seed.ts:255` sets `#M-001`'s public bio to `"...trực thuộc Ban Quản Trị Sàn UniEscrow"`, disclosing that `#M-001` is run by platform admins rather than an independent specialist team (`"Ban Chuyên Môn Kiểm Định Học Thuật"`).

#### `LOW-03` — `recalculateMentorReputation` Overwrites Seeded Historical Counts (`47 -> 2`) on First New Completed Order
- **Owner:** `architect` (`src/modules/reputation/reputation.service.ts:44-61`)
- **Detail:** Seeded `#M-018` starts with `completedOrdersCount: 47` (`seed.ts:343`) while having only `1` `SETTLED` row in `Order`. Completing a 2nd order recalculates `completedOrdersCount = settledOrders.length` (`2`), dropping `#M-018` from `47` to `2` orders. Preserve `Math.max(profile.completedOrdersCount, settledOrders.length)` or seed historical baseline offset.

---

## 3. Summary of Action Items by Worker Owner

### 1. `architect` (`src/lib/auth.ts`, `src/modules/ledger/*`, `src/modules/orders/*`, `src/modules/reputation/*`, `prisma/seed.ts`)
- [ ] **`CRIT-01`** (`src/lib/auth.ts:296-310`): Restrict `switchDemoPersonaByEmail` strictly to `@uniescrow.local` demo accounts (`AuthError` 403 otherwise).
- [ ] **`CRIT-03` / `MED-03`** (`src/modules/orders/order.service.ts:447-478`): Allow `cancelOpenOrderByClient` to refund & cancel `DRAFT_UNPAID` orders even when `escrowLockedAmount > 0n`, and mark pending/partial `PaymentIntent` rows `EXPIRED`.
- [ ] **`CRIT-04`** (`src/modules/orders/order.service.ts:1281-1290`): In `resolveDisputeByAdmin` (`SPLIT`), when `remainderForMentorSide === 0n`, release (or slash if `slashBond`) `mentorWallet.lockedMentorBond` and set `order.mentorBondLocked = false`.
- [ ] **`HIGH-05`** (`src/modules/orders/order.service.ts:671`): Reject `claimOrderInHouseByAdmin` when `order.clientId === admin.id`.
- [ ] **`HIGH-06`** (`src/modules/ledger/escrow.service.ts:653-661`, `src/modules/orders/order.service.ts:559-575, 699-716`): On `slashMentorBond` with `refundClientOrder: false`, recalculate default `mentorBondAmount`, clear `claimedAt`/`heartbeat*`/`deliveredAt`/`deliveryNote` to `null`, reset `ChatRoom.mentorAlias`, and call `recalculateMentorReputation`. Also clear stale `heartbeat*DoneAt` on re-claim.
- [ ] **`HIGH-08`** (`src/modules/orders/order.service.ts:117-133, 282, 1262, 1329`, `src/modules/ledger/wallet.service.ts:102`): Reject past `deadlineAt <= now` in `createOrderDraft`, and guard `!Number.isFinite(...)` before `BigInt(Math.round(...))` / `stars` so `NaN` throws `400` (`OrderDomainError`) instead of `500`.
- [ ] **`HIGH-10`** (`src/modules/ledger/wallet.service.ts:176-245`): Atomically transition `WithdrawalRequest` via `updateMany({ where: { id, status: "PENDING" } })` before refunding `availableBalance`.
- [ ] **`HIGH-12` & `MED-07`** (`src/modules/orders/order.service.ts:102-116, 1333-1356`): Scan `title`, `publicSummary`, `privateInstructions` (`createOrderDraft`) and `publicComment` (`submitOrderReview`) with `scanChatMessageForLeaks`, and add max-length guards.
- [ ] **`LOW-01` / `MED-06` / `LOW-02` / `LOW-03`** (`src/modules/orders/dto-mapper.ts`, `order.service.ts:1236,1283`, `reputation.service.ts`, `prisma/seed.ts:255`): Strip leading `#` on `publicCode` in `dto-mapper.ts`; call `recalculateMentorReputation` on dispute settlement; remove `"Ban Quản Trị"` from `#M-001` seed bio.

### 2. `payment-hub` (`src/modules/payments/*`)
- [ ] **`HIGH-03`** (`src/modules/payments/webhook-processor.ts:171-233, 391-495`): Base `DRAFT_UNPAID` funding check on `orderNeeded = order.orderAmount - order.escrowLockedAmount` and post-deposit `wallet.availableBalance >= orderNeeded` rather than `intent.expectedAmount - intent.receivedAmount === 0n`, so 3rd+ partial installments never strand an order in `DRAFT_UNPAID`.

### 3. `portal-app` (`src/modules/chat/chat.service.ts`, `src/app/api/*`, `src/components/portal/*`, portal pages)
- [ ] **`CRIT-02`** (`src/app/api/orders/[orderCode]/route.ts:47-50`, `src/app/(client)/client/orders/[orderCode]/pay/page.tsx:54`, `src/components/portal/OrderPayClient.tsx:48-58`): Compute `remainingShortfall` accounting for `PARTIAL` `receivedAmount` / `walletAvailableBalance` (`500k` after `300k` deposit on `800k` order, not `800k`), and trigger `router.refresh()` on polled status transition.
- [ ] **`CRIT-03` & `HIGH-11`** (`src/app/api/admin/payments/match/route.ts:29-133`): Require `order.status === "DRAFT_UNPAID"` (`409` if already settled/funded), claim `UNMATCHED` tx atomically with `updateMany`, handle underpayments by keeping funds in `availableBalance` + updating `PaymentIntent` (`PARTIAL`, `receivedAmount` increment) + `matchStatus: "UNDERPAID"`, and return proper `400/404/409` errors instead of `500`.
- [ ] **`HIGH-04`** (`src/modules/chat/chat.service.ts:243, 724, 763, 823`): Treat any non-client `ADMIN` acting on an `order.fulfilledInHouse` order as `MENTOR` (`Chuyên gia #M-001 • Ban Chuyên Môn`, `uploadedByRole: "MENTOR"`).
- [ ] **`HIGH-07`** (`src/modules/chat/chat.service.ts:820`): Validate allowed `ctx.order.status` in `uploadOrderDeliverable` **before** writing files or inserting `OrderFile` records.
- [ ] **`HIGH-09`** (`src/app/api/admin/overview/route.ts:231-238`, create `src/app/api/admin/withdrawals/[requestId]/route.ts`, `src/components/portal/AdminCommandClient.tsx`): Include `bankAccountNo` in `pendingWithdrawals`, expose `POST /api/admin/withdrawals/[requestId]` (`APPROVE` / `REJECT`), and render the Withdrawal Approval/Rejection queue in `AdminCommandClient.tsx` (plus Client withdrawal form in `ClientDashboardClient.tsx`).
- [ ] **`MED-01`** (`src/modules/chat/chat.service.ts:255`, `src/app/api/admin/overview/route.ts:213`, `src/app/(client)/client/page.tsx:50`, `src/app/api/orders/route.ts:53`): Normalize non-`M-` Admin codes to `M-001` on in-house orders and localize `openedByAlias` (`Khách` / `Chuyên gia`).
- [ ] **`MED-02`, `MED-04`, `MED-05`, `MED-06`, `MED-07` + `UI-05..UI-14`**: Add server role guards in Client/Mentor `page.tsx`; fix `kycTiers[m.userId] ?? m.tier` in `AdminCommandClient.tsx:636`; add Order-Rescue (`refundClientOrder: false`) button & overdue badges; enforce `<= 2000` char limit in `sendOrderMessage`; apply `break-ui` layout/empty-state fixes below.

### 4. `forum-ui` (`src/components/forum/*`, `src/app/(public)/*`)
- [ ] **`HIGH-01` & `HIGH-02`** (`src/components/forum/Navbar.tsx:98-156`): Navigate to `persona.redirectTo` when switching personas on role-gated routes, and revalidate `/api/auth/me` on `pathname` changes / wallet-sync events even when `initialUser` was provided on SSR.
- [ ] **`LOW-01` & `UI-01..UI-04`** (`Navbar.tsx`, `OrderForumTable.tsx`, `(public)/page.tsx`, `mentors/page.tsx`, `mentors/[publicCode]/page.tsx`): Strip leading `#` on `publicCode` in `Navbar.tsx:238` and apply `break-ui` responsive/overflow fixes below.

### 5. `dlp-shield` (`src/modules/dlp/*`)
- **0 defects found** in `src/modules/dlp/*`! All 4 layers (`normalizeObfuscatedText`, `scanChatMessageForLeaks`, `scanImageForQrCode`, `sanitizeDocumentBuffer` with 80-char safe filename clamping, and `generateWatermarkedPdfPreview`) held up cleanly against obfuscated Vietnamese phone phrases, spaced Zalo/Tele handles, synthetic QR PNGs, corrupt OOXML/PDF fail-closed checks, and 160-char unbroken filenames.

---

## 4. `break-ui` Worst-Case UI Surface Audit (Case 14)

### Phase 1 Surface Map (Key Unbounded / Fragile Rendered Fields)

| Surface | Field | Source | Schema / Form Limit | Optional? |
| :--- | :--- | :--- | :--- | :--- |
| `Navbar.tsx` | `availableBalance`, `publicCode`, `DEMO_PERSONAS` dropdown | `SessionUser` | Safe int / `w-80` fixed width | `user` nullable |
| `OrderForumTable.tsx` | `order.title`, `order.publicSummary`, `categoryName` | `PublicOrderCardDto` | **No max limit found** (`minLength=5/10` only) | `mentorAlias`, `reviewStars` nullable |
| `mentors/page.tsx` & `[publicCode]` | `verifiedBadgeLabel`, `bio`, `specialties[]`, `publicComment` | `MentorDossierDto` | **No max limit found** | `bio`, `verifiedBadgeLabel` emptyable |
| `WorkspaceClient.tsx` | `sanitizedFilename`, `chatFile.name`, `content`, `privateInstructions` | `MaskedWorkspaceOrderDto` | Filename 86 chars (`doc-sanitizer.ts:90`); text **no limit** | `deliveryNote`, `review` nullable |
| `AdminCommandClient.tsx` | `rawBlockedContent`, `rawDescription`, `openOrders`, `pendingWithdrawals` | `/api/admin/overview` | `1000` chars (`chat.service.ts:351`); bank memo unbounded | Several arrays emptyable |
| `ClientDashboardClient.tsx` | `ord.title`, `initialLedger` | `ClientDashboardPage` | **No max limit found** | `mentorAlias` nullable; `ledger` can be `[]` |
| `MentorPortalClient.tsx` | Withdrawal 4-input grid, `initialOrders`, `initialLedger`, `profile` | `MentorDashboardPage` | `bankHolder` / `title` **no max limit** | `profile` nullable; `ledger` `[]` for `#M-099` |

---

### Part 1 — What Broke

| # | Severity | Owner | Field / Element | Worst-Case Value / Viewport | What Happens | Exact Fix (`file:line`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `UI-01` | **Broken** | `forum-ui` | Demo Switcher popover | `375px` mobile viewport, header wrapped | `absolute right-0 w-80` (`320px`) anchored to left-wrapped trigger overflows off the **left** viewport edge | `src/components/forum/Navbar.tsx:270` — use `right-0 w-[min(20rem,calc(100vw-1.5rem))]` (or `fixed inset-x-3 top-16 sm:absolute sm:inset-auto sm:right-0 sm:w-80`) |
| `UI-02` | **Broken** | `forum-ui` | Mobile wallet & portal nav | `375px` mobile viewport | Wallet balance is `hidden sm:inline-flex` (invisible on mobile!), and Row 2 crams 8 horizontal links (`~920px`) with portal links hidden off-screen at the far right with no mobile menu toggle or scroll affordance | `src/components/forum/Navbar.tsx:195, 245, 374-415` — show compact wallet balance on `<640px`, hide `tagline` on `xs` (`hidden md:block`), and add a collapsible mobile nav drawer or pinned 2-row mobile portal bar |
| `UI-03` | **Broken** | `forum-ui` | `order.title` & `order.publicSummary` | 240-char unbroken token / dataset path / LaTeX string | `line-clamp-2` without `break-words` / `wrap-anywhere` blows out table column width and pushes price, bond, deadline & action columns off-screen; truncated title also has no `title` tooltip | `src/components/forum/OrderForumTable.tsx:167-173` — add `break-words [overflow-wrap:anywhere]` + `title={order.title}` |
| `UI-04` | **Ugly** | `forum-ui` | Mentor cards (`specialties[]`, `verifiedBadgeLabel`, `rev.publicComment`) | 12+ specialties, 80-char badge, 2,000-char unbroken review @ `375px` | Left header lacks `min-w-0 flex-1` pushing rating pill down; uncapped `specialties` renders a tag wall; review `orderTitle` & `publicComment` lack `break-words` | `src/app/(public)/mentors/page.tsx:167, 192, 210-219` (`min-w-0 flex-1`, `shrink-0`, cap tags at 6 + `+N`); `src/app/(public)/mentors/[publicCode]/page.tsx:217, 228` (`break-words`) |
| `UI-05` | **Broken** | `portal-app` | Deliverable & Preview file rows (`f.sanitizedFilename`) | `UE-261204-1084_Deliverable_A1B2C3_PREVIEW.pdf` @ `375px` & `1024px` 5-col sidebar | Unbroken underscore `font-mono` filename inside flex child with **no `min-w-0`** squishes `"Xem / Tải"` & `"Tải File Gốc"` buttons (which lack `shrink-0`) or overflows the card | `src/components/portal/WorkspaceClient.tsx:696-755` — add `min-w-0 flex-1` on text wrapper, `truncate` / `break-all` + `title={f.sanitizedFilename}` on filename, and `shrink-0` on action buttons/badges |
| `UI-06` | **Broken** | `portal-app` | Chat staged attachment bar & compose row | `IMG_20250914_183022_HDR_portrait_edited_edited.HEIC` @ `375px` | `chatFile.name` has no `min-w-0 truncate`, pushing `"Bỏ chọn"` button off-screen; `<input className="flex-1">` lacks `min-w-0` pushing `"Gửi"` button at `320px–375px` | `src/components/portal/WorkspaceClient.tsx:627-666` — add `min-w-0 flex-1 truncate` on filename span and `min-w-0` on `<input>`, `shrink-0` on `"Bỏ chọn"` & `"Gửi"` |
| `UI-07` | **Broken** | `portal-app` | `AdminCommandClient` empty states (`openOrders`, `activeOrders`, `overdueHeartbeats`) | `0` items in `openOrders`, `activeOrders`, or bonded orders | Renders bare `<table><tbody></tbody></table>` with **zero `<thead>` and zero empty-state message** — blank white boxes under section headers | `src/components/portal/AdminCommandClient.tsx:469-507, 515-550, 865-908` — add `length === 0` empty states and `<thead>` headers |
| `UI-08` | **Broken** | `portal-app` | `AdminCommandClient` `rawBlockedContent` & `rawDescription` | 1,000-char unbroken DLP payload or messy VCB memo | `max-w-md` without `break-words` / `break-all` overflows table horizontally | `src/components/portal/AdminCommandClient.tsx:369, 717, 974` — add `min-w-0 flex-1`, `break-words [overflow-wrap:anywhere]` |
| `UI-09` | **Broken** | `portal-app` | `MentorPortalClient` withdrawal form @ `375px` | `375px` mobile width + `"NGUYEN VAN CHUYEN GIA"` | Hardcoded `grid-cols-2` (not `grid-cols-1 sm:grid-cols-2`) crams 4 inputs into `~145px` wide boxes clipping account numbers & holder names | `src/components/portal/MentorPortalClient.tsx:343` — change `grid-cols-2` to `grid-cols-1 sm:grid-cols-2` |
| `UI-10` | **Broken** | `portal-app` | `MentorPortalClient` & `ClientDashboardClient` empty ledger & stale props | `#M-099` (`0` seeded ledger entries) or after top-up/cancel/withdraw | `#M-099` renders an empty `<table><tbody></tbody></table>` box with no empty message; `initialLedger` & `initialOrders` are never stored in state, so UI stays stale after `refreshWallet()` / `refreshData()`! | `src/components/portal/MentorPortalClient.tsx:66, 83-90, 478-511` & `src/components/portal/ClientDashboardClient.tsx:73-97, 422-467` — store `ledger`/`orders` in `useState`, update in refresh helpers, and add `0`-row empty states |
| `UI-11` | **Fragile** | `forum-ui` | Forum category count badge (`totalCategoryOrders`) | Orders in `REVISION_REQUESTED` or `COMPLETED_WARRANTY_HOLD` | `listForumCategories` (`dto-mapper.ts:925-930`) counts only 4 of 7 public statuses, so `"Tất cả chuyên ngành (N)"` disagrees with `"{orders.length} đơn hiển thị"` | `src/modules/orders/dto-mapper.ts:925-930` (`architect`) — align status list with `publicVisibleStatuses` |

---

### Part 2 — Decisions for Product / UI Owners

1. **Long filenames in `WorkspaceClient.tsx` (`UI-05`):** Recommend **middle-truncation** (preserving `UE-261204-1084…v2.docx` / `_PREVIEW.pdf` suffix) paired with `title={f.sanitizedFilename}`, because sanitized deliverables share the same `UE-..._Deliverable_` prefix and only differ at the token/extension end.
2. **Mobile navigation on `Navbar.tsx` (`UI-02`):** Recommend a **compact `"Menu (8)"` disclosure drawer below `lg:`** while keeping the primary CTA (`Đăng Đơn` / `Chợ Đơn` / active role portal) + live wallet pill always visible on the top bar at `375px`.
3. **7 long Vietnamese category pills on `/` (`(public)/page.tsx:185-239`):** On `<640px`, collapse into a native `<select>` or horizontal scroll strip so the order table remains above the fold on mobile.

---

### Part 3 — What Held Up Well

- **Zero XSS sinks across all 47 routes & components:** Zero instances of `dangerouslySetInnerHTML`; `<script>alert(1)</script>` payloads in titles, summaries, chat messages, and reviews are escaped safely by React JSX, and `doc-sanitizer.ts` strips non-ASCII / draws plain PDF text via `pdf-lib`.
- **Tabular numbers (`tabular-nums`) & safe BigInt conversion:** All VNĐ amounts pass through `toSafeVndNumber` + `Intl.NumberFormat("vi-VN")` with `tabular-nums`, preventing `JSON.stringify` `BigInt` crashes and column jitter.
- **Race-safe concurrent mentor claiming (`withOrderClaimSerialization` + atomic `updateMany`):** Simultaneous mentor claims serialize cleanly on SQLite without `SQLITE_BUSY` or double bond locks.
- **4-Layer DLP & Fail-Closed Document Sanitizer (`dlp-shield`):** Accurately blocks Vietnamese digit-word phones, spaced social handles, and embedded QR PNGs while whitelisting VNĐ amounts (`850.000đ`), GPA (`3.85/4.0`), academic years (`năm 2025-2026`), and `#UE-...` codes with zero false positives, and clamps 160-char filenames to `<= 86` ASCII chars.
