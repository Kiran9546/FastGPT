import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { config } from "../configs/env.js";

export const signToken = (user) =>
  jwt.sign({ id: user._id.toString(), v: user.tokenVersion ?? 0 }, config.jwtSecret, {
    algorithm: "HS256",
    expiresIn: config.jwtExpiresIn,
  });

const unauthorized = (res, message = "Please sign in again") =>
  res.status(401).json({ success: false, message });

/*
 * Identity always comes from the verified token, never from anything the
 * client puts in the body or query.
 */
export const protect = async (req, res, next) => {
  const header = req.headers.authorization || "";

  // Accept both "Bearer <token>" and a bare token (older clients).
  const token = header.startsWith("Bearer ")
    ? header.slice(7).trim()
    : header.trim();

  if (!token || token.length > 2048) return unauthorized(res);

  let decoded;
  try {
    // Pinning the algorithm rules out "alg: none" and key-confusion tricks.
    decoded = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
  } catch {
    return unauthorized(res);
  }

  try {
    if (typeof decoded?.id !== "string" || !/^[a-f\d]{24}$/i.test(decoded.id)) {
      return unauthorized(res);
    }

    // The password hash never leaves the database layer.
    const user = await User.findById(decoded.id).select("-password");
    if (!user) return unauthorized(res);

    // Tokens issued before "sign out everywhere" or a password change.
    if ((decoded.v ?? 0) !== (user.tokenVersion ?? 0)) {
      return unauthorized(res, "Your session has ended. Please sign in again.");
    }

    req.user = user;
    next();
  } catch (error) {
    console.error("Auth lookup failed:", error.message);
    res
      .status(503)
      .json({ success: false, message: "Service temporarily unavailable" });
  }
};
