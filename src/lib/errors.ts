/** Generic not-found error. Used for both "missing" and "belongs to someone else" so callers can't enumerate. */
export class NotFoundError extends Error { constructor() { super("Not found"); this.name = "NotFoundError"; } }
export class ValidationError extends Error { constructor(msg: string) { super(msg); this.name = "ValidationError"; } }
export class AuthError extends Error { constructor(msg = "Invalid email or password") { super(msg); this.name = "AuthError"; } }
export class ForbiddenError extends Error { constructor(msg = "Forbidden") { super(msg); this.name = "ForbiddenError"; } }
export class RateLimitError extends Error { constructor(msg = "Too many attempts. Try again in a few minutes.") { super(msg); this.name = "RateLimitError"; } }
