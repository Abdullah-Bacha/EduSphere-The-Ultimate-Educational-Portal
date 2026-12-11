import User from "#models/User.js";
import { verifyToken } from "#utils/jwt.js";
import { sanitizeUser } from "#utils/serializeUser.js";
import { AuthError, ForbiddenError } from "#utils/apiError.js";

// Reads the "token" cookie, verifies the JWT and attaches the user to req.user.
// Use on any route that needs a logged-in user.
export async function authenticate(req, res, next) {
    try {
        const token = req.cookies?.token;
        if (!token) throw new AuthError();

        const decoded = verifyToken(token);
        if (!decoded?.id) throw new AuthError();

        // select: false hides tokenVersion by default, so ask for it explicitly.
        const user = await User.findById(decoded.id).select("+tokenVersion");
        if (!user) throw new AuthError();
        // Tokens issued before the last logout carry an older version (old tokens have none, treated as 0).
        if ((decoded.tv ?? 0) !== (user.tokenVersion ?? 0)) throw new AuthError();

        req.user = sanitizeUser(user);
        next();
    } catch (error) {
        next(error);
    }
}

// Restricts a route to the given roles. Must run after authenticate.
export function authorize(...roles) {
    const allowed = roles.flat();
    return (req, res, next) => {
        if (!req.user) return next(new AuthError());
        if (!allowed.includes(req.user.role)) return next(new ForbiddenError());
        next();
    };
}
