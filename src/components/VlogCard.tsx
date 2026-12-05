"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BadgeCheck, Bookmark, Heart, HelpCircle, Play, Share2, Volume2, VolumeX } from "lucide-react";
import { useApp } from "./Providers";
import { Karaoke } from "./Karaoke";
import { SmartImage } from "./SmartImage";
import { CHARACTERS, frameSources, SCENE_BACKGROUNDS, SCENE_LABELS } from "@/lib/characters";
import { VlogSpeaker } from "@/lib/tts";
import { PERSONA_VIDEOS, SCENES, shownScene } from "@/lib/visuals";
import type { Vlog } from "@/lib/types";

interface Props {
  vlog: Vlog;
  active: boolean;
  onEnded: () => void;
  onLike: (v: boolean) => void;
  onSave: (v: boolean) => void;
  onShare: () => void;
  onConfused: () => void;
  onQuote: () => void;
}

/** Talking loop for a frame: the scene's own video, else the persona's "face" video when the scene has no photo. */
function sceneVideo(vlog: Vlog, scene: Vlog["scenes"][number]["scene_type"]): string | null {
  return PERSONA_VIDEOS[vlog.character_id]?.includes(scene) ? `/characters/${vlog.character_id}/${scene}.mp4` : null;
}

/** Muted looping clip that pauses with the player; reports failure so the frame falls back to photos. */
function LoopVideo({ src, playing, onFail }: { src: string; playing: boolean; onFail: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (playing) v.play().catch(() => {});
    else v.pause();
  }, [playing, src]);
  return (
    <video
      ref={ref}
      src={src}
      className="absolute inset-0 h-full w-full object-cover"
      muted
      loop
      playsInline
      preload="auto"
      onError={onFail}
      aria-hidden
    />
  );
}

/**
 * One frame. Scenes without their own photo/video are shown as the persona's face frame (see shownScene).
 * Best source first: talking video → photo → scene background + remote portrait composite.
 */
function SceneFrame({ vlog, idx, playing }: { vlog: Vlog; idx: number; playing: boolean }) {
  const scene = shownScene(vlog.character_id, vlog.scenes[idx]?.scene_type ?? "face");
  const ch = CHARACTERS[vlog.character_id];
  const [composite, setComposite] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const video = videoFailed ? null : sceneVideo(vlog, scene);
  // alternate the slow push-in direction so consecutive frames don't feel identical
  const direction = idx % 2 === 0 ? "origin-top-right" : "origin-bottom-left";
  return (
    <motion.div
      key={`${vlog.id}-${idx}`}
      className="absolute inset-0"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6 }}
    >
      <div className={`absolute inset-0 ${video ? "" : `animate-pushin ${direction}`}`}>
        {video ? (
          <LoopVideo src={video} playing={playing} onFail={() => setVideoFailed(true)} />
        ) : !composite ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/characters/${vlog.character_id}/${scene}.jpg`}
            alt=""
            className="h-full w-full object-cover"
            onError={() => setComposite(true)}
            draggable={false}
          />
        ) : (
          <>
            <SmartImage srcs={[`/scenes/${scene}.jpg`, SCENE_BACKGROUNDS[scene]]} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover blur-[2px]" />
            <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${ch.color}33, transparent 40%)` }} />
            <SmartImage
              srcs={frameSources(vlog.character_id, "face").slice(1)}
              alt={ch.name}
              className={`portrait-mask absolute inset-x-0 bottom-0 h-[82%] w-full object-cover ${scene === "face" ? "h-full" : ""}`}
            />
          </>
        )}
      </div>
    </motion.div>
  );
}

