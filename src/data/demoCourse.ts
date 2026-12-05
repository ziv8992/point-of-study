// Offline demo course — Tversky & Kahneman (1974), "Judgment under Uncertainty: Heuristics and Biases",
// Science 185(4157), pp. 1124–1131. Works 100% offline (no AI / network calls).
// pages_text holds short excerpts of the original article so quote verification + source modals work.

import type { Chapter, Course, GlossaryTerm, QuizQuestion, Vlog } from "@/lib/types";
import type { CharacterId, GeneratedQuestion, GeneratedRemediation, Scene, SceneType } from "@shared/types";

export const DEMO_COURSE_ID = "demo";

const PAGES = [
  {
    page: 1124,
    text: `Many decisions are based on beliefs concerning the likelihood of uncertain events such as the outcome of an election, the guilt of a defendant, or the future value of the dollar. This article shows that people rely on a limited number of heuristic principles which reduce the complex tasks of assessing probabilities and predicting values to simpler judgmental operations. In general, these heuristics are quite useful, but sometimes they lead to severe and systematic errors. The subjective assessment of probability resembles the subjective assessment of physical quantities such as distance or size. In answering such questions, people typically rely on the representativeness heuristic, in which probabilities are evaluated by the degree to which A is representative of B, that is, by the degree to which A resembles B. Steve is very shy and withdrawn, invariably helpful, but with little interest in people, or in the world of reality.`,
  },
  {
    page: 1125,
    text: `Subjects were shown brief personality descriptions of several individuals, allegedly sampled at random from a group of 100 professionals—engineers and lawyers. In one experimental condition, subjects were told that the group from which the descriptions had been drawn consisted of 70 engineers and 30 lawyers. When no specific evidence is given, prior probabilities are properly utilized; when worthless evidence is given, prior probabilities are ignored. A certain town is served by two hospitals. In the larger hospital about 45 babies are born each day, and in the smaller hospital about 15 babies are born each day. Chance is commonly viewed as a self-correcting process in which a deviation in one direction induces a deviation in the opposite direction to restore the equilibrium.`,
  },
  {
    page: 1126,
    text: `The unwarranted confidence which is produced by a good fit between the predicted outcome and the input information may be called the illusion of validity. This illusion persists even when the judge is aware of the factors that limit the accuracy of his predictions.`,
  },
  {
    page: 1127,
    text: `There are situations in which people assess the frequency of a class or the probability of an event by the ease with which instances or occurrences can be brought to mind. For example, one may assess the risk of heart attack among middle-aged people by recalling such occurrences among one's acquaintances. Suppose one samples a word (of three letters or more) at random from an English text. Is it more likely that the word starts with r or that r is the third letter?`,
  },
  {
    page: 1128,
    text: `In many situations, people make estimates by starting from an initial value that is adjusted to yield the final answer. That is, different starting points yield different estimates, which are biased toward the initial values. We call this phenomenon anchoring. The median estimates of the percentage of African countries in the United Nations were 25 and 45 for groups that received 10 and 65, respectively, as starting points. The median estimate for the ascending sequence was 512, while the median estimate for the descending sequence was 2,250. The correct answer is 40,320.`,
  },
  {
    page: 1130,
    text: `The reliance on heuristics and the prevalence of biases are not restricted to laymen. Experienced researchers are also prone to the same biases when they think intuitively.`,
  },
  {
    page: 1131,
    text: `This article described three heuristics that are employed in making judgments under uncertainty. These heuristics are highly economical and usually effective, but they lead to systematic and predictable errors. A better understanding of these heuristics and of the biases to which they lead could improve judgments and decisions in situations of uncertainty.`,
  },
];

const para = (page: number) => PAGES.find((p) => p.page === page)!.text;

type V = {
  c: CharacterId;
  pov: string;
  he: string;
  en: string;
  q: string;
  p: number;
  s: [string, SceneType][];
  tags: string[];
};

const vlog = (chId: string, i: number, v: V, remedial = false): Vlog => ({
  id: `${chId}-v${i}${remedial ? "r" : ""}`,
  chapter_id: chId,
  order_index: i,
  character_id: v.c,
  pov_title: v.pov,
  script_he: v.s.map((x) => x[0]).join(" "),
  key_term_he: v.he,
  key_term_en: v.en,
  quote_en: v.q,
  quote_page: v.p,
  quote_verified: true,
  source_paragraph: para(v.p),
  scenes: v.s.map(([sentence_he, scene_type]): Scene => ({ sentence_he, scene_type })),
  hashtags: v.tags,
  is_remedial: remedial,
  is_liked: false,
  is_saved: false,
});

const q = (chId: string, i: number, g: GeneratedQuestion, remedial = false): QuizQuestion => ({
  id: `${chId}-q${i}${remedial ? "r" : ""}`,
  chapter_id: chId,
  ...g,
  is_remedial: remedial,
});

interface ChapterSeed {
  type: Chapter["chapter_type"];
  title: string;
  summary: string;
  pages: string;
  cheat: string[];
  vlogs: V[];
  quiz: GeneratedQuestion[];
  remedial: { card: GeneratedRemediation["card"]; vlog: V; question: GeneratedQuestion };
}

