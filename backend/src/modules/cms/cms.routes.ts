import { Router } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requireRole } from "../../middlewares/auth.js";
import { validate, body } from "../../middlewares/validate.js";
import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../lib/audit.js";
import { assertPublicImage, uploadPublic, removePublic, contentTypeFor } from "../../lib/storage.js";
import { fastCache } from "../../utils/cache.js";

const router = Router();

const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

/**
 * A title made only of punctuation slugifies to "", and two identical titles
 * collide. Neither may reach a unique column as-is.
 */
async function uniqueSlug(text: string, taken: (slug: string) => Promise<boolean>): Promise<string> {
  const base = slugify(text) || "item";
  if (!(await taken(base))) return base;
  for (let attempt = 1; attempt <= 4; attempt++) {
    const candidate = `${base}-${Date.now().toString(36)}${attempt > 1 ? `-${attempt}` : ""}`;
    if (!(await taken(candidate))) return candidate;
  }
  return `${base}-${randomUUID().slice(0, 8)}`;
}

// ── Public reads (anonymous visitors) ──────────────────────────────

router.get("/public/media", validate({ query: z.object({
  category: z.string().trim().max(60).optional(),
  kind: z.string().trim().max(30).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
}) }), async (req, res) => {
  res.setHeader("Cache-Control", "public, max-age=300, s-maxage=600, stale-while-revalidate=1200");
  const cacheKey = `cms:media:${JSON.stringify(req.query)}`;
  const cached = fastCache.get(cacheKey);
  if (cached) return res.json(cached);

  const { category, kind, limit } = req.query as unknown as { category?: string; kind?: string; limit: number };
  const assets = await prisma.mediaAsset.findMany({
    where: { ...(category ? { category } : {}), ...(kind ? { kind } : {}) },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  const payload = { success: true, data: { assets } };
  fastCache.set(cacheKey, payload, 300_000);
  res.json(payload);
});

router.get("/public/work", validate({ query: z.object({
  category: z.string().trim().max(60).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(24),
}) }), async (req, res) => {
  res.setHeader("Cache-Control", "public, max-age=300, s-maxage=600, stale-while-revalidate=1200");
  const cacheKey = `cms:work:${JSON.stringify(req.query)}`;
  const cached = fastCache.get(cacheKey);
  if (cached) return res.json(cached);

  const { category, limit } = req.query as unknown as { category?: string; limit: number };
  const items = await prisma.workItem.findMany({
    where: { isPublished: true, ...(category ? { category } : {}) },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: limit,
    include: { organization: { select: { id: true, slug: true, name: true, logoUrl: true } } },
  });
  const payload = { success: true, data: { items } };
  fastCache.set(cacheKey, payload, 300_000);
  res.json(payload);
});

router.get("/public/organizations", async (_req, res) => {
  res.setHeader("Cache-Control", "public, max-age=300, s-maxage=600, stale-while-revalidate=1200");
  const cacheKey = "cms:organizations";
  const cached = fastCache.get(cacheKey);
  if (cached) return res.json(cached);

  const items = await prisma.organization.findMany({
    where: { isPublished: true },
    orderBy: { name: "asc" },
    select: { id: true, slug: true, name: true, type: true, summary: true, logoUrl: true, websiteUrl: true },
  });
  const payload = { success: true, data: { items } };
  fastCache.set(cacheKey, payload, 300_000);
  res.json(payload);
});

router.get("/public/programs", async (_req, res) => {
  res.setHeader("Cache-Control", "public, max-age=300, s-maxage=600, stale-while-revalidate=1200");
  const cacheKey = "cms:programs";
  const cached = fastCache.get(cacheKey);
  if (cached) return res.json(cached);

  const items = await prisma.program.findMany({
    where: { isPublished: true },
    orderBy: { createdAt: "desc" },
    include: { organization: { select: { id: true, slug: true, name: true, logoUrl: true } } },
  });
  const payload = { success: true, data: { items } };
  fastCache.set(cacheKey, payload, 300_000);
  res.json(payload);
});

router.get("/public/team", async (_req, res) => {
  res.setHeader("Cache-Control", "public, max-age=300, s-maxage=600, stale-while-revalidate=1200");
  const cacheKey = "cms:team";
  const cached = fastCache.get(cacheKey);
  if (cached) return res.json(cached);

  const items = await prisma.teamMember.findMany({
    where: { isPublished: true },
    orderBy: { order: "asc" },
  });
  const payload = { success: true, data: { items } };
  fastCache.set(cacheKey, payload, 300_000);
  res.json(payload);
});

// ── Admin CRUD ─────────────────────────────────────────────────────

const admin = Router();
admin.use(requireAuth, requireRole("ADMIN"));

admin.use((req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS") {
    let invalidated = false;
    const clearCache = () => {
      if (invalidated) return;
      if (res.statusCode >= 200 && res.statusCode < 300) {
        invalidated = true;
        fastCache.deletePattern("cms:");
      }
    };
    res.once("finish", clearCache);
    res.once("close", clearCache);
  }
  next();
});

admin.get("/media", async (_req, res) => {
  const assets = await prisma.mediaAsset.findMany({ orderBy: { createdAt: "desc" } });
  res.json({ success: true, data: { assets } });
});

admin.post("/media", validate({ body: z.object({
  url: z.string().url(),
  kind: z.string().trim().max(30).default("image"),
  alt: z.string().trim().max(300).nullable().optional(),
  category: z.string().trim().max(60).nullable().optional(),
  position: z.string().trim().max(60).nullable().optional(),
}) }), async (req, res) => {
  const asset = await prisma.mediaAsset.create({ data: body<Record<string, unknown>>(req) as never });
  audit(req.user!.id, "media.created", "mediaAsset", asset.id);
  res.status(201).json({ success: true, data: { asset } });
});

const uploadBody = z.object({
  name: z.string().trim().min(1).max(200),
  type: z.string().regex(/^image\/[\w.+-]+$/),
  data: z.string().min(16),
  kind: z.string().trim().max(30).default("image"),
  alt: z.string().trim().max(300).nullable().optional(),
  category: z.string().trim().max(60).nullable().optional(),
});

admin.post("/media/upload", validate({ body: uploadBody }), async (req, res) => {
  const input = body<z.infer<typeof uploadBody>>(req);
  const bytes = Buffer.from(input.data, "base64");
  assertPublicImage(input.name, bytes);
  const url = await uploadPublic("cms", input.name, bytes, contentTypeFor(input.name));
  const asset = await prisma.mediaAsset.create({
    data: { url, kind: input.kind, alt: input.alt ?? null, category: input.category ?? null },
  }).catch(async (err: unknown) => {
    // The upload is already public; remove it if the metadata row is rejected.
    await removePublic(url).catch(() => undefined);
    throw err;
  });
  audit(req.user!.id, "media.uploaded", "mediaAsset", asset.id);
  res.status(201).json({ success: true, data: { asset } });
});

admin.patch("/media/:id", validate({ body: z.object({
  url: z.string().url().optional(),
  alt: z.string().trim().max(300).nullable().optional(),
  category: z.string().trim().max(60).nullable().optional(),
  position: z.string().trim().max(60).nullable().optional(),
}) }), async (req, res) => {
  const asset = await prisma.mediaAsset.update({ where: { id: req.params.id }, data: body<Record<string, unknown>>(req) as never });
  res.json({ success: true, data: { asset } });
});

admin.delete("/media/:id", async (req, res) => {
  await prisma.mediaAsset.delete({ where: { id: req.params.id } });
  audit(req.user!.id, "media.deleted", "mediaAsset", req.params.id);
  res.json({ success: true, data: { ok: true } });
});

const workBody = z.object({
  title: z.string().trim().min(2).max(160),
  summary: z.string().trim().min(2).max(600),
  body: z.string().trim().max(20_000).nullable().optional(),
  category: z.string().trim().max(80).default("Digital Solution"),
  coverUrl: z.string().url().nullable().optional(),
  mediaIds: z.array(z.string()).max(30).optional(),
  organizationId: z.string().nullable().optional(),
  isPublished: z.boolean().optional(),
});

const workPatchBody = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  summary: z.string().trim().min(2).max(600).optional(),
  body: z.string().trim().max(20_000).nullable().optional(),
  category: z.string().trim().max(80).optional(),
  coverUrl: z.string().url().nullable().optional(),
  mediaIds: z.array(z.string()).max(30).optional(),
  organizationId: z.string().nullable().optional(),
  isPublished: z.boolean().optional(),
});

