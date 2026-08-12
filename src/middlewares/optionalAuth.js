import tokenService from "../services/tokenService.js";

export const optionalAuthenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (
    authHeader &&
    authHeader.startsWith("Bearer ")
  ) {
    try {
      const token = authHeader.split(" ")[1];

      const decoded = await tokenService.verifyAccessToken(token);

      if (decoded) {
        req.userId = decoded.userId;
      }
    } catch (err) {
      console.log("Optional auth failed:", err.message);
    }
  }

  next();
};