const SEED: ChapterSeed[] = [
  {
    type: "phenomenon",
    title: "התופעה: למה המוח שלנו עושה קיצורי דרך",
    summary:
      "כשאנחנו צריכים להעריך סיכוי או ערך בתנאי אי-ודאות, אנחנו לא מחשבים — אנחנו משתמשים בכמה כללי אצבע. לרוב הם עובדים, אבל לפעמים הם מובילים לטעויות שיטתיות וצפויות.",
    pages: "1124",
    cheat: [
      "החלטות רבות מבוססות על הערכת סבירות של אירועים לא ודאיים.",
      "אנשים נשענים על מספר מוגבל של היוריסטיקות (כללי אצבע).",
      "היוריסטיקות הופכות משימה מורכבת לפעולת שיפוט פשוטה.",
      "לרוב הן שימושיות — אבל מובילות לטעויות חמורות ושיטתיות.",
      "שיפוט הסתברות דומה לשיפוט מרחק: אפקט 'ערפל' מטעה גם ראייה.",
    ],
    vlogs: [
      {
        c: "noa",
        pov: "POV: את בטוחה שהבנת את המבחן תוך שתי שניות",
        he: "היוריסטיקה",
        en: "Heuristic",
        q: "This article shows that people rely on a limited number of heuristic principles which reduce the complex tasks of assessing probabilities and predicting values to simpler judgmental operations.",
        p: 1124,
        s: [
          ["אז אתמול הייתי בספרייה ופתחתי מבחן משנה שעברה.", "campus"],
          ["הסתכלתי על השאלה הראשונה ואמרתי לעצמי: קלי קלות.", "face"],
          ["לא חישבתי כלום, פשוט הרגשתי שאני יודעת.", "face"],
          ["מסתבר שזה בדיוק מה שהמאמר מתאר: היוריסטיקה (Heuristic), קיצור דרך של המוח.", "cafe"],
          ["במקום לחשב סיכויים, המוח שואל שאלה פשוטה יותר ועונה עליה.", "face"],
          ["רוב הזמן זה עובד מעולה, אחרת לא היינו שורדים יום אחד.", "street"],
          ["אבל בשאלה הראשונה? טעיתי. בגדול.", "face"],
        ],
        tags: ["#היוריסטיקה", "#Heuristics", "#פסיכולוגיה_קוגניטיבית", "#POV"],
      },
      {
        c: "itay",
        pov: "POV: הטעות שלך היא לא מקרית — היא צפויה",
        he: "טעות שיטתית",
        en: "Systematic Error",
        q: "In general, these heuristics are quite useful, but sometimes they lead to severe and systematic errors.",
        p: 1124,
        s: [
          ["אני רוצה להגיד משהו שקצת הרס לי את האגו.", "face"],
          ["חשבתי שכשאנשים טועים, הם טועים בכל מיני כיוונים אקראיים.", "bus"],
          ["אבל המאמר טוען שיש טעות שיטתית (Systematic Error), כלומר כולנו טועים באותו כיוון.", "face"],
          ["זה כמו שעון שתמיד מקדים בחמש דקות, ולא שעון שמשתגע.", "kitchen"],
          ["והחלק הטוב? אם הטעות צפויה, אפשר ללמוד לזהות אותה.", "campus"],
          ["אז בפעם הבאה שאתם בטוחים במשהו, תשאלו: איזה קיצור דרך עשיתי עכשיו?", "face"],
        ],
        tags: ["#טעות_שיטתית", "#Bias", "#חשיבה", "#סטודנטים"],
      },
      {
        c: "maya",
        pov: "POV: הבית של השכנים נראה קרוב כי יש ערפל",
        he: "שיפוט סובייקטיבי",
        en: "Subjective Assessment",
        q: "The subjective assessment of probability resembles the subjective assessment of physical quantities such as distance or size.",
        p: 1124,
        s: [
          ["חברים, הלכתי ברגל לקמפוס בבוקר עם ערפל מטורף.", "street"],
          ["והייתי בטוחה שהבניין רחוק בטירוף, כי הוא נראה מטושטש.", "street"],
          ["הגעתי אחרי שלוש דקות. שלוש!", "campus"],
          ["המאמר אומר שככה בדיוק אנחנו מעריכים סיכויים.", "face"],
          ["זה נקרא שיפוט סובייקטיבי (Subjective Assessment), כמו כשאנחנו מעריכים מרחק.", "face"],
          ["המוח משתמש ברמזים שבדרך כלל עובדים, כמו חדות התמונה.", "face"],
          ["אבל כשהתנאים משתנים, אותו רמז בדיוק מטעה אותנו.", "cafe"],
        ],
        tags: ["#שיפוט", "#Probability", "#קמפוס", "#מוח"],
      },
    ],
    quiz: [
      {
        question_he: "מהי הטענה המרכזית של המאמר?",
        options_he: [
          "אנשים מחשבים הסתברויות בצורה מדויקת",
          "אנשים משתמשים בכללי אצבע שלרוב עוזרים אך לפעמים מובילים לטעויות שיטתיות",
          "טעויות שיפוט הן תמיד אקראיות",
          "רק אנשים בלי השכלה טועים בהערכות",
        ],
        correct_index: 1,
        explanation_he: "המאמר מראה שהיוריסטיקות חוסכות מאמץ ובדרך כלל יעילות, אבל גורמות לטעויות צפויות.",
        concept_tag: "היוריסטיקה",
      },
      {
        question_he: "מה הכוונה ב'טעות שיטתית'?",
        options_he: ["טעות שקורית פעם אחת", "טעות שחוזרת באותו כיוון ואפשר לצפות אותה", "טעות בחישוב מתמטי", "טעות של מחשב"],
        correct_index: 1,
        explanation_he: "שיטתית = עקבית וצפויה, לא רעש אקראי.",
        concept_tag: "טעות שיטתית",
      },
      {
        question_he: "למה הכותבים משווים שיפוט הסתברות להערכת מרחק בערפל?",
        options_he: [
          "כי שניהם מבוססים על רמזים שבדרך כלל עובדים אבל לפעמים מטעים",
          "כי בערפל אי אפשר לראות כלום",
          "כי הסתברות היא מושג פיזיקלי",
          "כי מרחק תמיד מוערך נכון",
        ],
        correct_index: 0,
        explanation_he: "בהירות היא רמז טוב למרחק — עד שיש ערפל. כך גם כללי אצבע בשיפוט.",
        concept_tag: "שיפוט סובייקטיבי",
      },
    ],
    remedial: {
      card: {
        diagnosis_he: "נראה שעוד לא ברור למה כלל אצבע 'טוב' יכול לגרום לטעות.",
        simple_explanation_he:
          "היוריסטיקה היא קיצור דרך: במקום לחשב, המוח עונה על שאלה קלה יותר. רוב הזמן התשובה מספיק טובה. אבל במצבים מסוימים הקיצור מוביל תמיד לאותה טעות. זה בדיוק מה שהמאמר חוקר.",
      },
      vlog: {
        c: "omer",
        pov: "POV: וייז שלח אותך בקיצור דרך לפקק",
        he: "היוריסטיקה",
        en: "Heuristic",
        q: "In general, these heuristics are quite useful, but sometimes they lead to severe and systematic errors.",
        p: 1124,
        s: [
          ["אני נוהג כל בוקר באותו קיצור דרך דרך השכונה.", "street"],
          ["תשעה ימים מתוך עשרה זה חוסך לי רבע שעה.", "face"],
          ["ביום העשירי יש שם משאית זבל ואני תקוע.", "street"],
          ["זה בדיוק מה זו היוריסטיקה (Heuristic): קיצור דרך שעובד רוב הזמן.", "face"],
          ["הבעיה היא שבמצבים מסוימים הוא נכשל, ותמיד באותה צורה.", "face"],
        ],
        tags: ["#היוריסטיקה", "#חיזוק", "#Heuristics"],
      },
      question: {
        question_he: "איזה משפט מתאר הכי טוב היוריסטיקה?",
        options_he: ["חישוב מדויק של סיכויים", "קיצור דרך מחשבתי שלרוב עובד אבל לפעמים מטעה", "טעות שקורית רק לילדים", "שיטה סטטיסטית מתקדמת"],
        correct_index: 1,
        explanation_he: "היוריסטיקה = כלל אצבע: חוסך מאמץ, ובדרך כלל מועיל.",
        concept_tag: "היוריסטיקה",
      },
    },
  },
  {
    type: "theory",
    title: "התיאוריה: שלושה קיצורי דרך של המוח",
    summary:
      "הכותבים מציגים שלוש היוריסטיקות: ייצוגיות (כמה משהו דומה לסטריאוטיפ), זמינות (כמה קל להיזכר בדוגמאות), ועיגון והתאמה (התחלה ממספר ראשוני ותיקון לא מספיק).",
    pages: "1124-1128",
    cheat: [
      "ייצוגיות: מעריכים סיכוי לפי מידת הדמיון לסטריאוטיפ.",
      "זמינות: מעריכים שכיחות לפי הקלות שבה עולות דוגמאות בזיכרון.",
      "עיגון והתאמה: מתחילים מערך ראשוני ומתקנים — אבל לא מספיק.",
      "כל היוריסטיקה מייצרת הטיות אופייניות משלה.",
      "דוגמת סטיב: 'ביישן ומסודר' → נשמע כמו ספרן.",
    ],
    vlogs: [
      {
        c: "omer",
        pov: "POV: החבר החדש בכיתה נראה בדיוק כמו מתכנת",
        he: "היוריסטיקת הייצוגיות",
        en: "Representativeness Heuristic",
        q: "In answering such questions, people typically rely on the representativeness heuristic, in which probabilities are evaluated by the degree to which A is representative of B, that is, by the degree to which A resembles B.",
        p: 1124,
        s: [
          ["יש בקבוצת העבודה שלנו בחור שקט עם משקפיים ולפטופ מלא מדבקות.", "campus"],
          ["כולם ישר אמרו: הוא בטח ממדעי המחשב.", "face"],
          ["התברר שהוא לומד היסטוריה של אמנות.", "cafe"],
          ["זו היוריסטיקת הייצוגיות (Representativeness Heuristic): אנחנו שופטים לפי כמה משהו דומה לסטריאוטיפ.", "face"],
          ["במאמר זה סטיב — ביישן, מסודר, אוהב פרטים — וכולם מנחשים שהוא ספרן.", "face"],
          ["דמיון מרגיש כמו הוכחה, אבל הוא לא סטטיסטיקה.", "street"],
        ],
        tags: ["#ייצוגיות", "#Representativeness", "#סטריאוטיפים"],
      },
      {
        c: "noa",
        pov: "POV: ראית כתבה על כרישים ועכשיו את מפחדת לשחות",
        he: "היוריסטיקת הזמינות",
        en: "Availability Heuristic",
        q: "There are situations in which people assess the frequency of a class or the probability of an event by the ease with which instances or occurrences can be brought to mind.",
        p: 1127,
        s: [
          ["אתמול ראיתי סרטון על כריש בחוף בחוץ לארץ.", "kitchen"],
          ["והיום בחוף בתל אביב לא הסכמתי להיכנס מעבר לברכיים.", "street"],
          ["למה? כי התמונה הייתה לי טרייה בראש.", "face"],
          ["זו היוריסטיקת הזמינות (Availability Heuristic).", "face"],
          ["כמה שקל יותר להיזכר בדוגמה, ככה זה נראה לנו יותר שכיח.", "face"],
          ["המאמר מביא דוגמה של הערכת סיכון להתקף לב לפי מקרים שאנחנו מכירים.", "cafe"],
          ["זיכרון חי ודרמטי מנפח לנו את הסיכוי בראש.", "face"],
        ],
        tags: ["#זמינות", "#Availability", "#פחדים", "#חדשות"],
      },
    ],
    quiz: [
      {
        question_he: "חושבים שמישהו הוא ספרן כי הוא שקט ומסודר. איזו היוריסטיקה פועלת?",
        options_he: ["זמינות", "ייצוגיות", "עיגון", "חשיבה סטטיסטית"],
        correct_index: 1,
        explanation_he: "השיפוט נעשה לפי דמיון לסטריאוטיפ — זו ייצוגיות.",
        concept_tag: "ייצוגיות",
      },
      {
        question_he: "לפי היוריסטיקת הזמינות, אנשים מעריכים שכיחות לפי…",
        options_he: ["נתונים רשמיים", "כמה קל להיזכר בדוגמאות", "המספר הראשון ששמעו", "דמיון לסטריאוטיפ"],
        correct_index: 1,
        explanation_he: "קלות השליפה מהזיכרון משמשת כתחליף לשכיחות האמיתית.",
        concept_tag: "זמינות",
      },
      {
        question_he: "מה מאפיין את היוריסטיקת העיגון וההתאמה?",
        options_he: ["מתחילים מערך ראשוני ומתקנים ממנו באופן לא מספיק", "בוחרים את התשובה הכי זמינה", "מתעלמים מכל מספר", "מחשבים ממוצע"],
        correct_index: 0,
        explanation_he: "נקודת ההתחלה 'מושכת' את ההערכה הסופית אליה.",
        concept_tag: "עיגון",
      },
    ],
    remedial: {
      card: {
        diagnosis_he: "כנראה שיש בלבול בין ייצוגיות לזמינות.",
        simple_explanation_he:
          "ייצוגיות = 'כמה זה דומה?'. זמינות = 'כמה מהר אני נזכר בדוגמה?'. עיגון = 'מאיזה מספר התחלתי?'. שלוש שאלות קלות שהמוח עונה עליהן במקום השאלה האמיתית על הסיכוי.",
      },
      vlog: {
        c: "maya",
        pov: "POV: את מנסה לזכור איזו היוריסטיקה זו במבחן",
        he: "שלוש ההיוריסטיקות",
        en: "Three Heuristics",
        q: "In answering such questions, people typically rely on the representativeness heuristic, in which probabilities are evaluated by the degree to which A is representative of B, that is, by the degree to which A resembles B.",
        p: 1124,
        s: [
          ["אוקיי, יש לי טריק לזכור את שלוש ההיוריסטיקות (Three Heuristics).", "face"],
          ["דומה? זו ייצוגיות. כמו לנחש שמישהי עם גיטרה היא מוזיקאית.", "cafe"],
          ["קל להיזכר? זו זמינות. כמו לפחד מטיסה אחרי חדשות על תאונה.", "bus"],
          ["התחלתי ממספר? זה עיגון. כמו מחיר ראשון בשוק.", "street"],
          ["דומה, נזכר, התחלתי. זהו, אתם מסודרים.", "face"],
        ],
        tags: ["#חיזוק", "#טריק_למבחן", "#Heuristics"],
      },
      question: {
        question_he: "סטודנטית מעריכה שתאונות אופניים שכיחות מאוד כי חברה שלה נפצעה אתמול. זו…",
        options_he: ["ייצוגיות", "זמינות", "עיגון", "רגרסיה"],
        correct_index: 1,
        explanation_he: "דוגמה טרייה וזמינה בזיכרון מנפחת את הערכת השכיחות.",
        concept_tag: "זמינות",
      },
    },
  },
  {
    type: "method",
    title: "תהליך המחקר: איך בדקו את זה",
    summary:
      "הכותבים הציגו לנבדקים בעיות קצרות: תיאורי אישיות מקבוצה של מהנדסים ועורכי דין, שאלה על שני בתי חולים, גלגל מזל שנותן מספר התחלתי, ותרגיל כפל שצריך להעריך תוך 5 שניות.",
    pages: "1125-1128",
    cheat: [
      "ניסוי מהנדסים/עורכי דין: 70/30 לעומת 30/70 — ותיאורי אישיות.",
      "בעיית בתי החולים: גדול (~45 לידות ביום) מול קטן (~15).",
      "גלגל מזל: מספר אקראי (10 או 65) לפני הערכת אחוז מדינות אפריקה באו״ם.",
      "תרגיל כפל: 8×7×…×1 מול 1×2×…×8 תוך 5 שניות.",
      "השיטה: בעיות קצרות שבהן אפשר להשוות לתשובה הנורמטיבית.",
    ],
    vlogs: [
      {
        c: "maya",
        pov: "POV: אמרו לך שיש 70 מהנדסים ו-30 עורכי דין",
        he: "שיעור בסיס",
        en: "Base Rate",
        q: "In one experimental condition, subjects were told that the group from which the descriptions had been drawn consisted of 70 engineers and 30 lawyers.",
        p: 1125,
        s: [
          ["דמיינו שנותנים לכם תיאור של בן אדם מתוך קבוצה של מאה איש.", "face"],
          ["ואומרים לכם שיש בה שבעים מהנדסים ושלושים עורכי דין.", "campus"],
          ["המספר הזה נקרא שיעור בסיס (Base Rate), והוא אמור להשפיע מאוד על הניחוש.", "face"],
          ["החוקרים נתנו לקבוצה אחרת את אותם תיאורים, אבל עם יחס הפוך.", "cafe"],
          ["ככה הם יכלו לבדוק אם אנשים בכלל מתייחסים ליחס הזה.", "face"],
          ["ספוילר: הרבה פחות ממה שהייתי מצפה.", "face"],
        ],
        tags: ["#שיעור_בסיס", "#BaseRate", "#ניסוי"],
      },
      {
        c: "itay",
        pov: "POV: סובבו גלגל מזל לפני שאלה על האו״ם",
        he: "מניפולציית עיגון",
        en: "Anchoring Manipulation",
        q: "In many situations, people make estimates by starting from an initial value that is adjusted to yield the final answer.",
        p: 1128,
        s: [
          ["אני מת על הניסוי הזה, הוא נשמע כמו מתיחה.", "face"],
          ["החוקרים סובבו גלגל מזל מול הנבדקים, והגלגל נתן מספר אקראי.", "campus"],
          ["אחר כך שאלו אותם כמה אחוזים מהמדינות באומות המאוחדות הן מאפריקה.", "face"],
          ["המספר מהגלגל לא קשור בכלל לשאלה, וכולם ידעו את זה.", "kitchen"],
          ["זו מניפולציית עיגון (Anchoring Manipulation): בודקים אם מספר אקראי ימשוך את התשובה.", "face"],
        ],
        tags: ["#עיגון", "#Anchoring", "#ניסוי"],
      },
      {
        c: "noa",
        pov: "POV: יש לך 5 שניות לפתור תרגיל כפל",
        he: "הערכה מהירה",
        en: "Rapid Estimation",
        q: "The median estimate for the ascending sequence was 512, while the median estimate for the descending sequence was 2,250.",
        p: 1128,
        s: [
          ["רגע, תעשו איתי משהו: שמונה כפול שבע כפול שש עד אחת.", "face"],
          ["יש לכם חמש שניות. לא מחשבון.", "bus"],
          ["החוקרים נתנו לחצי מהנבדקים את התרגיל מהגדול לקטן, ולחצי מהקטן לגדול.", "campus"],
          ["זו הערכה מהירה (Rapid Estimation): אין זמן לחשב, רק לנחש מההתחלה.", "face"],
          ["ככה אפשר לראות איך המספרים הראשונים משפיעים על הניחוש.", "face"],
        ],
        tags: ["#ניסוי", "#Estimation", "#מתמטיקה"],
      },
    ],
    quiz: [
      {
        question_he: "למה החוקרים נתנו לשתי קבוצות יחס הפוך של מהנדסים ועורכי דין?",
        options_he: ["כדי לבדוק אם אנשים מתחשבים בשיעור הבסיס", "כדי לבלבל את הנבדקים", "כי לא היו מספיק מהנדסים", "כדי למדוד אינטליגנציה"],
        correct_index: 0,
        explanation_he: "אם אנשים מתחשבים בשיעור הבסיס, ההערכות בשתי הקבוצות היו צריכות להיות שונות מאוד.",
        concept_tag: "שיעור בסיס",
      },
      {
        question_he: "מה היה התפקיד של גלגל המזל בניסוי?",
        options_he: ["לבחור נבדקים", "לספק עוגן אקראי שאינו קשור לשאלה", "להגריל פרסים", "לקבוע את סדר השאלות"],
        correct_index: 1,
        explanation_he: "המספר היה אקראי בכוונה — כדי לבדוק אם גם עוגן חסר משמעות משפיע.",
        concept_tag: "עיגון",
      },
      {
        question_he: "למה נתנו רק 5 שניות לתרגיל הכפל?",
        options_he: ["כדי למנוע חישוב מלא ולאלץ הערכה מההתחלה", "כי הניסוי היה קצר", "כדי לבדוק זיכרון", "כדי לבדוק מהירות קריאה"],
        correct_index: 0,
        explanation_he: "בלי זמן לחשב, אנשים מעריכים לפי הצעדים הראשונים ומתקנים מעט.",
        concept_tag: "הערכה מהירה",
      },
    ],
    remedial: {
      card: {
        diagnosis_he: "נראה שלא ברור איך בעיה קטנה יכולה 'לבדוק' הטיה.",
        simple_explanation_he:
          "החוקרים בנו שאלות שיש להן תשובה נכונה ידועה. אחר כך שינו רק פרט אחד בין קבוצות (למשל המספר בגלגל). אם התשובות משתנות בגלל הפרט הלא רלוונטי — הוכחנו הטיה.",
      },
      vlog: {
        c: "omer",
        pov: "POV: אתה בודק אם השף מושפע מהמוזיקה",
        he: "תנאי ניסוי",
        en: "Experimental Condition",
        q: "In one experimental condition, subjects were told that the group from which the descriptions had been drawn consisted of 70 engineers and 30 lawyers.",
        p: 1125,
        s: [
          ["במשמרת במסעדה עשיתי ניסוי קטן על השף.", "kitchen"],
          ["ביום אחד שמתי מוזיקה שקטה, ביום אחר רוק חזק.", "kitchen"],
          ["כל השאר נשאר אותו דבר: אותן מנות, אותה שעה.", "face"],
          ["זה תנאי ניסוי (Experimental Condition): משנים רק דבר אחד ובודקים מה קורה.", "face"],
          ["בדיוק ככה החוקרים שינו רק את היחס או רק את המספר בגלגל.", "face"],
        ],
        tags: ["#חיזוק", "#ניסוי", "#Method"],
      },
      question: {
        question_he: "מה הופך את ניסוי גלגל המזל להוכחה להטיה?",
        options_he: ["הנבדקים היו סטודנטים", "רק המספר האקראי השתנה בין הקבוצות, והתשובות השתנו בהתאם", "הגלגל היה צבעוני", "השאלה הייתה קשה"],
        correct_index: 1,
        explanation_he: "כששינוי לא רלוונטי משנה את התשובה — זו הטיה.",
        concept_tag: "תנאי ניסוי",
      },
    },
  },
  {
    type: "findings",
    title: "הממצאים: מה גילו בפועל",
    summary:
      "אנשים התעלמו משיעורי בסיס כשקיבלו תיאור — אפילו חסר ערך. המספר האקראי מהגלגל השפיע על ההערכות (25 מול 45), ובתרגיל הכפל ההערכות היו 512 מול 2,250 כשהתשובה הנכונה 40,320.",
    pages: "1125-1128",
    cheat: [
      "בלי מידע — אנשים משתמשים בשיעור הבסיס; עם מידע חסר ערך — מתעלמים ממנו.",
      "גלגל מזל: חציון 25 (עוגן 10) מול 45 (עוגן 65).",
      "כפל: 512 (סדר עולה) מול 2,250 (סדר יורד); נכון: 40,320.",
      "כשל המהמר: מקריות נתפסת כ'מתקנת את עצמה'.",
      "אשליית התוקף: ביטחון גבוה בגלל התאמה בין תיאור לתחזית.",
    ],
    vlogs: [
      {
        c: "omer",
        pov: "POV: המוכר בשוק אמר 30 שקל",
        he: "הטיית עיגון",
        en: "Anchoring Bias",
        q: "The median estimates of the percentage of African countries in the United Nations were 25 and 45 for groups that received 10 and 65, respectively, as starting points.",
        p: 1128,
        s: [
          ["הייתי בשוק וביקשתי מחיר על קילו עגבניות שרי.", "street"],
          ["המוכר אמר שלושים שקל, ואני כבר חשבתי שעשיתי עסקה כשירדנו לעשרים.", "street"],
          ["רק בבית הבנתי שבסופר זה עולה תשע.", "kitchen"],
          ["זו הטיית עיגון (Anchoring Bias), וזה בדיוק מה שהמאמר מצא.", "face"],
          ["מי שקיבל מהגלגל עשר, נתן הערכה חציונית של עשרים וחמישה אחוז.", "face"],
          ["ומי שקיבל שישים וחמש? ארבעים וחמישה אחוז.", "face"],
          ["המספר הראשון מושך אותנו אליו, גם כשהוא מגוחך.", "face"],
        ],
        tags: ["#הטיית_עיגון", "#AnchoringBias", "#שוק", "#POV"],
      },
      {
        c: "maya",
        pov: "POV: יצא אדום שש פעמים ברצף",
        he: "כשל המהמר",
        en: "Gambler's Fallacy",
        q: "Chance is commonly viewed as a self-correcting process in which a deviation in one direction induces a deviation in the opposite direction to restore the equilibrium.",
        p: 1125,
        s: [
          ["שיחקנו בדירה משחק עם מטבע על מי שוטף כלים.", "kitchen"],
          ["יצא עץ חמש פעמים ברצף, ואני הייתי בטוחה שעכשיו חייב לצאת פלי.", "kitchen"],
          ["יצא עץ. שוב. אני שוטפת.", "face"],
          ["זה כשל המהמר (Gambler's Fallacy): אנחנו מרגישים שהמזל צריך 'לאזן' את עצמו.", "face"],
          ["המאמר מסביר שאנשים רואים במקריות תהליך שמתקן את עצמו.", "face"],
          ["אבל למטבע אין זיכרון. כל הטלה מתחילה מאפס.", "face"],
        ],
        tags: ["#כשל_המהמר", "#GamblersFallacy", "#הסתברות", "#דירת_סטודנטים"],
      },
    ],
    quiz: [
      {
        question_he: "מה קרה כשנבדקים קיבלו תיאור אישיות חסר ערך?",
        options_he: ["השתמשו בשיעור הבסיס כרגיל", "התעלמו משיעור הבסיס", "סירבו לענות", "ענו נכון יותר"],
        correct_index: 1,
        explanation_he: "בלי ראיות השתמשו נכון ביחס; עם תיאור חסר ערך — התעלמו ממנו.",
        concept_tag: "שיעור בסיס",
      },
      {
        question_he: "מה היו ההערכות החציוניות בניסוי גלגל המזל?",
        options_he: ["10 ו-65", "25 ו-45", "512 ו-2,250", "50 ו-50"],
        correct_index: 1,
        explanation_he: "עוגן 10 → 25%, עוגן 65 → 45%. המספר האקראי משך את ההערכה.",
        concept_tag: "הטיית עיגון",
      },
      {
        question_he: "אחרי שש פעמים אדום ברולטה, 'עכשיו בטוח יצא שחור'. זו…",
        options_he: ["החלטה רציונלית", "כשל המהמר", "היוריסטיקת זמינות", "אשליית התוקף"],
        correct_index: 1,
        explanation_he: "תפיסת מקריות כתהליך שמתקן את עצמו — כשל המהמר.",
        concept_tag: "כשל המהמר",
      },
    ],
    remedial: {
      card: {
        diagnosis_he: "ייתכן שנראה כאילו העוגן משפיע רק כשהוא הגיוני.",
        simple_explanation_he:
          "הממצא המפתיע הוא שאפילו מספר אקראי לגמרי משנה את התשובה. אנשים מתחילים ממנו ומתקנים, אבל עוצרים מוקדם מדי. לכן מי שקיבל מספר גבוה נשאר גבוה.",
      },
      vlog: {
        c: "noa",
        pov: "POV: ביקשו ממך משכורת ואמרת את המספר הראשון שחשבת",
        he: "התאמה לא מספקת",
        en: "Insufficient Adjustment",
        q: "That is, different starting points yield different estimates, which are biased toward the initial values.",
        p: 1128,
        s: [
          ["בראיון לעבודה בבית קפה שאלו אותי כמה אני מבקשת לשעה.", "cafe"],
          ["המנהל זרק קודם 'אצלנו בדרך כלל מתחילים מנמוך'.", "cafe"],
          ["ואני, במקום להגיד את מה שתכננתי, הורדתי בעשרה שקלים.", "face"],
          ["זו התאמה לא מספקת (Insufficient Adjustment): זזים מהעוגן, אבל לא מספיק רחוק.", "face"],
          ["בפעם הבאה אני אומרת את המספר שלי ראשונה.", "face"],
        ],
        tags: ["#חיזוק", "#עיגון", "#Anchoring"],
      },
      question: {
        question_he: "למה בניסוי הכפל ההערכה לסדר היורד (8×7×…) הייתה גבוהה יותר?",
        options_he: ["כי הצעדים הראשונים נתנו מכפלה גדולה יותר שהפכה לעוגן", "כי התרגיל היה שונה", "כי היה יותר זמן", "כי הנבדקים היו מומחים"],
        correct_index: 0,
        explanation_he: "8×7×6 גדל מהר — העוגן גבוה יותר, וההערכה נשארת קרובה אליו.",
        concept_tag: "עיגון",
      },
    },
  },
  {
    type: "implications",
    title: "ההשלכות: מה זה אומר בעולם האמיתי",
    summary:
      "ההטיות לא שמורות להדיוטות — גם חוקרים מנוסים נופלים בהן כשהם חושבים אינטואיטיבית. הבנה של ההיוריסטיקות יכולה לשפר שיפוט והחלטות בתנאי אי-ודאות.",
    pages: "1130-1131",
    cheat: [
      "גם מומחים וחוקרים מנוסים מוטים כשהם חושבים אינטואיטיבית.",
      "היוריסטיקות חסכוניות ויעילות — אבל גורמות לטעויות צפויות.",
      "הבנת ההטיות יכולה לשפר החלטות.",
      "רלוונטי לרפואה, משפט, כלכלה ומשא ומתן.",
      "טיפ למבחן: לזהות איזו היוריסטיקה + איזו הטיה + דוגמה.",
    ],
    vlogs: [
      {
        c: "itay",
        pov: "POV: הפרופסור שלך גם נופל בזה",
        he: "הטיות אצל מומחים",
        en: "Expert Bias",
        q: "Experienced researchers are also prone to the same biases when they think intuitively.",
        p: 1130,
        s: [
          ["רגע לפני שאתם מרגישים טיפשים, יש לי חדשות טובות.", "face"],
          ["המאמר אומר שגם חוקרים מנוסים נופלים באותן הטיות.", "campus"],
          ["כשהם חושבים מהבטן ולא עם נתונים, הם בדיוק כמונו.", "face"],
          ["זה נקרא הטיות אצל מומחים (Expert Bias), וזה קורה גם לרופאים ולשופטים.", "face"],
          ["המסקנה: לא לסמוך על ביטחון, אלא לבדוק מספרים.", "cafe"],
        ],
        tags: ["#מומחים", "#ExpertBias", "#אקדמיה"],
      },
      {
        c: "omer",
        pov: "POV: עכשיו אתה מזהה הטיות בכל מקום",
        he: "שיפור קבלת החלטות",
        en: "Better Decision Making",
        q: "A better understanding of these heuristics and of the biases to which they lead could improve judgments and decisions in situations of uncertainty.",
        p: 1131,
        s: [
          ["מאז שקראתי את המאמר אני לא מסוגל לקנות כלום בשקט.", "street"],
          ["רואה מבצע של היה מאתיים, עכשיו תשעים ותשע? אני מזהה עוגן.", "street"],
          ["חבר אומר 'טיסות זה מסוכן' אחרי חדשות? זמינות.", "bus"],
          ["זה כל העניין: שיפור קבלת החלטות (Better Decision Making) מתחיל בלזהות את הקיצור.", "face"],
          ["לא נעלם לגמרי, אבל לפחות אני עוצר לשנייה וחושב.", "face"],
        ],
        tags: ["#קבלת_החלטות", "#DecisionMaking", "#חיים_אמיתיים"],
      },
    ],
    quiz: [
      {
        question_he: "לפי המאמר, מי חשוף להטיות?",
        options_he: ["רק אנשים ללא השכלה", "גם חוקרים מנוסים כשהם חושבים אינטואיטיבית", "רק ילדים", "אף אחד שמכיר סטטיסטיקה"],
        correct_index: 1,
        explanation_he: "ההטיות אינן מוגבלות להדיוטות — גם מומחים נופלים בהן.",
        concept_tag: "הטיות אצל מומחים",
      },
      {
        question_he: "מה הכותבים מציעים כתועלת המרכזית של המחקר?",
        options_he: ["להפסיק להשתמש בהיוריסטיקות לגמרי", "הבנה של ההיוריסטיקות יכולה לשפר שיפוט והחלטות", "לסמוך רק על אינטואיציה", "להימנע מהחלטות"],
        correct_index: 1,
        explanation_he: "המטרה היא מודעות שמאפשרת לתקן — לא לוותר על כללי אצבע.",
        concept_tag: "שיפור החלטות",
      },
      {
        question_he: "חנות מציגה 'מחיר מקורי 400 ₪' ליד מחיר 199 ₪. איזו הטיה מנוצלת?",
        options_he: ["זמינות", "עיגון", "כשל המהמר", "ייצוגיות"],
        correct_index: 1,
        explanation_he: "המחיר המקורי הוא עוגן שגורם ל-199 להיראות זול.",
        concept_tag: "עיגון",
      },
    ],
    remedial: {
      card: {
        diagnosis_he: "אולי נראה שהמסקנה היא 'אל תשתמשו באינטואיציה בכלל'.",
        simple_explanation_he:
          "המאמר לא אומר לוותר על כללי אצבע — הם חסכוניים ויעילים. הוא אומר להכיר אותם, כדי לעצור ולבדוק במצבים שבהם הם צפויים להטעות. מודעות = פחות טעויות.",
      },
      vlog: {
        c: "maya",
        pov: "POV: את בוחרת דירה ונזכרת במאמר",
        he: "מודעות להטיות",
        en: "Bias Awareness",
        q: "These heuristics are highly economical and usually effective, but they lead to systematic and predictable errors.",
        p: 1131,
        s: [
          ["חיפשתי דירה, והראשונה שראיתי עלתה ארבעת אלפים.", "street"],
          ["השנייה עלתה שלושת אלפים ונראתה לי מציאה.", "face"],
          ["ואז עצרתי: רגע, זה עוגן! מה המחיר הממוצע באזור?", "face"],
          ["זו מודעות להטיות (Bias Awareness): לא להפסיק לחשוב מהר, רק לדעת מתי לבדוק.", "face"],
          ["בדקתי, ומצאתי דירה באלפיים שש מאות. תודה, טברסקי.", "kitchen"],
        ],
        tags: ["#חיזוק", "#BiasAwareness", "#דירה"],
      },
      question: {
        question_he: "מה המסר המעשי של המאמר?",
        options_he: ["לא להשתמש לעולם בהיוריסטיקות", "להכיר את ההיוריסטיקות ולבדוק כשהן צפויות להטעות", "לסמוך רק על מומחים", "שהסתברות לא חשובה"],
        correct_index: 1,
        explanation_he: "היוריסטיקות יעילות; המודעות עוזרת לזהות מתי לעצור ולבדוק.",
        concept_tag: "מודעות להטיות",
      },
    },
  },
];

