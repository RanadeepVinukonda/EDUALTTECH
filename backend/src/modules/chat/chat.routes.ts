import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { dispatchNotificationEvent } from "../../services/notifications.service.js";
import { requireAuth } from "../../middlewares/auth.js";
import { validate, body } from "../../middlewares/validate.js";
import { ApiError } from "../../utils/ApiError.js";
import { getCourseAccess } from "../../lib/course-access.js";
import type { Role } from "@prisma/client";

const router = Router();

// Conversation access: a member of the thread, or course staff (a mentor of the
// course can message any of its learners) - never an unrelated user or plain admin.
async function memberConversation(conversationId: string, user: { id: string; role: Role }) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: {
      course: { select: { id: true, slug: true, title: true, thumbnailUrl: true } },
      learner: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
      mentor: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
    },
  });
  if (!conversation) throw ApiError.notFound("Conversation not found");
  const isMember = conversation.learnerUserId === user.id || conversation.mentorUserId === user.id;
  if (!isMember) {
    const access = await getCourseAccess(conversation.courseId, user);
    if (!access.isStaff) throw ApiError.forbidden("Not a member of this conversation");
  }
  return conversation;
}

// Find-or-create the thread between a course's learner and their mentor.
// Both course staff (messaging a learner) and an active learner (messaging
// their assigned course mentor) can open the conversation cleanly.
router.post(
  "/conversations",
  requireAuth,
  validate({ body: z.object({ courseId: z.string().min(1), learnerUserId: z.string().min(1).optional() }) }),
  async (req, res) => {
    const { courseId, learnerUserId: requestedLearnerId } = body<{ courseId: string; learnerUserId?: string }>(req);

    const access = await getCourseAccess(courseId, req.user!);
    if (!access.canRead) throw ApiError.forbidden("You are not part of this course");

    const learnerUserId = access.isStaff ? requestedLearnerId : req.user!.id;
    if (!learnerUserId) throw ApiError.badRequest("learnerUserId is required");

    const participant = await prisma.courseParticipant.findUnique({
      where: { courseId_userId: { courseId, userId: learnerUserId } },
      select: { role: true, status: true, mentorUserId: true },
    });
    if (!participant || participant.role !== "LEARNER" || participant.status !== "ACTIVE") {
      throw ApiError.badRequest("That learner is not active in this course");
    }

    const mentorUserId = participant.mentorUserId ?? (access.isStaff ? req.user!.id : null);
    if (!mentorUserId) {
      throw ApiError.badRequest("No mentor is assigned to this course yet");
    }

    const conversation = await prisma.conversation.upsert({
      where: { courseId_learnerUserId: { courseId, learnerUserId } },
      update: {},
      create: { courseId, learnerUserId, mentorUserId },
      include: {
        course: { select: { id: true, slug: true, title: true, thumbnailUrl: true } },
        learner: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
        mentor: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
      },
    });

    res.status(201).json({ success: true, data: { conversation: { ...conversation, lastMessage: null, unreadCount: 0 } } });
  },
);

router.get("/conversations", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const conversations = await prisma.conversation.findMany({
    where: { OR: [{ learnerUserId: userId }, { mentorUserId: userId }] },
    orderBy: { createdAt: "desc" },
    include: {
      course: { select: { id: true, slug: true, title: true, thumbnailUrl: true } },
      learner: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
      mentor: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { body: true, createdAt: true, senderId: true },
      },
    },
  });

  // One grouped query instead of a count per conversation (N+1).
  const unreadRows = conversations.length === 0
    ? []
    : await prisma.conversationMessage.groupBy({
        by: ["conversationId"],
        where: {
          conversationId: { in: conversations.map((c) => c.id) },
          senderId: { not: userId },
          readAt: null,
        },
        _count: { _all: true },
      });
  const unreadByConversation = new Map(
    unreadRows.map((row) => [row.conversationId, row._count._all]),
  );

  const withMeta = conversations.map((c) => {
    const { messages, ...rest } = c;
    return {
      ...rest,
      lastMessage: messages[0] ?? null,
      unreadCount: unreadByConversation.get(c.id) ?? 0,
    };
  });

  res.json({ success: true, data: { conversations: withMeta } });
});