admin.get("/work", async (_req, res) => {
  const items = await prisma.workItem.findMany({
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    include: { organization: { select: { id: true, slug: true, name: true } } },
  });
  res.json({ success: true, data: { items } });
});

admin.post("/work", validate({ body: workBody }), async (req, res) => {
  const input = body<z.infer<typeof workBody>>(req);
  const isPublished = input.isPublished ?? false;
  const slug = await uniqueSlug(input.title, async (candidate) =>
    Boolean(await prisma.workItem.findUnique({ where: { slug: candidate }, select: { id: true } })),
  );
  const item = await prisma.workItem.create({
    data: {
      ...input,
      mediaIds: input.mediaIds ?? [],
      slug,
      publishedAt: isPublished ? new Date() : null,
    },
  });
  audit(req.user!.id, "work.created", "workItem", item.id);
  res.status(201).json({ success: true, data: { item } });
});

admin.patch("/work/:id", validate({ body: workPatchBody }), async (req, res) => {
  const existing = await prisma.workItem.findUnique({ where: { id: req.params.id }, select: { isPublished: true, title: true } });
  if (!existing) throw ApiError.notFound("Work item not found");
  const input = body<Partial<z.infer<typeof workBody>>>(req);
  const nextSlug = input.title && input.title !== existing.title
    ? await uniqueSlug(input.title, async (candidate) =>
        Boolean(await prisma.workItem.findFirst({ where: { slug: candidate, id: { not: req.params.id } }, select: { id: true } })),
      )
    : undefined;

  const item = await prisma.workItem.update({
    where: { id: req.params.id },
    data: {
      ...input,
      ...(input.mediaIds ? { mediaIds: input.mediaIds } : {}),
      ...(nextSlug ? { slug: nextSlug } : {}),
      ...(input.isPublished !== undefined && input.isPublished !== existing.isPublished
        ? { publishedAt: input.isPublished ? new Date() : null }
        : {}),
    },
  });
  res.json({ success: true, data: { item } });
});

