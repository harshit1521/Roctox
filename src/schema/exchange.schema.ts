import {z} from "zod";

export const createOrder = z.object({
    marketId: z.uuid(), 
    side: z.enum(["BUY", "SELL"]),
    type: z.enum(["LIMIT", "MARKET"]),
    quantity: z.int(),
    price: z.int()
})