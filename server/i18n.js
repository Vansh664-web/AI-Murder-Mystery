"use strict";

/**
 * Server-side language support.
 *
 * English is the source language and the safe fallback for every field. Hindi
 * uses Devanagari. Hinglish is Hindi written in Roman script with common
 * English words, the way most Indian players speak.
 */

const LANGUAGES = ["en", "hi", "hinglish"];

function normalizeLanguage(value) {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return "en";
  if (raw === "hi" || raw === "hindi" || raw.startsWith("hi-")) return "hi";
  if (raw === "hinglish" || raw === "hi-latn" || raw === "roman-hindi" || raw === "hinglish-hi") {
    return "hinglish";
  }
  if (raw === "en" || raw === "english" || raw.startsWith("en-")) return "en";
  return "en";
}

function languageLabel(language) {
  const lang = normalizeLanguage(language);
  if (lang === "hi") return "Hindi";
  if (lang === "hinglish") return "Hinglish";
  return "English";
}

function languageDirective(language) {
  const lang = normalizeLanguage(language);
  if (lang === "hi") {
    return `LANGUAGE: Write every player-facing value in natural Hindi using Devanagari script. Keep JSON keys exactly as specified in English. Proper names may stay in their usual form. Use simple, readable Hindi that an average player understands; common game words such as "clue" and "suspect" may be written in Devanagari or kept in English in parentheses. Never write whole sentences in English.`;
  }
  if (lang === "hinglish") {
    return `LANGUAGE: Write every player-facing value in natural Hinglish - Hindi grammar written in Roman script, mixed with common English words, the way urban Indian players chat. Example: "Main us raat apne kamre mein tha, lekin kisi ne mujhe dekha nahi." Keep JSON keys exactly as specified in English. Never write formal Hindi in Devanagari and never write whole sentences in plain English.`;
  }
  return "LANGUAGE: Write every player-facing value in clear natural English.";
}

function localized(difficulty, language) {
  const lang = normalizeLanguage(language);
  if (lang === "en") return difficulty;
  const pack = DIFFICULTY_TEXT[lang] && DIFFICULTY_TEXT[lang][difficulty.id];
  if (!pack) return difficulty;
  return Object.assign({}, difficulty, pack);
}