admin.delete("/work/:id", async (req, res) => {
  await prisma.workItem.delete({ where: { id: req.params.id } });
  audit(req.user!.id, "work.deleted", "workItem", req.params.id);
  res.json({ success: true, data: { ok: true } });
});

const orgBody = z.object({
  name: z.string().trim().min(2).max(160),
  type: z.enum(["SCHOOL", "PARTNER", "FRANCHISE", "NGO", "OTHER"]).default("SCHOOL"),
  summary: z.string().trim().max(600).nullable().optional(),
  description: z.string().trim().max(10_000).nullable().optional(),
  logoUrl: z.string().url().nullable().optional(),
  websiteUrl: z.string().url().nullable().optional(),
  contactEmail: z.string().trim().email().nullable().optional(),
  isPublished: z.boolean().optional(),
});

admin.get("/organizations", async (_req, res) => {
  const items = await prisma.organization.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { members: true, workItems: true, programs: true } } },
  });
  res.json({ success: true, data: { items } });
});

admin.post("/organizations", validate({ body: orgBody }), async (req, res) => {
  const input = body<z.infer<typeof orgBody>>(req);
  const slug = await uniqueSlug(input.name, async (candidate) =>
    Boolean(await prisma.organization.findUnique({ where: { slug: candidate }, select: { id: true } })),
  );
  const org = await prisma.organization.create({ data: { ...input, slug } });
  audit(req.user!.id, "org.created", "organization", org.id);
  res.status(201).json({ success: true, data: { organization: org } });
});

const orgPatchBody = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  type: z.enum(["SCHOOL", "PARTNER", "FRANCHISE", "NGO", "OTHER"]).optional(),
  summary: z.string().trim().max(600).nullable().optional(),
  description: z.string().trim().max(10_000).nullable().optional(),
  logoUrl: z.string().url().nullable().optional(),
  websiteUrl: z.string().url().nullable().optional(),
  contactEmail: z.string().trim().email().nullable().optional(),
  isPublished: z.boolean().optional(),
});

