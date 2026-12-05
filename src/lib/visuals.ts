// Single source of truth for how vlogs LOOK: persona appearance, scene presets, camera motion,
// and the prompts used to generate persona photos (see scripts/visual-prompts.ts).
//
// Style target: a real student filming a candid smartphone vlog — handheld, eye-level, natural light,
// authentic Israeli settings. Never cartoon, 3D, stock-photo or corporate-explainer looks.

import type { CharacterId, SceneType } from "./types";

/** Fixed physical description per persona. Keep it identical in every prompt for visual consistency. */
export const PERSONA_LOOKS: Record<CharacterId, string> = {
  noa: "24-year-old Israeli woman, shoulder-length wavy dark-brown hair, light olive skin, small gold hoop earrings, oversized cream knit sweater",
  maya: "22-year-old Israeli woman, long dark curly hair, half pulled up, warm tan skin, light freckles, small nose stud and gold hoop earrings, purple hoodie",
  itay: "26-year-old Israeli man, short tousled dark hair, neatly trimmed short beard, thin round metal-frame glasses, plain navy crew-neck t-shirt",
  omer: "27-year-old Israeli man, buzz-cut dark hair, light stubble, tanned skin, navy-and-white horizontally striped t-shirt with no logo",
};

/** Camera motion preset (CSS class defined in globals.css). */
export type CameraMotion = "cam-selfie" | "cam-walk" | "cam-bus" | "cam-table";

export interface ScenePreset {
  label: string;
  /** Location + light, written for an image model. */
  setting: string;
  /** How the phone moves in this scene. */
  motion: CameraMotion;
  /** Remote location photo used only as a fallback background. */
  fallbackBackground: string;
}

export const SCENES: Record<SceneType, ScenePreset> = {
  face: {
    label: "למצלמה",
    setting: "talking straight to a phone held at arm's length in a small student bedroom, soft window light from the side",
    motion: "cam-selfie",
    fallbackBackground: "https://images.unsplash.com/photo-1497366216548-37526070297c?w=1000&q=70&auto=format&fit=crop",
  },
  cafe: {
    label: "בית קפה",
    setting: "sitting at a small table in a busy neighbourhood cafe in Tel Aviv, espresso cup and laptop, daylight through the front window",
    motion: "cam-table",
    fallbackBackground: "https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=1000&q=70&auto=format&fit=crop",
  },
  street: {
    label: "ברחוב",
    setting: "walking through an open-air market (shuk) with fruit stalls, vendors and shoppers, bright afternoon sun",
    motion: "cam-walk",
    fallbackBackground: "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=1000&q=70&auto=format&fit=crop",
  },
  kitchen: {
    label: "במטבח",
    setting: "in a cramped shared student-apartment kitchen, mismatched mugs and dishes in the sink, warm evening lamp light",
    motion: "cam-selfie",
    fallbackBackground: "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=1000&q=70&auto=format&fit=crop",
  },
  campus: {
    label: "בקמפוס",
    setting: "walking on a sunny Israeli university campus with concrete buildings, palm trees and students on the lawn",
    motion: "cam-walk",
    fallbackBackground: "https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1000&q=70&auto=format&fit=crop",
  },
  bus: {
    label: "באוטובוס",
    setting: "seated by the window of a city bus, other passengers softly out of focus, daylight moving across the face",
    motion: "cam-bus",
    fallbackBackground: "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=1000&q=70&auto=format&fit=crop",
  },
};

/**
 * Scene photos that exist in /public/characters/{id}/{scene}.jpg. A scene that isn't listed is shown with the
 * persona's face photo (a "talking to camera" frame), with selfie camera motion and no location tag.
 */
export const PERSONA_PHOTOS: Record<CharacterId, SceneType[]> = {
  noa: ["face"],
  maya: ["face"],
  itay: ["face"],
  omer: ["face"],
};

/** The scene a frame is actually shown as: the planned scene if its photo or video exists, else "face". */
export function shownScene(character: CharacterId, scene: SceneType): SceneType {
  return PERSONA_PHOTOS[character]?.includes(scene) || PERSONA_VIDEOS[character]?.includes(scene) ? scene : "face";
}

/**
 * Talking-loop videos that exist in /public/characters/{id}/{scene}.mp4 (muted, looped, 5-8s).
 * Listed here instead of probed so the player never requests files that aren't there.
 * A persona's "face" video is also used for scenes that have no photo of their own.
 */
export const PERSONA_VIDEOS: Record<CharacterId, SceneType[]> = { noa: [], maya: [], itay: [], omer: [] };

/** Image-to-video prompt for a persona's talking loop (attach public/characters/{id}/face.jpg as the start frame). */
export function buildTalkingVideoPrompt(character: CharacterId): string {
  return [
    "Animate this exact photo into a realistic 8-second vertical 9:16 smartphone selfie vlog clip.",
    `The same person (${PERSONA_LOOKS[character]}) keeps talking to the camera in a relaxed, friendly way, as if explaining something to a friend: natural lip and jaw movement, blinking, small head tilts and nods, light hand gesture at the edge of the frame.`,
    "Camera: handheld phone at arm's length with subtle natural sway, no cuts, no zoom. Keep the same room, outfit, lighting and colours as the photo.",
    "Make the last frame match the first frame closely so the clip loops seamlessly.",
    "Realistic, not cinematic. No text, no captions, no subtitles, no logos, no music, no other people, no face or identity change.",
  ].join("\n");
}

export const VLOG_STYLE =
  "Candid smartphone vlog frame, vertical 9:16, handheld at eye level, front camera with slight wide-angle distortion, " +
  "natural available light only, realistic skin texture with pores and small imperfections, shallow depth of field, " +
  "slight motion blur, true-to-life colours, unposed mid-sentence expression, authentic everyday clothes.";

export const VLOG_NEGATIVE =
  "cartoon, illustration, anime, 3D render, CGI, plastic or airbrushed skin, studio lighting, stock-photo pose, corporate, " +
  "explainer-video style, infographic, text, captions, watermark, logo, extra fingers, distorted face";

/** Fixed seed per persona so regenerated frames stay recognisably the same person. */
export const PERSONA_SEEDS: Record<CharacterId, number> = { noa: 3007, maya: 4007, itay: 4017, omer: 4027 };

export interface FramePrompt {
  prompt: string;
  negative: string;
  aspectRatio: "9:16";
  seed: number;
  /** Persona portrait to pass as an identity reference (generate face.jpg first). */
  referenceImage: string | null;
  /** Where the generated image goes (the player loads it from here). */
  outputPath: string;
}

export function buildFramePrompt(character: CharacterId, scene: SceneType): FramePrompt {
  const s = SCENES[scene];
  return {
    prompt: [
      VLOG_STYLE,
      `Subject (keep identical in every frame): ${PERSONA_LOOKS[character]}.`,
      `Scene: ${s.setting}.`,
      "Action: mid-sentence, talking to the camera, natural relaxed expression.",
    ].join("\n"),
    negative: VLOG_NEGATIVE,
    aspectRatio: "9:16",
    seed: PERSONA_SEEDS[character],
    referenceImage: scene === "face" ? null : `public/characters/${character}/face.jpg`,
    outputPath: `public/characters/${character}/${scene}.jpg`,
  };
}