const GLOSSARY: [string, string, string, number][] = [
  ["היוריסטיקה", "Heuristic", "כלל אצבע מחשבתי שמפשט שיפוט מורכב לפעולה קלה.", 1],
  ["טעות שיטתית", "Systematic Error", "טעות עקבית שחוזרת באותו כיוון וניתן לצפות אותה.", 1],
  ["ייצוגיות", "Representativeness", "הערכת סיכוי לפי מידת הדמיון לסטריאוטיפ או לקטגוריה.", 2],
  ["זמינות", "Availability", "הערכת שכיחות לפי הקלות שבה עולות דוגמאות בזיכרון.", 2],
  ["עיגון והתאמה", "Anchoring and Adjustment", "התחלה מערך ראשוני ותיקון ממנו שאינו מספיק.", 2],
  ["שיעור בסיס", "Base Rate", "השכיחות הכללית של קטגוריה באוכלוסייה, לפני מידע נוסף.", 3],
  ["תנאי ניסוי", "Experimental Condition", "גרסה של הניסוי שבה משנים משתנה אחד בלבד.", 3],
  ["הטיית עיגון", "Anchoring Bias", "הטיה של ההערכה הסופית לכיוון מספר ההתחלה.", 4],
  ["כשל המהמר", "Gambler's Fallacy", "האמונה שמקריות 'מתקנת את עצמה' אחרי רצף.", 4],
  ["אשליית התוקף", "Illusion of Validity", "ביטחון לא מוצדק שנובע מהתאמה טובה בין מידע לתחזית.", 4],
  ["רגרסיה לממוצע", "Regression toward the Mean", "תוצאה קיצונית נוטה להיות מלווה בתוצאה קרובה יותר לממוצע.", 4],
  ["הטיות אצל מומחים", "Expert Bias", "גם מומחים מוטים כשהם שופטים באופן אינטואיטיבי.", 5],
];

