import { NextFunction, Request, Response } from "express";
import { UserRole } from "@repo/types";
import { authenticateRequest } from "@repo/types/jwt";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      userRole?: UserRole;
    }
  }
}

function createAuthMiddleware(requireAdmin: boolean) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = authenticateRequest(req.headers, requireAdmin);
    if (!result.ok) {
      return res.status(result.status).json({ message: result.message });
    }
    req.userId = result.payload.userId;
    req.userRole = result.payload.role;
    return next();
  };
}

export const shouldBeUser = createAuthMiddleware(false);
export const shouldBeAdmin = createAuthMiddleware(true);
