export class ApiResponse<T> {
    public readonly success: boolean;

    constructor(
        public readonly statusCode: number,
        public readonly data: T,
        public readonly message: string = "Success"
    ) {
        this.success = statusCode < 400;
    }

    toResponse(): Response {
        return Response.json(this, {
            status: this.statusCode
        });
    }
}