router.get("/conversations/:id/messages", requireAuth, validate({ query: z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
}) }), async (req, res) => {
  const conversation = await memberConversation(req.params.id, req.user!);
  const { cursor, limit } = req.query as unknown as { cursor?: string; limit: number };

  const messages = await prisma.conversationMessage.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: "desc" },
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: {
      sender: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
      lesson: { select: { id: true, title: true } },
      assignment: { select: { id: true, title: true } },
      project: { select: { id: true, title: true } },
    },
  });
  const hasMore = messages.length > limit;
  const page = hasMore ? messages.slice(0, limit) : messages;

  // Reading marks the counterpart's messages as read.
  await prisma.conversationMessage.updateMany({
    where: { conversationId: conversation.id, senderId: { not: req.user!.id }, readAt: null },
    data: { readAt: new Date() },
  });

  res.json({ success: true, data: { messages: page, hasMore, conversation } });
});

router.post(
  "/conversations/:id/messages",
  requireAuth,
  validate({
    body: z.object({
      body: z.string().trim().min(1).max(4000),
      lessonId: z.string().min(1).nullable().optional(),
      assignmentId: z.string().min(1).nullable().optional(),
      projectId: z.string().min(1).nullable().optional(),
      attachmentPath: z.string().max(400).nullable().optional(),
      attachmentName: z.string().max(200).nullable().optional(),
    }),
  }),
  async (req, res) => {
    const conversation = await memberConversation(req.params.id, req.user!);
    const { body: text, lessonId, assignmentId, projectId, attachmentPath, attachmentName } = body<{
      body: string;
      lessonId?: string | null;
      assignmentId?: string | null;
      projectId?: string | null;
      attachmentPath?: string | null;
      attachmentName?: string | null;
    }>(req);

    const message = await prisma.conversationMessage.create({
      data: {
        conversationId: conversation.id,
        senderId: req.user!.id,
        body: text,
        lessonId: lessonId ?? null,
        assignmentId: assignmentId ?? null,
        projectId: projectId ?? null,
        attachmentPath: attachmentPath ?? null,
        attachmentName: attachmentName ?? null,
      },
      include: {
        sender: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
        lesson: { select: { id: true, title: true } },
        assignment: { select: { id: true, title: true } },
        project: { select: { id: true, title: true } },
      },
    });

    if (conversation.learnerUserId === req.user!.id && (lessonId || assignmentId || projectId || conversation.doubtStatus === "RESOLVED")) {
      await prisma.conversation.update({
        where: { id: conversation.id },
        data: { doubtStatus: "OPEN" },
      });
    }

    const counterpartId = conversation.learnerUserId === req.user!.id ? conversation.mentorUserId : conversation.learnerUserId;
    await dispatchNotificationEvent({
      eventType: "mentor.replied",
      recipients: [{ userId: counterpartId }],
      senderId: req.user!.id,
      courseId: conversation.courseId,
      title: "New message",
      body: text.slice(0, 140),
      actionUrl: `/dashboard/messages?conversation=${conversation.id}`,
      sendEmail: true,
    });

    res.status(201).json({ success: true, data: { message } });
  },
);

router.patch(
  "/conversations/:id/doubt-status",
  requireAuth,
  validate({ body: z.object({ doubtStatus: z.enum(["OPEN", "RESOLVED"]) }) }),
  async (req, res) => {
    const conversation = await memberConversation(req.params.id, req.user!);
    const { doubtStatus } = body<{ doubtStatus: "OPEN" | "RESOLVED" }>(req);
    const updated = await prisma.conversation.update({
      where: { id: conversation.id },
      data: { doubtStatus },
    });
    res.json({ success: true, data: { conversation: updated } });
  },
);

export default router;
