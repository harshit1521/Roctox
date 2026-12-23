// lib/handlers.ts
import { NextResponse, type NextRequest } from "next/server";
import { toErrorBody } from "./errors";

// for Route Handlers
export const asyncHandler =
  <C>(fn: (req: NextRequest, ctx: C) => Promise<Response>) =>
  async (req: NextRequest, ctx: C): Promise<Response> => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      const body = toErrorBody(err);
      return NextResponse.json(body, { status: body.statusCode });
    }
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