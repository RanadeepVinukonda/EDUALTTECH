import { Router } from "express";
import { z } from "zod";
import { optionalAuth } from "../../middlewares/auth.js";
import { validate, body } from "../../middlewares/validate.js";
import { trackBusinessEvent } from "../../services/analytics.service.js";

const router = Router();

router.post(
  "/track",
  optionalAuth,
  validate({
    body: z.object({
      eventName: z.enum(["course_view", "mentor_view", "begin_checkout", "application_start", "poll_vote"]),
      courseId: z.string().min(1).max(60).optional(),
      mentorId: z.string().min(1).max(60).optional(),
      sessionHash: z.string().min(1).max(64).optional(),
      meta: z.record(z.string(), z.union([z.string().max(120), z.number(), z.boolean()])).optional(),
    }),
  }),
  async (req, res) => {
    const input = body<{
      eventName: "course_view" | "mentor_view" | "begin_checkout" | "application_start" | "poll_vote";
      courseId?: string;
      mentorId?: string;
      sessionHash?: string;
      meta?: Record<string, string | number | boolean>;
    }>(req);

    await trackBusinessEvent({
      ...input,
      userId: req.user?.id,
    });

    res.status(202).json({ success: true, data: { accepted: true } });
  },
);

export default router;
