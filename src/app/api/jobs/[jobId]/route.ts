import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getEmailQueue } from "@/lib/queue";
import { HttpError, errorResponse } from "@/lib/errors";

/**
 * @swagger
 * /api/jobs/{jobId}:
 *   get:
 *     tags: [Jobs]
 *     summary: BullMQ 잡 상태 조회
 *     description: 이메일 알림 큐에 등록된 잡의 상태를 조회한다. (학습·시연용)
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: jobId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: 잡 상태
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:       { type: string }
 *                 name:     { type: string }
 *                 state:    { type: string }
 *                 data:     { type: object }
 *                 progress: { type: number }
 *                 failedReason: { type: string }
 *       404:
 *         description: 잡 없음
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> },
) {
  try {
    const result = requireAuth(req);
    if (result instanceof Response) return result;

    const { jobId } = await params;
    const job = await getEmailQueue().getJob(jobId);
    if (!job) {
      throw new HttpError(404, "NOT_FOUND", "해당 job을 찾을 수 없습니다.");
    }

    const state = await job.getState();

    return Response.json({
      id: job.id,
      name: job.name,
      state,
      data: job.data,
      progress: job.progress,
      failedReason: job.failedReason ?? null,
      finishedOn: job.finishedOn ?? null,
      processedOn: job.processedOn ?? null,
    });
  } catch (err) {
    return errorResponse(err);
  }
}
