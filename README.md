## Architecture

![ROCTOX architecture](./assets/image.png)


## Exchange API Endpoints Checklist

> **Next.js App Router note:** Expose route handlers as `route.ts` inside `src/app/api/` (currently the drafted files are in `src/api/(exchange)/.../index.ts`).

### Balances
- [x] `GET /balance/usd` (`exchange.usd`) — Fetch user's USD balance (`available`, `locked`)
  - Target: `src/app/api/balance/usd/route.ts`
- [x] `GET /balance` (`exchange.balance`) — Fetch all asset balances for the authenticated user
  - Target: `src/app/api/balance/route.ts`

### Market Data
- [ ] `GET /depth/:symbol` (`exchange.depth`) — Fetch orderbook depth (bids/asks) for a market symbol
  - Target: `src/app/api/depth/[symbol]/route.ts`

### Orders
- [x] `GET /order/open` (`exchange.open`) — List all `OPEN` orders for the authenticated user
  - Target: `src/app/api/order/open/route.ts`
- [x] `GET /order/:orderId` (`exchange.order`) — Fetch a single order by ID
  - Drafted: `src/api/(exchange)/order/[id]/index.ts`
  - Remaining fixes: move to `src/app/api/order/[orderId]/route.ts`, fix `@src/lib/errors` → `@/src/lib/errors`, align `[id]` vs `orderId` param, and verify ownership (`userId`)
- [x] `POST /order` (`exchange.create`) — Validate, lock balance, create order, and write `ORDER_CREATED` outbox event
  - Drafted: `src/api/(exchange)/order/index.ts`
  - Remaining fixes: move to `src/app/api/order/route.ts`, use `await req.json()` instead of `req.body`, type `req.user`, remove `symbol` from `tx.order.create`, and use `available.lt(reserveAmount)`
- [x] `DELETE /order/:orderId` (`exchange.close`) — Cancel an open order, emit cancel event / unlock reserved balance
  - Target: `src/app/api/order/[orderId]/route.ts`

### Fills
- [x] `GET /fills` (`exchange.fills`) — Fetch trade fills for the authenticated user
  - Target: `src/app/api/fills/route.ts`
