"use client";
import Link from "next/link";
import { Download, History, LayoutDashboard, UserRound } from "lucide-react";
import { Logo } from "./Logo";

export function TopNav({
  onProfile,
  onExport,
  extra,
}: {
  onProfile?: () => void;
  onExport?: () => void;
  extra?: React.ReactNode;
}) {
  return (
    <nav className="sticky top-0 z-40 border-b border-gray-100 bg-white/85 backdrop-blur no-print">
      <div className="mx-auto flex h-16 max-w-[1500px] items-center justify-between gap-3 px-4">
        <Logo href="/dashboard" />
        <div className="flex items-center gap-1 sm:gap-2">
          {extra}
          <Link href="/dashboard" className="nav-btn flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-ink-soft hover:bg-canvas">
            <LayoutDashboard size={18} /> <span className="hidden sm:inline">בית</span>
          </Link>
          <Link href="/dashboard#history" className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-ink-soft hover:bg-canvas">
            <History size={18} /> <span className="hidden sm:inline">היסטוריה</span>
          </Link>
          {onExport && (
            <button onClick={onExport} className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-ink-soft hover:bg-canvas">
              <Download size={18} /> <span className="hidden sm:inline">ייצוא</span>
            </button>
          )}
          {onProfile && (
            <button onClick={onProfile} className="flex items-center gap-1.5 rounded-full bg-ink px-3 py-2 text-sm font-semibold text-white">
              <UserRound size={18} /> <span className="hidden sm:inline">פרופיל</span>
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}