export function VlogCard({ vlog, active, onEnded, onLike, onSave, onShare, onConfused, onQuote }: Props) {
  const { profile, audioUnlocked, setAudioUnlocked, muted, setMuted } = useApp();
  const ch = CHARACTERS[vlog.character_id];
  const speaker = useRef<VlogSpeaker | null>(null);
  const [sIdx, setSIdx] = useState(0);
  const [wIdx, setWIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [burst, setBurst] = useState(0);
  const [ended, setEnded] = useState(false);
  const sentences = useMemo(() => vlog.scenes.map((s) => s.sentence_he), [vlog.scenes]);
  const rate = profile?.playback_speed ?? 1;
  const endedRef = useRef(onEnded);
  endedRef.current = onEnded;

  const start = (from: number) => {
    if (!speaker.current) speaker.current = new VlogSpeaker();
    setPlaying(true);
    setEnded(false);
    speaker.current.play({
      sentences,
      characterId: vlog.character_id,
      rate,
      startAt: from,
      muted,
      onSentence: (i) => {
        setSIdx(i);
        setWIdx(0);
      },
      onWord: (_i, w) => setWIdx(w),
      onEnd: () => {
        setPlaying(false);
        setEnded(true);
        endedRef.current();
      },
    });
  };

  useEffect(() => {
    if (active && audioUnlocked) start(0);
    if (!active) {
      speaker.current?.stop();
      setPlaying(false);
      setSIdx(0);
      setWIdx(0);
      setEnded(false);
    }
    return () => speaker.current?.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, audioUnlocked, vlog.id]);

  // restart current sentence when speed / mute changes mid-play
  useEffect(() => {
    if (active && playing) start(sIdx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rate, muted]);

  const toggle = () => {
    if (!audioUnlocked) return;
    if (playing) {
      speaker.current?.stop();
      setPlaying(false);
    } else start(ended ? 0 : sIdx);
  };

  const like = () => {
    if (!vlog.is_liked) setBurst((b) => b + 1);
    onLike(!vlog.is_liked);
  };

  const progress = sentences.length ? (sIdx + (ended ? 1 : 0.5)) / sentences.length : 0;

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden bg-ink lg:rounded-[28px] lg:shadow-card"
      style={{ background: `radial-gradient(circle at 50% 30%, ${ch.color}, #111827 75%)` }}
      onDoubleClick={like}
    >
      {/* fallback initial (visible only if every image fails) */}
      <div className="absolute inset-0 grid place-items-center font-display text-[160px] font-black text-white/15">{ch.name[0]}</div>

      {/* camera layer: movement depends on where the sentence happens (walking, bus, selfie, table) */}
      <div className={`absolute -inset-[6%] ${SCENES[shownScene(vlog.character_id, vlog.scenes[sIdx]?.scene_type ?? "face")].motion}`}>
        <AnimatePresence mode="sync">
          <SceneFrame key={`${vlog.id}-${sIdx}`} vlog={vlog} idx={sIdx} playing={playing && active} />
        </AnimatePresence>
      </div>
      {/* phone-camera look: fine grain + soft vignette */}
      <div className="vlog-grain pointer-events-none absolute inset-0" />
      <div className="vlog-vignette pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/80" />

      {/* tap area */}
      <button className="absolute inset-0 z-[1]" onClick={toggle} aria-label={playing ? "השהיה" : "ניגון"} />

      {/* progress */}
      <div className="absolute inset-x-3 top-3 z-[2] flex gap-1" dir="rtl">
        {sentences.map((_, i) => (
          <div key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
            <div className="h-full bg-white transition-all duration-300" style={{ width: i < sIdx || (ended && i <= sIdx) ? "100%" : i === sIdx ? "50%" : "0%" }} />
          </div>
        ))}
      </div>

      {/* top overlays */}
      <div className="absolute inset-x-3 top-7 z-[2] flex flex-col items-start gap-2">
        <span className="rounded-full bg-white/95 px-3.5 py-1.5 text-sm font-extrabold text-ink shadow" dir="rtl">
          {vlog.pov_title}
        </span>
        {vlog.key_term_he && (
          <span className="rounded-full px-3 py-1 text-xs font-bold text-white shadow" style={{ background: ch.color }}>
            {vlog.key_term_he}
            {vlog.key_term_en && (
              <>
                {" "}(<bdi dir="ltr">{vlog.key_term_en}</bdi>)
              </>
            )}
          </span>
        )}
        <div className="flex gap-1.5">
          {vlog.is_remedial && <span className="rounded-full bg-cyan px-2.5 py-0.5 text-xs font-bold text-ink">חיזוק 💪</span>}
          {shownScene(vlog.character_id, vlog.scenes[sIdx]?.scene_type ?? "face") !== "face" && (
            <span className="rounded-full bg-black/40 px-2.5 py-0.5 text-xs text-white/90 backdrop-blur">📍 {SCENE_LABELS[vlog.scenes[sIdx]?.scene_type ?? "face"]}</span>
          )}
          <span className="rounded-full bg-black/40 px-2.5 py-0.5 text-[10px] text-white/70 backdrop-blur" title="הדמויות והתמונות נוצרו בבינה מלאכותית ואינן אנשים אמיתיים">
            דמות שנוצרה ב-AI
          </span>
        </div>
      </div>

      {/* paused indicator */}
      {audioUnlocked && !playing && (
        <div className="pointer-events-none absolute inset-0 z-[2] grid place-items-center">
          <div className="grid h-20 w-20 place-items-center rounded-full bg-black/40 text-white backdrop-blur">
            {ended ? <span className="text-sm font-bold">שוב ↻</span> : <Play size={36} />}
          </div>
        </div>
      )}

      {/* heart burst */}
      <AnimatePresence>
        {burst > 0 && (
          <motion.div
            key={burst}
            className="pointer-events-none absolute inset-0 z-[3] grid place-items-center"
            initial={{ opacity: 0, scale: 0.3 }}
            animate={{ opacity: [0, 1, 1, 0], scale: [0.3, 1.3, 1.1, 1.6] }}
            transition={{ duration: 0.9 }}
            onAnimationComplete={() => setBurst(0)}
          >
            <Heart size={130} className="fill-pink text-pink drop-shadow-2xl" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* right action bar */}
      <div className="absolute bottom-40 right-2.5 z-[4] flex flex-col items-center gap-4 text-white" dir="rtl">
        <div className="h-12 w-12 overflow-hidden rounded-full border-2" style={{ borderColor: ch.color, background: ch.color }}>
          <SmartImage srcs={[`/characters/${ch.id}/face.jpg`, ch.portraitUrl]} alt={ch.name} className="h-full w-full object-cover" />
        </div>
        <ActionBtn label={vlog.is_liked ? "אהבתי" : "לייק"} onClick={like}>
          <motion.span animate={vlog.is_liked ? { scale: [1, 1.35, 1] } : {}}>
            <Heart size={30} className={vlog.is_liked ? "fill-pink text-pink" : ""} />
          </motion.span>
        </ActionBtn>
        <ActionBtn label="לא הבנתי" onClick={onConfused}>
          <HelpCircle size={30} />
        </ActionBtn>
        <ActionBtn label={vlog.is_saved ? "נשמר" : "שמירה"} onClick={() => onSave(!vlog.is_saved)}>
          <Bookmark size={28} className={vlog.is_saved ? "fill-cyan text-cyan" : ""} />
        </ActionBtn>
        <ActionBtn label="שיתוף" onClick={onShare}>
          <Share2 size={28} />
        </ActionBtn>
        <ActionBtn label={muted ? "מושתק" : "סאונד"} onClick={() => setMuted(!muted)}>
          {muted ? <VolumeX size={26} /> : <Volume2 size={26} />}
        </ActionBtn>
      </div>

      {/* subtitles */}
      <div className="absolute inset-x-3 bottom-[168px] z-[2] pr-14">
        {audioUnlocked && sentences[sIdx] && <Karaoke sentence={sentences[sIdx]} wordIdx={wIdx} accent={vlog.character_id === "noa" || vlog.character_id === "maya" ? "#FF2D6F" : "#25D7E0"} />}
      </div>

      {/* bottom: quote + handle + hashtags */}
      <div className="absolute inset-x-3 bottom-4 z-[4] space-y-2 pr-14 text-white" dir="rtl">
        {vlog.quote_en && (
          <button onClick={onQuote} className="block w-full rounded-2xl bg-white/15 p-2.5 text-right backdrop-blur-md transition hover:bg-white/25">
            <div className="mb-1 flex items-center gap-2 text-[11px]">
              {vlog.quote_verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 font-bold text-white">
                  <BadgeCheck size={12} /> ✓ אומת במקור
                </span>
              )}
              <span className="font-semibold text-white/80" dir="ltr">
                p. {vlog.quote_page ?? "?"}
              </span>
            </div>
            <p dir="ltr" className="line-clamp-2 text-left text-[12.5px] italic leading-snug text-white/95">
              “{vlog.quote_en}”
            </p>
          </button>
        )}
        <div className="text-shadow">
          <span className="font-bold" dir="ltr">
            {ch.handle}
          </span>{" "}
          <span className="text-sm text-white/80">· {ch.name}</span>
        </div>
        <div className="flex flex-wrap gap-x-2 text-[13px] font-semibold text-white/90 text-shadow">
          {vlog.hashtags.map((h) => (
            <bdi key={h} dir={/[A-Za-z]/.test(h) ? "ltr" : "rtl"}>
              {h}
            </bdi>
          ))}
        </div>
      </div>

      {/* bottom progress line */}
      <div className="absolute inset-x-0 bottom-0 z-[4] h-1 bg-white/10">
        <div className="h-full transition-all duration-500" style={{ width: `${progress * 100}%`, background: ch.color }} />
      </div>

      {/* sound gate (browser autoplay rules) */}
      {active && !audioUnlocked && (
        <div className="absolute inset-0 z-[10] grid place-items-center bg-black/35 backdrop-blur-[2px]">
          <div className="flex flex-col items-center gap-3">
            <button
              onClick={() => {
                setMuted(false);
                setAudioUnlocked(true);
              }}
              className="rounded-full bg-pink px-7 py-4 font-display text-xl font-extrabold text-white shadow-glow transition hover:scale-105"
            >
              הפעילו סאונד 🔊
            </button>
            <button
              onClick={() => {
                setMuted(true);
                setAudioUnlocked(true);
              }}
              className="text-sm font-semibold text-white/85 underline"
            >
              צפייה בלי סאונד (רק כתוביות)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ActionBtn({ children, label, onClick }: { children: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="flex flex-col items-center gap-0.5 drop-shadow-lg transition active:scale-90"
      aria-label={label}
    >
      {children}
      <span className="text-[11px] font-bold">{label}</span>
    </button>
  );
}
