import { NextRequest } from "next/server";
import {
  buildClearRefreshTokenCookie,
  buildRefreshTokenCookie,
  createAuthSession,
  getRefreshTokenFromRequest,
  revokeRefreshToken,
  verifyRefreshToken,
} from "@/lib/auth";
import { HttpError, errorResponse } from "@/lib/errors";

/**
 * @swagger
 * /api/auth/refresh:
 *   post:
 *     tags: [Auth]
 *     summary: Access Token 재발급
 *     description: HttpOnly 쿠키의 refresh token으로 새 access token을 발급한다. (Redis에 저장된 refresh token 검증)
 *     responses:
 *       200:
 *         description: 재발급 성공
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 accessToken: { type: string }
 *       401:
 *         description: 유효하지 않은 refresh token
 */
export async function POST(req: NextRequest) {
  try {
    const refreshToken = getRefreshTokenFromRequest(req);
    if (!refreshToken) {
      throw new HttpError(401, "INVALID_REFRESH", "refresh token이 없습니다.");
    }

    const userId = await verifyRefreshToken(refreshToken);
    if (!userId) {
      throw new HttpError(401, "INVALID_REFRESH", "유효하지 않거나 만료된 refresh token입니다.");
    }

    await revokeRefreshToken(refreshToken);
    const session = await createAuthSession(userId);

    const res = Response.json({ accessToken: session.accessToken });
    res.headers.append("Set-Cookie", buildRefreshTokenCookie(session.refreshToken));
    return res;
  } catch (err) {
    const res = errorResponse(err);
    if (res.status === 401) {
      res.headers.append("Set-Cookie", buildClearRefreshTokenCookie());
    }
    return res;
  }
}
