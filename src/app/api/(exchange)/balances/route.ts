import { asyncHandler } from "@/src/lib/handler";
import { NextRequest } from "next/server";
import { prisma } from "../../../../lib/prisma"
import { ApiError } from "next/dist/server/api-utils";
import { ApiResponse } from "@/src/lib/ApiResponese";



export const GET = asyncHandler(async (req: NextRequest) => {

    const userId = req.user.Id;
    const balance = await prisma.balance.findMany({
        where: {
            userId: userId
        },
    });


    if (!balance) throw new ApiError(404, "balance not found !!!");

    return Response.json(
        new ApiResponse(200, balance, "balance fetched successfully")
    )

})