const DIFFICULTY_TEXT = {
  hi: {
    rookie: {
      name: "रूकी जासूस",
      difficulty: "आसान",
      tagline: "जासूसी की दुनिया में आपका पहला आसान केस।",
      description:
        "छोटा केस, साफ संकेत और पूरी मदद। यहाँ आप सीखेंगे कि झूठ कैसे पकड़ा जाता है और कातिल तक कैसे पहुँचा जाता है।",
      complexityLabel: "मार्गदर्शित",
      motiveComplexity: "सीधे-सादे इरादे",
      alibiComplexity: "आसान अलिबी",
      features: [
        "कदम-दर-कदम मार्गदर्शन",
        "3 मददगार संकेत",
        "1 साफ झूठा सुराग",
        "समझने में आसान सबूत",
      ],
      guidance: [
        "केस फाइल पढ़ें और मौत का समय याद रखें।",
        "हर संदिग्ध से पूछें कि वे कहाँ थे और मृतक को कैसे जानते थे।",
        "सभी 5 सुराग देखें और समझें कि वे किसकी ओर इशारा करते हैं।",
        "हर अलिबी को टाइमलाइन से मिलाएँ। एक कहानी मेल नहीं खाएगी।",
        "संदिग्ध, इरादा, सुराग और अपना कारण देकर आरोप लगाएँ।",
      ],
      questionPrompts: [
        "जब हत्या हुई तब आप कहाँ थे?",
        "आप मृतक को कैसे जानते थे?",
        "क्या आपने कुछ अजीब देखा?",
        "लाश मिलने से पहले आप क्या कर रहे थे?",
      ],
    },
    junior: {
      name: "जूनियर जासूस",
      difficulty: "मध्यम",
      tagline: "ज़्यादा संदिग्ध, ज़्यादा झूठ, ज़्यादा सोच।",
      description:
        "इस केस में ज़्यादा लोग और उलझी हुई कहानियाँ हैं। कुछ सुराग आपको भटकाएँगे, इसलिए सबकी बातें ध्यान से मिलाएँ।",
      complexityLabel: "मध्यम",
      motiveComplexity: "एक से ज़्यादा संभावित इरादे",
      alibiComplexity: "कुछ कहानियाँ मेल नहीं खातीं",
      features: [
        "हल्का मार्गदर्शन और सवालों के सुझाव",
        "सिर्फ 2 संकेत",
        "2 झूठे सुराग",
        "कुछ संदिग्ध सच छिपा रहे हैं",
      ],
      guidance: [
        "हर संदिग्ध से बात करें और जो वे कहें उसे लिख लें।",
        "ऐसी कहानियाँ ढूँढें जो मेल नहीं खातीं। हर झूठ हत्या नहीं होता।",
        "संकेत तभी लें जब सच में ज़रूरत हो।",
      ],
      questionPrompts: [
        "आपकी कहानी किसी और से मेल नहीं खाती। असल में क्या हुआ था?",
        "आप क्या छिपा रहे हैं?",
        "हत्या से पहले मृतक के करीब कौन था?",
      ],
    },
    senior: {
      name: "सीनियर जासूस",
      difficulty: "कठिन",
      tagline: "सुराग चालाक तरीके से जुड़ते हैं।",
      description:
        "मुश्किल केस, कई संदिग्ध और छिपे रिश्ते। आपको सुरागों को आपस में जोड़ना होगा और होशियार झूठ पकड़ने होंगे।",
      complexityLabel: "कठिन",
      motiveComplexity: "गहरे और जुड़े हुए इरादे",
      alibiComplexity: "उलझी हुई अलिबी",
      features: [
        "लगभग कोई मार्गदर्शन नहीं",
        "सिर्फ 1 संकेत",
        "3 झूठे सुराग",
        "सुराग मिलकर ही मायने रखते हैं",
      ],
      guidance: [],
      questionPrompts: ["बताइए आप ठीक-ठीक कहाँ थे, मिनट-दर-मिनट।"],
    },
    master: {
      name: "मास्टर जासूस",
      difficulty: "विशेषज्ञ",
      tagline: "सिर्फ सबसे तेज़ दिमाग़ वाला जासूस इसे सुलझा सकता है।",
      description:
        "सबसे कठिन केस। कई संदिग्ध, कई सुराग और ढेरों झूठ। कोई संकेत नहीं और बहुत कम सवाल। हर सुराग मायने रखता है।",
      complexityLabel: "विशेषज्ञ",
      motiveComplexity: "छिपे हुए इरादे",
      alibiComplexity: "जटिल टाइमलाइन",
      features: [
        "15+ सुराग जोड़ने के लिए",
        "न संकेत, न चेकलिस्ट",
        "सिर्फ 12 सवाल",
        "4 झूठे सुराग और छिपे रिश्ते",
      ],
      guidance: [],
      questionPrompts: [],
    },
  },
  hinglish: {
    rookie: {
      name: "Rookie Detective",
      difficulty: "Easy",
      tagline: "Detective banne ka pehla aasan case.",
      description:
        "Chhota case, saaf clues aur poori madad. Yahan aap seekhenge ki jhooth kaise pakda jaata hai aur killer tak kaise pahuncha jaata hai.",
      complexityLabel: "Guided",
      motiveComplexity: "Simple motives",
      alibiComplexity: "Simple alibis",
      features: [
        "Step-by-step guidance",
        "3 helpful hints",
        "1 clear fake clue",
        "Easy to follow evidence",
      ],
      guidance: [
        "Case file padho aur time of death yaad rakho.",
        "Har suspect se poocho ki woh kahan the aur victim ko kaise jaante the.",
        "Saare 5 clues dekho aur samjho ki woh kiski taraf point karte hain.",
        "Har alibi ko timeline se milao. Ek story match nahi karegi.",
        "Suspect, motive, clues aur apna reason dekar accusation karo.",
      ],
      questionPrompts: [
        "Jab murder hua tab aap kahan the?",
        "Aap victim ko kaise jaante the?",
        "Kya aapne kuch ajeeb dekha?",
        "Body milne se pehle aap kya kar rahe the?",
      ],
    },
    junior: {
      name: "Junior Detective",
      difficulty: "Medium",
      tagline: "Zyada suspects, zyada jhooth, zyada dimaag.",
      description:
        "Is case mein zyada log aur uljhi hui kahaniyan hain. Kuch clues aapko confuse karenge, isliye sabki baatein dhyan se milao.",
      complexityLabel: "Medium",
      motiveComplexity: "Ek se zyada possible motives",
      alibiComplexity: "Kuch stories match nahi karti",
      features: [
        "Halka guidance aur question ideas",
        "Sirf 2 hints",
        "2 fake clues",
        "Kuch suspects sach chhupa rahe hain",
      ],
      guidance: [
        "Har suspect se baat karo aur jo woh kahein use likh lo.",
        "Aisi stories dhoondo jo match nahi karti. Har jhooth murder nahi hota.",
        "Hints tabhi lo jab sach mein zaroorat ho.",
      ],
      questionPrompts: [
        "Aapki story kisi aur se match nahi karti. Asal mein kya hua tha?",
        "Aap kya chhupa rahe ho?",
        "Murder se pehle victim ke kareeb kaun tha?",
      ],
    },
    senior: {
      name: "Senior Detective",
      difficulty: "Hard",
      tagline: "Clues tricky tarike se connect hote hain.",
      description:
        "Mushkil case, kai suspects aur chhipe rishte. Aapko clues ko aapas mein jodna hoga aur smart jhooth pakadne honge.",
      complexityLabel: "Hard",
      motiveComplexity: "Gehre aur connected motives",
      alibiComplexity: "Tricky overlapping alibis",
      features: [
        "Lagbhag koi guidance nahi",
        "Sirf 1 hint",
        "3 fake clues",
        "Clues milkar hi matlab rakhte hain",
      ],
      guidance: [],
      questionPrompts: ["Batao aap exactly kahan the, minute by minute."],
    },
    master: {
      name: "Master Detective",
      difficulty: "Expert",
      tagline: "Sirf sabse tez dimaag wala detective ise solve kar sakta hai.",
      description:
        "Sabse mushkil case. Kai suspects, kai clues aur dher saare jhooth. Koi hint nahi aur bahut kam sawaal. Har clue matter karta hai.",
      complexityLabel: "Expert",
      motiveComplexity: "Hidden motives",
      alibiComplexity: "Complex timelines",
      features: [
        "15+ clues jodne ke liye",
        "Na hints, na checklist",
        "Sirf 12 questions",
        "4 fake clues aur hidden relationships",
      ],
      guidance: [],
      questionPrompts: [],
    },
  },
};

module.exports = {
  LANGUAGES,
  normalizeLanguage,
  languageLabel,
  languageDirective,
  localized,
  DIFFICULTY_TEXT,
};
