"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { CoursePlayer } from "@/components/CoursePlayer";
import { getPublicCourse } from "@/lib/repo";
import type { Course } from "@/lib/types";

export default function SharePage() {
  const { id } = useParams<{ id: string }>();
  const [course, setCourse] = useState<Course | null | undefined>(undefined);
  useEffect(() => {
    getPublicCourse(id)
      .then(setCourse)
      .catch(() => setCourse(null));
  }, [id]);
  if (course === undefined)
    return (
      <div className="grid h-dvh place-items-center">
        <Loader2 className="animate-spin text-pink" size={36} />
      </div>
    );
  if (!course)
    return (
      <div className="grid h-dvh place-items-center p-6 text-center">
        <div>
          <div className="mb-2 text-5xl">🔒</div>
          <h1 className="font-display text-2xl font-extrabold">הקורס הזה לא משותף (או לא קיים)</h1>
          <Link href="/" className="mt-4 inline-block rounded-xl bg-pink px-6 py-3 font-bold text-white">
            ל-Point of Study
          </Link>
        </div>
      </div>
    );
  return <CoursePlayer initialCourse={course} readOnly />;
}
