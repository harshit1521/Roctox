import { NextRequest } from "next/server";
import { createOrder } from "@/src/schema/exchange.schema";
import { asyncHandler } from "@/src/lib/handler";
import { ApiError } from "@/src/lib/errors";
import { redis } from "../../lib/redis"
import { prisma } from "../../lib/prisma"
import { Prisma } from "@/src/generated/prisma/client";

// prisma generated types 
import type { Order } from "@/src/generated/prisma/client";

export const POST = asyncHandler(async (req) => {

    const parsed = createOrder.safeParse(req.body)
    if (!parsed.success) throw new ApiError(
        400,
        "Validation failed",
        parsed.error.issues.map(i => i.message)
    )

    const userId = req.user!.id;
    const { marketId, side, type, quantity, price } = parsed.data;

    // row level locking

    const order: Order = await prisma.$transaction(async (tx) => {

        // 1. lock balance row
        const value = await tx.$queryRaw <{ available: Prisma.Decimal }[]>`
                SELECT "available" FROM "Balance"
                WHERE "userId" = ${userId} 
                AND asset = 'USD'
                FOR UPDATE
            `

        if (!value.length) throw new ApiError(400, "no reserve balance found !!!")

        let newOrder!: Order;
        let totalCost: Prisma.Decimal;

        if (type === "LIMIT") {
            if (price == null) {
                throw new ApiError(400, "Price is required for LIMIT orders");
            }
            totalCost = new Prisma.Decimal(quantity).mul(price);
        }
        else {
            const markets = await tx.$queryRaw<
                { lastTradePrice: Prisma.Decimal | null }[]
            >`
            SELECT "lastTradePrice" FROM "Market"
            WHERE id = ${marketId}
        `;

            const marketPrice = markets[0]?.lastTradePrice;

            if (marketPrice == null) {
                throw new ApiError(400, "Market price unavailable");
            }

            totalCost = new Prisma.Decimal(quantity).mul(marketPrice);
        }

        if (value[0].available.lte(quantity * price)) {

            // update balance 
            await tx.$queryRaw`
                UPDATE "Balance"
                SET available = available - ${totalCost},
                    locked = locked + ${totalCost},
                    "updatedAt" = NOW()

                WHERE userId = ${userId} AND asset = 'USD';
                `
            // create order 
            newOrder = await tx.order.create({
                data: {
                    userId, marketId, side, type, quantity, price: price ?? null
                }
            })


        } else {
            throw new ApiError(422, "insufficient balance")
        }

        return newOrder;
    })

    if (type === "LIMIT") {
        await redis.xadd("order", "*", {
            orderId: order.id, userId, marketId, side, type, quantity, price
        })
    } else {
        await redis.xadd("order", "*", {
            orderId: order.id, userId, marketId, side, type, quantity,
        })
    }

    return Response.json(
        {
            success: true,
            message: "Order submitted successfully",
            orderId: order.id
        },
        { status: 201 }
    );
})