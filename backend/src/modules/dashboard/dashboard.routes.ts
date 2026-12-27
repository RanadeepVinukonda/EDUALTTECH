import { Router } from "express";
import { prisma } from "../../lib/prisma.js";
import { requireAuth } from "../../middlewares/auth.js";

const router = Router();

/** One payload per role - learner, mentor, admin. Frontend renders what it needs. */
router.get("/", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const now = new Date();

  const [learning, mentoring, unreadNotifications, unreadMessages, applications, rawConversations] = await Promise.all([
    prisma.courseParticipant.findMany({
      where: { userId, role: "LEARNER", status: "ACTIVE" },
      orderBy: { updatedAt: "desc" },
      include: {
        course: { select: { id: true, slug: true, title: true, thumbnailUrl: true, category: true, domain: true, tags: true, features: true } },
      },
    }),
    prisma.courseParticipant.findMany({
      where: { userId, role: "MENTOR", status: "ACTIVE" },
      orderBy: { updatedAt: "desc" },
      include: {
        course: {
          select: {
            id: true, slug: true, title: true, thumbnailUrl: true, category: true, domain: true, tags: true, features: true, status: true,
            _count: { select: { participants: { where: { role: "LEARNER", status: "ACTIVE", mentorUserId: userId } } } },
          },
        },
      },
    }),
    prisma.notification.count({ where: { recipientId: userId, readAt: null } }),
    prisma.conversationMessage.count({
      where: { readAt: null, senderId: { not: userId }, conversation: { OR: [{ learnerUserId: userId }, { mentorUserId: userId }] } },
    }),
    prisma.mentorApplication.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        status: true,
        createdAt: true,
        interviewUrl: true,
        interviewAt: true,
        course: { select: { id: true, slug: true, title: true } },
      },
    }),
    prisma.conversation.findMany({
      where: { OR: [{ learnerUserId: userId }, { mentorUserId: userId }] },
      orderBy: { createdAt: "desc" },
      take: 20,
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
    }),
  ]);

  const learningIds = learning.map((l) => l.courseId);
  const mentoringIds = mentoring.map((m) => m.courseId);
  const mentoringSet = new Set(mentoringIds);
  const courseIds = [...new Set([...learningIds, ...mentoringIds])];

  const [rawMeetings, announcements] = courseIds.length === 0
    ? [[], []]
    : await Promise.all([
        prisma.liveMeeting.findMany({
          where: {
            courseId: { in: courseIds },
            scheduledAt: { gte: now },
            OR: [
              { sessionKind: "COHORT_CLASS" },
              { learnerUserId: userId },
              ...(mentoringIds.length > 0 ? [{ courseId: { in: mentoringIds } }] : []),
            ],
          },
          orderBy: { scheduledAt: "asc" },
          take: 12,
          select: {
            id: true,
            title: true,
            scheduledAt: true,
            durationMin: true,
            meetingUrl: true,
            isLinkShared: true,
            sessionKind: true,
            learnerUserId: true,
            learner: { select: { id: true, firstName: true, lastName: true } },
            courseId: true,
            course: { select: { id: true, slug: true, title: true } },
          },
        }),
        prisma.courseAnnouncement.findMany({
          where: { courseId: { in: courseIds } },
          orderBy: { createdAt: "desc" },
          take: 12,
          include: {
            author: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
            course: { select: { id: true, slug: true, title: true } },
          },
        }),
      ]);

  const isAdmin = req.user!.role === "ADMIN";
  const upcomingMeetings = rawMeetings.map((m) => {
    const canSeeUrl = isAdmin || mentoringSet.has(m.courseId) || m.isLinkShared;
    return {
      ...m,
      meetingUrl: canSeeUrl ? m.meetingUrl : null,
    };
  });

  const oneOnOneSessions = upcomingMeetings.filter((m) => m.sessionKind === "ONE_ON_ONE");

  const mentorIds = [...new Set(learning.map((l) => l.mentorUserId).filter((id): id is string => !!id))];
  const mentorRows = mentorIds.length === 0
    ? []
    : await prisma.user.findMany({
        where: { id: { in: mentorIds } },
        select: { id: true, firstName: true, lastName: true, avatarUrl: true },
      });
  const mentorMap = new Map(mentorRows.map((m) => [m.id, m]));

  const convUnreadRows = rawConversations.length === 0
    ? []
    : await prisma.conversationMessage.groupBy({
        by: ["conversationId"],
        where: {
          conversationId: { in: rawConversations.map((c) => c.id) },
          senderId: { not: userId },
          readAt: null,
        },
        _count: { _all: true },
      });
  const convUnreadMap = new Map(convUnreadRows.map((r) => [r.conversationId, r._count._all]));
  const conversations = rawConversations.map(({ messages, ...c }) => ({
    ...c,
    lastMessage: messages[0] ?? null,
    unreadCount: convUnreadMap.get(c.id) ?? 0,
  }));
  const chattedMentorsCount = new Set(
    conversations.filter((c) => c.learnerUserId === userId).map((c) => c.mentorUserId),
  ).size;

  res.json({
    success: true,
    data: {
      role: req.user!.role,
      learning: learning.map((l) => ({ ...l, mentor: l.mentorUserId ? (mentorMap.get(l.mentorUserId) ?? null) : null })),
      mentoring,
      upcomingMeetings,
      oneOnOneSessions,
      announcements,
      conversations,
      chattedMentorsCount,
      unreadNotifications,
      unreadMessages,
      applications,
    },
  });
});

export default router;