admin.patch("/organizations/:id", validate({ body: orgPatchBody }), async (req, res) => {
  const input = body<z.infer<typeof orgPatchBody>>(req);
  const slug = input.name
    ? await uniqueSlug(input.name, async (candidate) =>
        Boolean(await prisma.organization.findFirst({ where: { slug: candidate, id: { not: req.params.id } }, select: { id: true } })),
      )
    : undefined;
  const org = await prisma.organization.update({
    where: { id: req.params.id },
    data: { ...input, ...(slug ? { slug } : {}) },
  });
  res.json({ success: true, data: { organization: org } });
});

admin.delete("/organizations/:id", async (req, res) => {
  await prisma.organization.delete({ where: { id: req.params.id } });
  audit(req.user!.id, "org.deleted", "organization", req.params.id);
  res.json({ success: true, data: { ok: true } });
});

const programBody = z.object({
  title: z.string().trim().min(2).max(160),
  summary: z.string().trim().min(2).max(600),
  body: z.string().trim().max(20_000).nullable().optional(),
  pricePaise: z.number().int().min(0).nullable().optional(),
  coverUrl: z.string().url().nullable().optional(),
  organizationId: z.string().nullable().optional(),
  isPublished: z.boolean().optional(),
});

admin.get("/programs", async (_req, res) => {
  const items = await prisma.program.findMany({
    orderBy: { createdAt: "desc" },
    include: { organization: { select: { id: true, slug: true, name: true } } },
  });
  res.json({ success: true, data: { items } });
});

admin.post("/programs", validate({ body: programBody }), async (req, res) => {
  const input = body<z.infer<typeof programBody>>(req);
  const slug = await uniqueSlug(input.title, async (candidate) =>
    Boolean(await prisma.program.findUnique({ where: { slug: candidate }, select: { id: true } })),
  );
  const item = await prisma.program.create({ data: { ...input, slug } });
  audit(req.user!.id, "program.created", "program", item.id);
  res.status(201).json({ success: true, data: { item } });
});

admin.patch("/programs/:id", validate({ body: programBody.partial() }), async (req, res) => {
  const input = body<Partial<z.infer<typeof programBody>>>(req);
  const existing = await prisma.program.findUnique({ where: { id: req.params.id }, select: { title: true } });
  if (!existing) throw ApiError.notFound("Program not found");
  const slug = input.title && input.title !== existing.title
    ? await uniqueSlug(input.title, async (candidate) =>
        Boolean(await prisma.program.findFirst({ where: { slug: candidate, id: { not: req.params.id } }, select: { id: true } })),
      )
    : undefined;
  const item = await prisma.program.update({
    where: { id: req.params.id },
    data: { ...input, ...(slug ? { slug } : {}) },
  });
  res.json({ success: true, data: { item } });
});

admin.delete("/programs/:id", async (req, res) => {
  await prisma.program.delete({ where: { id: req.params.id } });
  audit(req.user!.id, "program.deleted", "program", req.params.id);
  res.json({ success: true, data: { ok: true } });
});

const teamBody = z.object({
  name: z.string().trim().min(2).max(120),
  title: z.string().trim().min(2).max(120),
  bio: z.string().trim().max(2000).nullable().optional(),
  avatarUrl: z.string().url().nullable().optional(),
  order: z.number().int().min(0).optional(),
  isPublished: z.boolean().optional(),
});

admin.get("/team", async (_req, res) => {
  const items = await prisma.teamMember.findMany({ orderBy: { order: "asc" } });
  res.json({ success: true, data: { items } });
});

admin.post("/team", validate({ body: teamBody }), async (req, res) => {
  const input = body<z.infer<typeof teamBody>>(req);
  const max = await prisma.teamMember.aggregate({ _max: { order: true } });
  const item = await prisma.teamMember.create({ data: { ...input, order: input.order ?? (max._max.order ?? -1) + 1 } });
  audit(req.user!.id, "team.created", "teamMember", item.id);
  res.status(201).json({ success: true, data: { item } });
});

admin.patch("/team/:id", validate({ body: teamBody.partial() }), async (req, res) => {
  const item = await prisma.teamMember.update({ where: { id: req.params.id }, data: body<Record<string, unknown>>(req) as never });
  res.json({ success: true, data: { item } });
});

admin.delete("/team/:id", async (req, res) => {
  await prisma.teamMember.delete({ where: { id: req.params.id } });
  audit(req.user!.id, "team.deleted", "teamMember", req.params.id);
  res.json({ success: true, data: { ok: true } });
});

router.use("/admin", admin);
export default router;
