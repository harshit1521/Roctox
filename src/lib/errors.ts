// lib/errors.ts
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";

export class ApiError extends Error {
    readonly data = null;
    readonly success = false;

    constructor(
        public statusCode: number,
        message = "Something went wrong",
        public errors: string[] = []
    ) {
        super(message);
        this.name = "ApiError";
    }
}

export function toErrorBody(err: unknown) {
    unstable_rethrow(err); // keep redirect() and notFound() working

    let error: ApiError;

    if (err instanceof ApiError) {
        error = err;
    } else if (err instanceof z.ZodError) {
        error = new ApiError(
            400,
            "Validation failed",
            err.issues.map((i) => `${i.path.join(".")}: ${i.message}`)
        );
    } else if (err instanceof SyntaxError) {
        error = new ApiError(400, "Invalid JSON"); // assumes it came from req.json()
    } else {
        console.error(err);
        error = new ApiError(500, "Internal Server Error"); // hide internals
    }

    const { statusCode, message, errors, data, success } = error;
    return { statusCode, message, errors, data, success };
}