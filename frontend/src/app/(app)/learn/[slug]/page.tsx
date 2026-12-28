import type { Metadata } from "next";
import CoursePlayer from "@/components/app/CoursePlayer";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return { title: `Learn · ${slug.replace(/-/g, " ")}` };
}

export default async function LearnCoursePlayerPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const lessonId = Array.isArray(sp.lesson) ? sp.lesson[0] : sp.lesson;
  return <CoursePlayer slug={slug} initialLessonId={lessonId} />;
}
