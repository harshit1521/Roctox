import { asyncHandler } from "@/src/lib/handler";
import { NextRequest } from "next/server";
import { ApiError } from "@/src/lib/errors";
import { prisma } from "@/src/lib/prisma";
import { symbolParam } from "@/src/schema/exchange.schema";
import { ApiResponse } from "@/src/lib/ApiResponese";

type DepthContext = {
  params: Promise<{
    symbol: string;
  }>;
};

export const GET = asyncHandler<DepthContext>(async (req: NextRequest, { params }) => {

    const parsed = symbolParam.safeParse(await params);

    if (!parsed.success) {
      throw new ApiError(
        400,
        "Validation failed",
        parsed.error.issues.map(issue => issue.message)
      );
    }
    const symbol = parsed.data.symbol;

    const bids = await prisma.$queryRaw<Array<{ price: string; quantity: string }>>`
      SELECT
        price::text,
        SUM((quantity - "filledQty"))::text AS quantity
      FROM "Order"
      WHERE
        symbol = ${symbol}
        AND side = 'BUY'::"Side"
        AND "orderType" = 'LIMIT'::"OrderType"
        AND status IN ('PENDING', 'PARTIALLY_FILLED')::"OrderStatus"[]
        AND price IS NOT NULL
      GROUP BY price
      ORDER BY price DESC
    `;

    const asks = await prisma.$queryRaw<Array<{ price: string; quantity: string }>>`
      SELECT
        price::text,
        SUM((quantity - "filledQty"))::text AS quantity
      FROM "Order"
      WHERE
        symbol = ${symbol}
        AND side = 'SELL'::"Side"
        AND "orderType" = 'LIMIT'::"OrderType"
        AND status IN ('PENDING', 'PARTIALLY_FILLED')::"OrderStatus"[]
        AND price IS NOT NULL
      GROUP BY price
      ORDER BY price ASC
    `;

    const depth = {
      symbol,
      bids: bids.map((r) => ({ price: r.price, quantity: r.quantity })),
      asks: asks.map((r) => ({ price: r.price, quantity: r.quantity })),
    };

    return Response.json(
        new ApiResponse(200, depth, "Depth fetched successfully")
    );
})