"use client";
import { useRouter } from "next/navigation";
import { LogOut, Volume2 } from "lucide-react";
import { Modal } from "./Modal";
import { useApp } from "./Providers";
import { signOut } from "@/lib/session";
import { playSample, ttsSupported } from "@/lib/tts";

const SPEEDS = [0.75, 1, 1.25];

export function ProfilePanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, profile, patchProfile, refresh, toast } = useApp();
  const router = useRouter();
  const speed = profile?.playback_speed ?? 1;
  return (
    <Modal open={open} onClose={onClose} title="פרופיל והגדרות">
      <div className="mb-5 rounded-2xl bg-canvas p-4">
        <div className="text-sm text-ink-soft">מחובר/ת בתור</div>
        <div className="font-bold" dir="ltr" style={{ textAlign: "right" }}>
          {user?.isGuest ? "אורח/ת" : user?.email}
        </div>
      </div>
      <div className="mb-2 font-semibold">מהירות דיבור</div>
      <div className="mb-4 grid grid-cols-3 gap-2">
        {SPEEDS.map((s) => (
          <button
            key={s}
            onClick={() => patchProfile({ playback_speed: s })}
            className={`rounded-xl py-2.5 font-bold transition ${speed === s ? "bg-pink text-white shadow-glow" : "bg-canvas text-ink-soft"}`}
            dir="ltr"
          >
            {s}x
          </button>
        ))}
      </div>
      <button
        onClick={async () => {
          if (!ttsSupported()) return toast("הדפדפן לא תומך בהקראה", "err");
          const ok = await playSample(speed);
          if (!ok) toast("לא נמצא קול עברי בדפדפן — הכתוביות ימשיכו לעבוד. מומלץ Chrome/Edge.", "err");
        }}
        className="mb-6 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-cyan bg-cyan-soft py-3 font-bold"
      >
        <Volume2 size={18} /> השמעת דוגמה
      </button>
      <button
        onClick={async () => {
          await signOut();
          await refresh();
          router.push("/");
        }}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-ink py-3 font-bold text-white"
      >
        <LogOut size={18} /> התנתקות
      </button>
    </Modal>
  );
}
