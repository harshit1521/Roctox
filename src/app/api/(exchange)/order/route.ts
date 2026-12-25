import { NextRequest } from "next/server";
import { createOrder } from "@/src/schema/exchange.schema";
import { asyncHandler } from "@/src/lib/handler";
import { ApiError } from "@/src/lib/errors";
import { redis } from "../../../../lib/redis"
import { prisma } from "../../../../lib/prisma"
import { Prisma } from "@/src/generated/prisma/client";

// prisma generated types 
import type { Order } from "@/src/generated/prisma/client";
import { Decimal } from "@prisma/client/runtime/client";

export const POST = asyncHandler(async (req: NextRequest) => {

    const parsed = createOrder.safeParse(req.body);

    if (!parsed.success) {
        throw new ApiError(
            400,
            "Validation failed",
            parsed.error.issues.map(i => i.message)
        );
    }

    const {
        marketId,
        side,
        type,
        symbol,
        price,
        quantity,
    } = parsed.data;

    const userId = req.user!.id;

    // Reservation
    const [base, quote] = symbol.split("/");

    const reserveAsset = (side === "SELL" ? base : quote);

    let reserveAmount: Decimal;

    if (side === "SELL") reserveAmount = Prisma.Decimal(quantity);
    else {
        if (type === "LIMIT") reserveAmount = Prisma.Decimal(quantity).mul(price);
        else {
            const market = await prisma.market.findUnique({
                where: {
                    id: marketId
                },
                select: {
                    lastTradedPrice: true
                }
            })

            if (!market) {
                throw new ApiError(404, "Market not found");
            }
            reserveAmount = new Prisma.Decimal(quantity).mul(market.lastTradedPrice);
        }
    }


    const order = await prisma.$transaction(async tx => {
        const [balance] = await tx.$queryRaw<
            { available: string; locked: string }[]
        >`
            SELECT available::text, locked::text
            FROM "Balance"
            WHERE "userId" = ${userId}
            AND "asset" = ${reserveAsset}::"Asset"
            FOR UPDATE
            `;

        if (!balance) {
            throw new ApiError(
                404,
                `No ${reserveAsset} balance found for user`
            );
        }

        const available = Prisma.Decimal(balance.available);
        const locked = new Prisma.Decimal(balance.locked);

        if (available < reserveAmount) {
            throw new ApiError(
                400,
                `Insufficient ${reserveAsset} balance. ` +
                `Available: ${available}, Required: ${reserveAmount}`
            );
        }

        await tx.$executeRaw`
            UPDATE "Balance"
            SET available = ${available.minus(reserveAmount)},
                locked = ${locked.add(reserveAmount)},
                "updatedAt" = NOW()
            WHERE "userId" = ${userId}
            AND "asset" = ${reserveAsset}::"Asset"
            `;

        const order = await tx.order.create({
            data: {
                userId,
                marketId,
                symbol,
                side,
                type,
                price: price ?? null,
                quantity,
            },
        });

        await tx.outboxEvent.create({
            data: {
                eventType: "ORDER_CREATED",
                aggregateId: String(order.id),
                payload: {
                    eventId: crypto.randomUUID(),
                    eventType: "ORDER_ACCEPTED",
                    orderId: String(order.id),
                    userId: String(userId),
                    symbol,
                    side,
                    type,
                    price: price ?? null,
                    quantity,
                    quoteBudget: reserveAmount ?? null,
                    timestamp: Date.now(),
                },
            },
        });

        return order;
    })


    return Response.json(
        {
            success: true,
            message: "Order submitted successfully",
            orderId: order.id
        },
        { status: 201 }
    );
})