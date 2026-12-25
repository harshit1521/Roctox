import { asyncHandler } from "@/src/lib/handler";
import { NextRequest } from "next/server";
import { orderIdParam } from "../../../../../schema/exchange.schema"
import { ApiResponse } from "@/src/lib/ApiResponese";
import { ApiError } from "@src/lib/errors";
import { prisma } from "@/src/lib/prisma";
import type { Asset } from "@/src/generated/prisma/client";

type OrderContext = {
    params: Promise<{
        orderId: string;
    }>;
};

export const GET = asyncHandler<OrderContext>(
    async (req, { params }) => {

        const parsed = orderIdParam.safeParse(await params);

        if (!parsed.success) {
            throw new ApiError(
                400,
                "Validation failed",
                parsed.error.issues.map(issue => issue.message)
            );
        }

        const order = await prisma.order.findUnique({
            where: {
                id: parsed.data.orderId
            }
        });

        if (!order) {
            throw new ApiError(404, "Order not found");
        }

        return Response.json(
            new ApiResponse(200, order, "Order fetched successfully"),
            { status: 200 }
        );
    }
);


export const DELETE = asyncHandler(async (req: Request, { params }) => {

    const parsed = orderIdParam.safeParse(await params);

    if (!parsed.success) {
        throw new ApiError(
            400,
            "Validation failed",
            parsed.error.issues.map((issue) => issue.message)
        );
    }

    let userId = req.user!.id;
    let orderId = parsed.data.orderId;

    // Find order
    const order = await prisma.order.findUnique({
        where: { id: orderId }
    });

    if (!order) {
        throw new ApiError(404, "Order not found");
    }

    // Check owner
    if (order.userId !== userId) {
        throw new ApiError(403, "You can only cancel your own orders");
    }

    // Check status
    if (
        order.status !== "PENDING" &&
        order.status !== "PARTIALLY_FILLED"
    ) {
        throw new ApiError(400, "Order cannot be cancelled");
    }

    // Market orders cannot be cancelled
    if (order.type === "MARKET") {
        throw new ApiError(400, "Market orders cannot be cancelled");
    }

    // Calculate remaining quantity
    const remainingQty =
        Number(order.quantity) - Number(order.filledQuantity);

    // Decide which asset to unlock
    let asset: Asset;
    let amount: number;

    if (order.side === "BUY") {
        asset = "USD";
        amount = remainingQty * Number(order.price);
    } else {
        asset = "BTC";
        amount = remainingQty;
    }

    // Update everything together
    const cancelledOrder = await prisma.$transaction(async (tx) => {

        // Find user's balance
        const balance = await tx.balance.findUnique({
            where: {
                userId_asset: {
                    userId: userId,
                    asset: asset
                }
            }
        });

        if (!balance) {
            throw new ApiError(404, "Balance not found");
        }

        // Update everything together
        const cancelledOrder = await prisma.$transaction(async (tx) => {

            // Find user's balance
            const balance = await tx.balance.findUnique({
                where: {
                    userId_asset: {
                        userId: userId,
                        asset: asset
                    }
                }
            });

            if (!balance) {
                throw new ApiError(404, "Balance not found");
            }

            // Unlock the money/asset
            await tx.balance.update({
                where: {
                    userId_asset: {
                        userId: userId,
                        asset: asset
                    }
                },
                data: {
                    available: Number(balance.available) + amount,
                    locked: Number(balance.locked) - amount
                }
            });

            // Cancel order
            const updatedOrder = await tx.order.update({
                where: {
                    id: orderId
                },
                data: {
                    status: "CANCELLED"
                }
            });

            return updatedOrder;
        });

        return Response.json(
            new ApiResponse(200, cancelledOrder, "order cancelled successfully !!!"),
            { status: 200 }
        )
    });
})
