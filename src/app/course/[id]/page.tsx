"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useApp } from "@/components/Providers";
import { CoursePlayer } from "@/components/CoursePlayer";
import { getCourse } from "@/lib/repo";
import type { Course } from "@/lib/types";

export default function CoursePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading } = useApp();
  const [course, setCourse] = useState<Course | null | undefined>(undefined);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(id === "demo" ? "/share/demo" : "/");
      return;
    }
    getCourse(user, id)
      .then(setCourse)
      .catch(() => setCourse(null));
  }, [id, user, loading, router]);

  if (course === undefined)
    return (
      <div className="grid h-dvh place-items-center">
        <Loader2 className="animate-spin text-pink" size={36} />
      </div>
    );
  if (course === null)
    return (
      <div className="grid h-dvh place-items-center p-6 text-center">
        <div>
          <div className="mb-2 text-5xl">🤷</div>
          <h1 className="font-display text-2xl font-extrabold">הקורס לא נמצא</h1>
          <Link href="/dashboard" className="mt-4 inline-block rounded-xl bg-pink px-6 py-3 font-bold text-white">
            חזרה לבית
          </Link>
        </div>
      </div>
    );
  return <CoursePlayer initialCourse={course} />;
}
