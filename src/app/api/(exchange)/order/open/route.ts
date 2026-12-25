import { asyncHandler } from "@/src/lib/handler";
import { ApiError } from "next/dist/server/api-utils";
import { NextRequest } from "next/server";
import { prisma } from "../../../../../lib/prisma"
import { ApiResponse } from "@/src/lib/ApiResponese";


export const GET = asyncHandler(async (req: NextRequest) => {

    const userId = req.user?.id;

    if (!userId) {
        throw new ApiError(401, "Unauthorized");
    }

    const orders = await prisma.order.findMany({
        where: {
            userId,
            status: {
                in: ["OPEN", "PARTIALLY_FILLED"]
            }
        },
        orderBy: {
            createdAt: "desc"
        }
    });

    return Response.json(
        new ApiResponse(200, orders, "Orders fetched successfully"),
        { status: 200 }
    );
});