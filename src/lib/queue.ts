import { Queue } from "bullmq";
import { getRedisUrl } from "@/lib/redis";

const connection = { url: getRedisUrl() };

export const EMAIL_QUEUE_NAME = "email-notifications";

export type WelcomeEmailJob = {
  type: "welcome";
  userId: string;
  email: string;
  nickname: string;
};

export type NewPostEmailJob = {
  type: "new-post";
  authorId: string;
  logId: number;
  title: string;
};

export type EmailJobData = WelcomeEmailJob | NewPostEmailJob;

let emailQueueInstance: Queue<EmailJobData> | null = null;

export function getEmailQueue(): Queue<EmailJobData> {
  if (!emailQueueInstance) {
    emailQueueInstance = new Queue<EmailJobData>(EMAIL_QUEUE_NAME, { connection });
  }
  return emailQueueInstance;
}
