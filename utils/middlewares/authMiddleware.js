import * as extractors from "../functions/extractServerInfo.js";
export default function authMiddleware(req, res, next) {
  const clientIp = extractors.extractIp(req.ip);

  if (clientIp === "127.0.0.1" || clientIp === "::1") {
    return next();
  }

  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const token = authHeader.split(" ")[1];

  if (token !== process.env.AUTH_KEY) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  next();
}
