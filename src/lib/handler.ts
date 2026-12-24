// lib/handlers.ts
import { NextResponse, type NextRequest } from "next/server";
import { toErrorBody } from "./errors";

// for Route Handlers

export const asyncHandler = <T = unknown>(
    handler: (req: NextRequest, ctx: T) => Promise<Response>
) => {
    return async (req: NextRequest, ctx: T): Promise<Response> => {
        try {
            return await handler(req, ctx);
        } catch (error) {
            console.error(error);

            return Response.json(
                { message: "Internal server error" },
                { status: 500 }
            );
        }
    };
};

// for Server Actions
export const actionHandler =
  <A extends unknown[], T>(fn: (...args: A) => Promise<T>) =>
  async (...args: A) => {
    try {
      return { success: true as const, data: await fn(...args) };
    } catch (err) {
      return toErrorBody(err);
    }
  };