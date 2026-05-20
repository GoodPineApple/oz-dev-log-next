import { NextRequest } from "next/server";
import {
  buildClearRefreshTokenCookie,
  getRefreshTokenFromRequest,
  revokeRefreshToken,
} from "@/lib/auth";
import { errorResponse } from "@/lib/errors";

/**
 * @swagger
 * /api/auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: 로그아웃
 *     description: Redis에서 refresh token을 삭제하고 쿠키를 제거한다.
 *     responses:
 *       200:
 *         description: 로그아웃 성공
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok: { type: boolean }
 */
export async function POST(req: NextRequest) {
  try {
    const refreshToken = getRefreshTokenFromRequest(req);
    if (refreshToken) {
      await revokeRefreshToken(refreshToken);
    }

    const res = Response.json({ ok: true });
    res.headers.append("Set-Cookie", buildClearRefreshTokenCookie());
    return res;
  } catch (err) {
    return errorResponse(err);
  }
}
