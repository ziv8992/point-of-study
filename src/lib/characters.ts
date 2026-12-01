import type { CharacterId, SceneType } from "./types";

export interface Character {
  id: CharacterId;
  name: string;
  handle: string;
  gender: "female" | "male";
  age: number;
  color: string;
  vibe: string;
  /** Realistic online portrait used when /public/characters/{id}/face.jpg is missing. */
  portraitUrl: string;
}

export const CHARACTERS: Record<CharacterId, Character> = {
  noa: {
    id: "noa",
    name: "נועה",
    handle: "@noa.studies",
    gender: "female",
    age: 24,
    color: "#FF2D6F",
    vibe: "חדה וקשורה לחיים",
    portraitUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=900&q=80&auto=format&fit=crop",
  },
  maya: {
    id: "maya",
    name: "מאיה",
    handle: "@maya.campus",
    gender: "female",
    age: 22,
    color: "#A855F7",
    vibe: "אנרגטית ומצחיקה",
    portraitUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=900&q=80&auto=format&fit=crop",
  },
  itay: {
    id: "itay",
    name: "איתי",
    handle: "@itay.notes",
    gender: "male",
    age: 26,
    color: "#25D7E0",
    vibe: "אנליטי ושנון",
    portraitUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=900&q=80&auto=format&fit=crop",
  },
  omer: {
    id: "omer",
    name: "עומר",
    handle: "@omer.bgu",
    gender: "male",
    age: 27,
    color: "#10B981",
    vibe: "מקורקע ופרקטי",
    portraitUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=900&q=80&auto=format&fit=crop",
  },
};

/** Realistic background photos for each scene (fallback when no per-character scene photo exists). */
export const SCENE_BACKGROUNDS: Record<SceneType, string> = {
  face: "https://images.unsplash.com/photo-1497366216548-37526070297c?w=1000&q=70&auto=format&fit=crop",
  cafe: "https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=1000&q=70&auto=format&fit=crop",
  street: "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=1000&q=70&auto=format&fit=crop",
  kitchen: "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=1000&q=70&auto=format&fit=crop",
  campus: "https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1000&q=70&auto=format&fit=crop",
  bus: "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=1000&q=70&auto=format&fit=crop",
};

export const SCENE_LABELS: Record<SceneType, string> = {
  face: "למצלמה",
  cafe: "בית קפה",
  street: "ברחוב",
  kitchen: "במטבח",
  campus: "בקמפוס",
  bus: "באוטובוס",
};

/**
 * Image fallback chain for a (character, scene) frame:
 * 1. /characters/{id}/{scene}.jpg  (your own realistic photo of the persona in that scene)
 * 2. /characters/{id}/face.jpg      (persona portrait)
 * 3. remote realistic portrait
 * The UI renders a gradient + initial underneath, so a frame is never "broken".
 */
export function frameSources(id: CharacterId, scene: SceneType): string[] {
  return [`/characters/${id}/${scene}.jpg`, `/characters/${id}/face.jpg`, CHARACTERS[id].portraitUrl];
}

export const CHAPTER_META: Record<string, { label: string; emoji: string; sub: string }> = {
  phenomenon: { label: "התופעה", emoji: "🔍", sub: "מה הבעיה או השאלה המחקרית" },
  theory: { label: "התיאוריה", emoji: "🧠", sub: "הרקע התיאורטי והמושגים המרכזיים" },
  method: { label: "תהליך המחקר", emoji: "🧪", sub: "איך בדקו" },
  findings: { label: "הממצאים", emoji: "📊", sub: "מה גילו בפועל" },
  implications: { label: "ההשלכות", emoji: "🌍", sub: "מה זה אומר בעולם האמיתי" },
};