export function buildDemoCourse(): Course {
  const chapters: Chapter[] = SEED.map((c, i) => {
    const id = `demo-ch${i + 1}`;
    return {
      id,
      course_id: DEMO_COURSE_ID,
      chapter_index: i + 1,
      chapter_type: c.type,
      title_he: c.title,
      summary_he: c.summary,
      page_range: c.pages,
      status: i === 0 ? "unlocked" : "locked",
      cheat_sheet: c.cheat,
      vlogs: c.vlogs.map((v, j) => vlog(id, j, v)),
      quiz_questions: c.quiz.map((g, j) => q(id, j, g)),
      remediation_cards: [],
    };
  });
  return {
    id: DEMO_COURSE_ID,
    user_id: "local",
    title: "Judgment under Uncertainty: Heuristics and Biases (Tversky & Kahneman, 1974)",
    original_filename: "tversky-kahneman-1974.pdf",
    pdf_url: null,
    source_language: "en",
    pages_text: PAGES,
    is_demo: true,
    is_public: true,
    created_at: "1974-09-27T00:00:00.000Z",
    chapters,
    glossary_terms: GLOSSARY.map(
      ([term_he, term_en, definition_he, chapter_index], i): GlossaryTerm => ({
        id: `demo-g${i}`,
        course_id: DEMO_COURSE_ID,
        term_he,
        term_en,
        definition_he,
        chapter_index,
      }),
    ),
  };
}

/** Offline remediation pack for a demo chapter (no AI needed). */
export function demoRemediation(chapterIndex: number): GeneratedRemediation {
  const seed = SEED[chapterIndex - 1].remedial;
  const v = vlog("tmp", 0, seed.vlog, true);
  return {
    card: seed.card,
    vlog: {
      character_id: v.character_id,
      pov_title: v.pov_title,
      script_he: v.script_he,
      key_term_he: v.key_term_he,
      key_term_en: v.key_term_en,
      quote_en: v.quote_en,
      quote_page: v.quote_page ?? 1124,
      quote_verified: true,
      source_paragraph: v.source_paragraph,
      scenes: v.scenes,
      hashtags: v.hashtags,
    },
    question: seed.question,
  };
}
