export class ApiError extends Error {
    constructor(message, status = 500, errors) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.errors = errors;
    }
}

export class ValidationError extends ApiError {
    constructor(message = "Validation failed", errors = []) {
        super(message, 400, errors);
        this.name = "ValidationError";
    }
}

export class AuthError extends ApiError {
    constructor(message = "Unauthorized") {
        super(message, 401);
        this.name = "AuthError";
    }
}

export class ForbiddenError extends ApiError {
    constructor(message = "Forbidden") {
        super(message, 403);
        this.name = "ForbiddenError";
    }
}

export class NotFoundError extends ApiError {
    constructor(message = "Not found") {
        super(message, 404);
        this.name = "NotFoundError";
    }
}
