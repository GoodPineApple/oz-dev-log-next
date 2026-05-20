import { Worker } from "bullmq";
import { EMAIL_QUEUE_NAME, type EmailJobData } from "@/lib/queue";
import { getRedisUrl } from "@/lib/redis";

const connection = { url: getRedisUrl() };

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const worker = new Worker<EmailJobData>(
  EMAIL_QUEUE_NAME,
  async (job) => {
    const data = job.data;

    if (data.type === "welcome") {
      await sleep(500);
      console.log(
        `[email-worker] 환영 이메일 발송 시뮬레이션 → ${data.email} (${data.nickname})`,
      );
      return { sent: true, template: "welcome" };
    }

    if (data.type === "new-post") {
      await sleep(500);
      console.log(
        `[email-worker] 새 일지 알림 시뮬레이션 → author=${data.authorId} logId=${data.logId} title="${data.title}"`,
      );
      return { sent: true, template: "new-post" };
    }

    throw new Error(
      `알 수 없는 이메일 잡 타입: ${(data as EmailJobData).type}`,
    );
  },
  { connection },
);

worker.on("completed", (job, result) => {
  console.log(`[email-worker] job ${job.id} completed`, result);
});

worker.on("failed", (job, err) => {
  console.error(`[email-worker] job ${job?.id} failed`, err.message);
});

console.log(
  `[email-worker] "${EMAIL_QUEUE_NAME}" 큐 대기 중… (Redis: ${getRedisUrl()})`,
);

process.on("SIGINT", async () => {
  await worker.close();
  process.exit(0);
});
