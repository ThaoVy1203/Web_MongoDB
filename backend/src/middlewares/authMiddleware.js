import { User } from "../models/userModel.js";
import { StatusCodes } from "http-status-codes";
import ApiError from "../utils/apiError.js";
import { jwtConfig } from "../config/jwt.js";

export const authMiddleware = async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(new ApiError(StatusCodes.UNAUTHORIZED, "Vui lòng đăng nhập để tiếp tục."));
  }

  const token = authHeader.split(" ")[1];
  let decoded;
  try {
    decoded = jwtConfig.verifyAccessToken(token);
    if (!decoded.sessionId || !decoded.userId) throw new Error();
  } catch {
    return next(new ApiError(StatusCodes.UNAUTHORIZED, "Phiên đăng nhập không hợp lệ hoặc đã hết hạn."));
  }
  try {
    const user = await User.findOne({ _id: decoded.userId, sessionId: decoded.sessionId, isActive: true }).lean();
    if (!user) return next(new ApiError(401, "Vui lòng đăng nhập lại."));
    req.user = { ...user, userId: decoded.userId, sessionId: decoded.sessionId };
    return next();
  } catch (err) { return next(err); }
};

export const optionalAuth = (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    try {
      req.user = jwtConfig.verifyAccessToken(authHeader.split(" ")[1]);
    } catch {
      req.user = null;
    }
  } else {
    req.user = null;
  }
  return next();
};

export const authorize = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new ApiError(StatusCodes.FORBIDDEN, "Bạn không có quyền truy cập chức năng này."));
  }
  return next();
};
