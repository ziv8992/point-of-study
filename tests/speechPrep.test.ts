import { test } from "node:test";
import assert from "node:assert/strict";
import { num } from "../supabase/functions/_shared/hebrewNumbers";
import { prepareSentence, prepareForSpeech, tokenize } from "../supabase/functions/_shared/speechPrep";
import { splitLongScenes } from "../supabase/functions/_shared/pipeline";

const spoken = (s: string) => prepareSentence(s).breaths.map((b) => b.text).join(" | ");

test("Hebrew numbers with gender", () => {
  assert.equal(num(25, "m"), "עשרים וחמישה");
  assert.equal(num(25, "f"), "עשרים וחמש");
  assert.equal(num(12, "f"), "שתים עשרה");
  assert.equal(num(2250, "f"), "אלפיים מאתיים וחמישים");
  assert.equal(num(40320, "f"), "ארבעים אלף שלוש מאות ועשרים");
  assert.equal(num(512, "f"), "חמש מאות ושתים עשרה");
  assert.equal(num(1974, "f"), "אלף תשע מאות שבעים וארבע");
});

test("percent, shekels and noun gender", () => {
  assert.equal(spoken("העריכו 25% מהמדינות."), "העריכו עשרים וחמישה אחוז מהמדינות.");
  assert.equal(spoken("זה עלה 30₪."), "זה עלה שלושים שקלים.");
  assert.equal(spoken("נולדים 45 תינוקות ביום."), "נולדים ארבעים וחמישה תינוקות ביום.");
  assert.equal(spoken("יצא עץ 5 פעמים."), "יצא עץ חמש פעמים.");
  assert.equal(spoken("ראיתי 2 ילדים ו-2 פעמים."), "ראיתי שני ילדים ושתי פעמים.");
});

test("prefixes, ranges, multiplication, decimals", () => {
  assert.equal(spoken("דירה ב-2,600."), "דירה באלפיים ושש מאות.");
  assert.equal(spoken("עמודים 1124-1128."), "עמודים אלף מאה עשרים וארבע עד אלף מאה עשרים ושמונה.");
  assert.equal(spoken("תרגיל 8×7×6."), "תרגיל שמונה כפול שבע כפול שש.");
  assert.equal(spoken("חיכיתי 3.5 שעות."), "חיכיתי שלוש נקודה חמש שעות.");
});

test("English terms, emoji, hashtags and page refs", () => {
  assert.equal(spoken("זו הטיית עיגון (Anchoring Bias) 😅 #POV"), "זו הטיית עיגון");
  assert.equal(spoken("כך כתוב במאמר (p. 1128)."), "כך כתוב במאמר עמוד אלף מאה עשרים ושמונה.");
  assert.equal(spoken("המחקר של Tversky ו-Kahneman."), "המחקר של טְבֶרְסְקִי וכָּהֲנֶמָן.");
  assert.equal(spoken("הצביעו באו״ם."), "הצביעו בָּאוּ״ם.");
});

test("long sentences split into breaths at a clause boundary", () => {
  const p = prepareSentence("יצא עץ חמש פעמים ברצף, והייתי בטוחה שעכשיו חייב לצאת פלי, אבל למטבע אין זיכרון.");
  assert.ok(p.breaths.length >= 2);
  assert.match(p.breaths[0].text, /\.$/);
});

test("karaoke alignment: silent tokens share the previous word index", () => {
  const t = tokenize("זו הטיית עיגון (Anchoring Bias) עכשיו");
  assert.deepEqual(t.map((x) => x.wordIndex), [0, 1, 2, 2, 3]);
  assert.equal(t[3].spoken, false);
  const b = prepareSentence("העריכו 25% מהמדינות").breaths[0];
  // "25%" is one displayed word spoken as three words
  assert.deepEqual(b.words.map((w) => w.wordIndex), [0, 1, 2]);
  assert.equal(b.text.slice(b.words[1].offset, b.words[1].offset + b.words[1].length), "עשרים וחמישה אחוז");
});

test("prepareForSpeech handles a whole script", () => {
  assert.equal(prepareForSpeech("היי! זה עלה 9 שקלים."), "היי! זה עלה תשעה שקלים.");
});

test("long AI scene sentences are split at a comma", () => {
  const out = splitLongScenes([
    { sentence_he: "מי שקיבל מהגלגל עשר העריך בממוצע עשרים וחמישה אחוז, ומי שקיבל שישים וחמש העריך ארבעים וחמישה אחוז בערך.", scene_type: "face" },
  ]);
  assert.equal(out.length, 2);
  assert.match(out[0].sentence_he, /\.$/);
});
