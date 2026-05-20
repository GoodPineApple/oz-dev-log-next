import jwt from "jsonwebtoken";
import { NextRequest } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { redis } from "@/lib/redis";

const JWT_SECRET = process.env.JWT_SECRET ?? "fallback-secret";
const JWT_EXPIRES_IN = "15m";

const REFRESH_PREFIX = "refresh:";
const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;
export const REFRESH_COOKIE_NAME = "refreshToken";

export type JwtPayload = {
  sub: string;
  iat: number;
  exp: number;
};

export function signToken(userId: string): string {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, JWT_SECRET) as JwtPayload;
}

export async function generateRefreshToken(userId: string): Promise<string> {
  const token = uuidv4();
  await redis.set(`${REFRESH_PREFIX}${token}`, userId, "EX", REFRESH_TTL_SECONDS);
  return token;
}

export async function verifyRefreshToken(token: string): Promise<string | null> {
  const userId = await redis.get(`${REFRESH_PREFIX}${token}`);
  return userId;
}

export async function revokeRefreshToken(token: string): Promise<void> {
  await redis.del(`${REFRESH_PREFIX}${token}`);
}

export function getRefreshTokenFromRequest(req: NextRequest): string | null {
  return req.cookies.get(REFRESH_COOKIE_NAME)?.value ?? null;
}

export function buildRefreshTokenCookie(refreshToken: string): string {
  return `${REFRESH_COOKIE_NAME}=${refreshToken}; HttpOnly; Path=/api/auth; SameSite=Strict; Max-Age=${REFRESH_TTL_SECONDS}${
    process.env.NODE_ENV === "production" ? "; Secure" : ""
  }`;
}

export function buildClearRefreshTokenCookie(): string {
  return `${REFRESH_COOKIE_NAME}=; HttpOnly; Path=/api/auth; SameSite=Strict; Max-Age=0${
    process.env.NODE_ENV === "production" ? "; Secure" : ""
  }`;
}

export function jsonWithRefreshCookie(
  body: unknown,
  refreshToken: string,
  init?: ResponseInit,
): Response {
  const res = Response.json(body, init);
  res.headers.append("Set-Cookie", buildRefreshTokenCookie(refreshToken));
  return res;
}

export async function createAuthSession(userId: string): Promise<{
  accessToken: string;
  refreshToken: string;
}> {
  const accessToken = signToken(userId);
  const refreshToken = await generateRefreshToken(userId);
  return { accessToken, refreshToken };
}

/**
 * Request 헤더에서 Bearer 토큰을 추출하고 검증하여 userId를 반환한다.
 * 실패 시 null.
 */
export function getUserIdFromRequest(req: NextRequest): string | null {
  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;
  try {
    const payload = verifyToken(header.slice(7));
    return payload.sub;
  } catch {
    return null;
  }
}

/**
 * 인증 필수 라우트에서 사용. 인증 실패 시 401 Response를 반환.
 */
export function requireAuth(req: NextRequest): string | Response {
  const userId = getUserIdFromRequest(req);
  if (!userId) {
    return Response.json(
      { error: { code: "UNAUTHORIZED", message: "인증이 필요합니다.", status: 401 } },
      { status: 401 },
    );
  }
  return userId;
}
