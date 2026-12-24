import {symbol, z} from "zod";

export const createOrder = z.object({
    marketId: z.uuid(), 
    side: z.enum(["BUY", "SELL"]),
    type: z.enum(["LIMIT", "MARKET"]),
    quantity: z.int(),
    price: z.int(),
    symbol: z.string()
})

export const orderIdParam = z.object({
  orderId: z.string().trim().min(1, "Order ID is required"),
});

