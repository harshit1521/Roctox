import { asyncHandler } from "@/src/lib/handler";
import { NextRequest } from "next/server";
import { prisma } from "../../../../lib/prisma"
import { ApiResponse } from "@/src/lib/ApiResponese";

export const GET = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const trades = await prisma.fill.findMany({
        where: {
            OR: [
                { buyOrder: { userId } },
                { sellOrder: { userId } },
            ],
        },
        include: {
            buyOrder: { select: { userId: true } },
            sellOrder: { select: { userId: true } },
        },
        orderBy: { createdAt: "desc" },
    });

    const Trades = trades.map((trade) => ({
        tradeId: trade.id.toString(),
        price: trade.price.toString(),
        quantity: trade.quantity.toString(),
        buyOrderId: trade.buyOrderId.toString(),
        sellOrderId: trade.sellOrderId.toString(),
        buyerUserId: trade.buyOrder.userId,
        sellerUserId: trade.sellOrder.userId,
        createdAt: trade.createdAt,
    }));


    return Response.json(
        new ApiResponse(200, Trades, "Trades fetched successfully !!!"),
        { status: 200 }
    )
})