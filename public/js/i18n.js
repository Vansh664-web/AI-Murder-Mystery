/* Player-facing language support: English, Hindi (Devanagari) and Hinglish. */
"use strict";

window.MM = window.MM || {};

(function (MM) {
  const LANGUAGES = [
    { id: "en", label: "English", short: "EN" },
    { id: "hi", label: "हिन्दी", short: "हि" },
    { id: "hinglish", label: "Hinglish", short: "HI" },
  ];
  const STORAGE_KEY = "mm.language";

  function normalize(value) {
    const raw = String(value || "").trim().toLowerCase();
    if (raw === "hi" || raw === "hindi" || raw.startsWith("hi-")) return "hi";
    if (raw === "hinglish" || raw === "hi-latn" || raw === "roman-hindi") return "hinglish";
    return "en";
  }

  function initialLanguage() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return normalize(saved);
    } catch (_) {
      /* storage may be blocked */
    }
    const nav = String((navigator.languages && navigator.languages[0]) || navigator.language || "en");
    return normalize(nav);
  }

  const STRINGS = {
    hi: {
      /* Brand + navigation */
      "Murder Mystery": "मर्डर मिस्ट्री",
      "A fun AI detective game": "एक मज़ेदार AI जासूसी गेम",
      "AI live": "AI लाइव",
      "Local simulation": "लोकल सिमुलेशन",
      "Settings": "सेटिंग्स",
      "Detective stats": "जासूसी आँकड़े",
      "Archive": "आर्काइव",
      "Home": "होम",
      "Begin investigation": "जाँच शुरू करें",
      "Back to the title": "शुरुआत पर वापस",
      "Close": "बंद करें",
      "Done": "हो गया",
      "Cancel": "रद्द करें",
      "Try again": "फिर कोशिश करें",
      "Choose a level": "लेवल चुनें",
      "Language": "भाषा",
      "English": "अंग्रेज़ी",
      "Hinglish": "हिंग्लिश",

      /* Home */
      "Solve a murder mystery · Question suspects · 4 difficulty levels":
        "हत्या का रहस्य सुलझाएँ · संदिग्धों से पूछताछ करें · 4 कठिनाई स्तर",
      "Every": "हर",
      "suspect": "संदिग्ध",
      "has a secret.": "के पास एक राज़ है।",
      "A murder has happened. Everyone has a story, but one person is lying. Ask questions, study the clues, and find the real killer.":
        "एक हत्या हुई है। सबकी अपनी कहानी है, लेकिन एक व्यक्ति झूठ बोल रहा है। सवाल पूछें, सुराग पढ़ें और असली कातिल को पकड़ें।",
      "Start a case": "केस शुरू करें",
      "How to play": "कैसे खेलें",
      "Fair case, no cheating": "निष्पक्ष केस, कोई धोखा नहीं",
      "Ask suspects questions": "संदिग्धों से सवाल पूछें",
      "Prove your answer with clues": "सुरागों से अपनी बात साबित करें",
      "Sample case file": "नमूना केस फाइल",
      "Case File · 001": "केस फाइल · 001",
      "SEALED": "सीलबंद",
      "The Last Chorus": "द लास्ट कोरस",
      "A grand theatre, after the last show.": "एक भव्य थिएटर, आखिरी शो के बाद।",
      "Victim": "मृतक",
      "A famous conductor": "एक मशहूर कंडक्टर",
      "Found": "मिला",
      "Dressing room, 11:07 PM": "ड्रेसिंग रूम, रात 11:07",
      "Cause": "कारण",
      "Poison in a drink": "पेय में ज़हर",
      "Suspects": "संदिग्ध",
      "suspects": "संदिग्ध",
      "Suspect": "संदिग्ध",
      "Reasoning": "तर्क",
      "Case": "केस",
      "Score": "स्कोर",
      "score": "स्कोर",
      "Exhibit": "सबूत",
      "All": "सभी",
      "3 to 10, based on level": "लेवल के हिसाब से 3 से 10",
      "Killer": "कातिल",
      "Open the case": "केस खोलें",
      "Four steps. One killer.": "चार कदम। एक कातिल।",
      "No guessing. Read the case, ask good questions, check the clues, and prove who did it.":
        "अंदाज़ा नहीं। केस पढ़ें, समझदारी से सवाल पूछें, सुराग जाँचें और साबित करें कि किसने किया।",
      "Read the case": "केस पढ़ें",
      "Learn about the victim, the time of death, and what happened that night.":
        "मृतक, मौत का समय और उस रात क्या हुआ, यह जानें।",
      "Ask questions": "सवाल पूछें",
      "Talk to every suspect. Ask smart questions to catch lies and secrets.":
        "हर संदिग्ध से बात करें। झूठ और राज़ पकड़ने के लिए समझदारी से सवाल पूछें।",
      "Check the clues": "सुराग जाँचें",
      "Match clues with each suspect's story. Some clues make sense only when you connect them.":
        "सुरागों को हर संदिग्ध की कहानी से मिलाएँ। कुछ सुराग तभी समझ आते हैं जब आप उन्हें जोड़ते हैं।",
      "Make your accusation": "आरोप लगाएँ",
      "Name the killer, explain the motive, pick your clues, and tell us your reason.":
        "कातिल का नाम बताएँ, इरादा समझाएँ, सुराग चुनें और अपना कारण बताएँ।",
      "Choose your level": "अपना लेवल चुनें",
      "Four ways to play.": "खेलने के चार तरीके।",
      "See all levels": "सभी लेवल देखें",
      "Your cases": "आपके केस",
      "Recent cases.": "हाल के केस।",
      "All cases": "सभी केस",
      "No cases yet": "अभी कोई केस नहीं",
      "Start a case and it will show up here.": "केस शुरू करें, वह यहाँ दिखेगा।",
      "Untitled case": "बिना नाम का केस",
      "Closed": "बंद",
      "Open": "खुला",
      "Review": "दोबारा देखें",
      "Resume": "जारी रखें",
      "Step 01": "कदम 01",
      "Step 02": "कदम 02",
      "Step 03": "कदम 03",
      "Step 04": "कदम 04",
      "Loading levels…": "लेवल लोड हो रहे हैं…",

      /* Levels + archive */
      "Select an investigation level": "जाँच का लेवल चुनें",
      "Pick your challenge.": "अपनी चुनौती चुनें।",
      "Every case is fair and can be solved. Higher levels just hide the truth better.":
        "हर केस निष्पक्ष है और सुलझाया जा सकता है। ऊँचे लेवल सच को बेहतर छिपाते हैं।",
      "Could not load levels.": "लेवल लोड नहीं हो सके।",
      "The killer is fixed before the first question. Generated cases are validated server-side.":
        "पहले सवाल से पहले ही कातिल तय हो जाता है। बने हुए केस सर्वर पर जाँचे जाते हैं।",
      "AI generation active": "AI जनरेशन चालू है",
      "No API key needed · local engine active": "API key की ज़रूरत नहीं · लोकल इंजन चालू",
      "Hints": "संकेत",
      "Questions": "सवाल",
      "Red herrings": "झूठे सुराग",
      "Guidance": "मार्गदर्शन",
      "Guided": "मार्गदर्शित",
      "None": "कोई नहीं",
      "Complexity": "जटिलता",
      "Every file you have opened.": "आपकी खोली हुई हर फाइल।",
      "Closed cases keep their verdict and full solution. Open cases resume exactly where you left them, including questions already spent.":
        "बंद केस अपना फैसला और पूरा हल रखते हैं। खुले केस वहीं से शुरू होते हैं जहाँ आपने छोड़े थे, खर्च हुए सवालों सहित।",
      "No case files yet": "अभी कोई केस फाइल नहीं",
      "Open an investigation and it will be filed here.": "जाँच शुरू करें, वह यहाँ दर्ज होगी।",
      "Review verdict": "फैसला देखें",
      "opened": "खोला गया",

      /* Loading + errors */
      "Preparing the investigation": "जाँच की तैयारी",
      "Building your case file": "आपकी केस फाइल बन रही है",
      "Writing suspects, planting clues and locking the killer before you see a single page. This usually takes a few seconds.":
        "एक भी पन्ना देखने से पहले संदिग्ध लिखे जा रहे हैं, सुराग बिछाए जा रहे हैं और कातिल तय हो रहा है। इसमें आमतौर पर कुछ सेकंड लगते हैं।",
      "Securing the scene": "घटनास्थल सुरक्षित किया जा रहा है",
      "Building the cast": "किरदार तैयार हो रहे हैं",
      "Planting the evidence": "सबूत बिछाए जा रहे हैं",
      "Locking the solution": "हल तय किया जा रहा है",
      "Validating the case file": "केस फाइल जाँची जा रही है",
      "The real answer is kept secret on the server until you finish the case.":
        "असली जवाब केस पूरा होने तक सर्वर पर गुप्त रहता है।",
      "Opening the case file…": "केस फाइल खुल रही है…",
      "Case file unavailable": "केस फाइल उपलब्ध नहीं",
      "The trail went cold.": "सुराग ठंडा पड़ गया।",
      "Something went wrong while loading this case.": "यह केस लोड करते समय कुछ गलत हुआ।",
      "That page is not part of this case file.": "वह पेज इस केस फाइल का हिस्सा नहीं है।",
      "Wrong door, Detective.": "गलत दरवाज़ा, जासूस।",
      "Start a new case": "नया केस शुरू करें",
      "This case file has expired or is no longer on the server. Start a new case.":
        "यह केस फाइल खत्म हो गई है या सर्वर पर नहीं है। नया केस शुरू करें।",
      "This case file could not be verified. Start a new case.":
        "यह केस फाइल सत्यापित नहीं हो सकी। नया केस शुरू करें।",
      "Too many requests. Wait a moment and try again.": "बहुत ज़्यादा अनुरोध। थोड़ा रुककर फिर कोशिश करें।",
      "Cannot reach the case server. Is it still running?": "केस सर्वर तक नहीं पहुँच सके। क्या वह चल रहा है?",
      "The case would not write itself.": "केस खुद नहीं लिखा जा सका।",
      "The file would not open.": "फाइल नहीं खुल सकी।",
      "Case generation failed": "केस बनाना विफल",
      "Server offline": "सर्वर ऑफलाइन",
      "The agency is dark.": "एजेंसी में अंधेरा है।",

      /* Case shell */
      "Case file": "केस फाइल",
      "Closed case": "बंद केस",
      "Briefing": "ब्रीफिंग",
      "Evidence": "सबूत",
      "Board": "बोर्ड",
      "Interrogation": "पूछताछ",
      "Accuse": "आरोप",
      "Verdict": "फैसला",
      "Case sections": "केस के हिस्से",
      "questions": "सवाल",
      "hints": "संकेत",
      "clues": "सुराग",
      "The victim": "मृतक",
      "Time of death": "मौत का समय",
      "Body found": "शव मिला",
      "Murder window": "हत्या का समय",
      "Established timeline": "तय टाइमलाइन",
      "What we know so far.": "अब तक जो हम जानते हैं।",
      "Persons of interest": "संदिग्ध लोग",
      "Open suspect files": "संदिग्ध फाइलें खोलें",
      "Interrogate": "पूछताछ करें",
      "Investigation status": "जाँच की स्थिति",
      "Your progress": "आपकी प्रगति",
      "Questions left": "बचे सवाल",
      "Hints left": "बचे संकेत",
      "Suspects interviewed": "पूछताछ किए संदिग्ध",
      "Clues reviewed": "देखे गए सुराग",
      "Evidence chain": "सबूत की श्रृंखला",
      "exhibits": "सबूत",
      "No hints in this level": "इस लेवल में कोई संकेत नहीं",
      "This is the hardest level. There are no hints, so the clues must guide you.":
        "यह सबसे कठिन लेवल है। कोई संकेत नहीं, इसलिए सुराग ही रास्ता दिखाएँगे।",
      "Need help? Use a hint. Hints never tell you the killer.":
        "मदद चाहिए? संकेत लें। संकेत कभी कातिल नहीं बताते।",
      "Request a hint": "संकेत लें",
      "No hints left": "संकेत खत्म",
      "Hint added to your file.": "संकेत आपकी फाइल में जुड़ गया।",
      "Guided checklist": "मार्गदर्शित चेकलिस्ट",
      "How to work this case.": "इस केस पर कैसे काम करें।",
      "No help here": "यहाँ कोई मदद नहीं",
      "This level gives you almost no help. Use the timeline, suspect stories, and clues to solve it yourself.":
        "यह लेवल लगभग कोई मदद नहीं देता। टाइमलाइन, संदिग्धों की कहानियाँ और सुराग खुद जोड़कर हल करें।",
      "Detective notes": "जासूसी नोट्स",
      "Private notes are saved locally for this case.": "निजी नोट्स इस केस के लिए इसी डिवाइस पर सेव होते हैं।",
      "Write observations, contradictions, timelines...": "अवलोकन, विरोधाभास, टाइमलाइन लिखें...",
      "Save notes": "नोट्स सेव करें",
      "Notes saved.": "नोट्स सेव हो गए।",
      "Fair case promise": "निष्पक्ष केस का वादा",
      "The killer was chosen before you started. Every real clue points to the same person, and fake clues have simple explanations.":
        "कातिल आपके शुरू करने से पहले चुना गया था। हर असली सुराग एक ही व्यक्ति की ओर इशारा करता है, और झूठे सुरागों की सीधी वजह होती है।",
      "Accuse a suspect": "संदिग्ध पर आरोप लगाएँ",
      "After you accuse, the case is closed.": "आरोप लगाने के बाद केस बंद हो जाता है।",
      "Do not trust every story. Mark the suspects who look suspicious.":
        "हर कहानी पर भरोसा न करें। जो संदिग्ध शक जगाएँ उन्हें चिह्नित करें।",
      "Claims": "दावा",
      "Possible motive:": "संभावित इरादा:",
      "Continue interview": "पूछताछ जारी रखें",
      "Clues and evidence": "सुराग और सबूत",
      "No clue is decorative. Some mean nothing alone and everything in combination.":
        "कोई सुराग सजावट नहीं है। कुछ अकेले कुछ नहीं कहते, मिलकर सब कुछ कहते हैं।",
      "Filter evidence": "सबूत फ़िल्टर करें",
      "Unreviewed": "न देखे गए",
      "No exhibits in this filter": "इस फ़िल्टर में कोई सबूत नहीं",
      "Switch back to all evidence to keep working.": "काम जारी रखने के लिए सभी सबूत पर वापस जाएँ।",
      "Mark reviewed": "देखा हुआ चिह्नित करें",
      "Reviewed": "देखा गया",
      "Detective": "जासूस",
      "Select a suspect": "संदिग्ध चुनें",
      "Choose someone to question": "पूछताछ के लिए किसी को चुनें",
      "Pick a suspect.": "संदिग्ध चुनें।",
      "Their file is on the left.": "उनकी फाइल बाईं ओर है।",
      "No questions left. Review the evidence and make your accusation.":
        "सवाल खत्म। सबूत देखें और आरोप लगाएँ।",
      "Ask": "पूछें",
      "Suspects answer in character": "संदिग्ध अपने किरदार में जवाब देते हैं",
      "Final accusation": "अंतिम आरोप",
      "Name the killer. Then prove it.": "कातिल का नाम बताएँ। फिर साबित करें।",
      "This closes the case. You must pick a suspect, give a motive, choose clues, and explain your reason. A right guess with weak proof will get a low score.":
        "इससे केस बंद हो जाता है। संदिग्ध चुनें, इरादा बताएँ, सुराग चुनें और अपना कारण समझाएँ। सही अंदाज़ा पर कमज़ोर सबूत से कम अंक मिलेंगे।",
      "Pick one": "एक चुनें",
      "What was the motive?": "इरादा क्या था?",
      "Be clear": "साफ़ बताएँ",
      "Why did they do it?": "उन्होंने क्यों किया?",
      "Do not just say they hated the victim. Explain the real reason.":
        "सिर्फ यह न कहें कि वे मृतक से नफरत करते थे। असली वजह समझाएँ।",
      "A clear motive can give you up to 20 points.": "साफ़ इरादा आपको 20 अंक तक दे सकता है।",
      "Which clues support your answer?": "कौन से सुराग आपके जवाब को सहारा देते हैं?",
      "Pick all that fit": "जो भी मेल खाएँ, सब चुनें",
      "Explain your thinking.": "अपनी सोच समझाएँ।",
      "Clue → chance → reason": "सुराग → मौका → वजह",
      "Your explanation": "आपकी व्याख्या",
      "Explain the timeline. Whose story breaks? Which clue puts the killer at the scene? Why are the others not guilty?":
        "टाइमलाइन समझाएँ। किसकी कहानी टूटती है? कौन सा सुराग कातिल को घटनास्थल पर रखता है? बाकी बेकसूर क्यों हैं?",
      "Use clues and the timeline, not just guessing. Up to 15 points.":
        "सिर्फ अंदाज़ा नहीं, सुराग और टाइमलाइन का इस्तेमाल करें। 15 अंक तक।",
      "After you submit, the case closes and the full answer is shown. You cannot accuse again.":
        "जमा करने के बाद केस बंद हो जाएगा और पूरा जवाब दिखेगा। दोबारा आरोप नहीं लगा सकते।",
      "Submit accusation": "आरोप जमा करें",
      "Judging…": "फैसला हो रहा है…",
      "Judging the case…": "केस पर फैसला हो रहा है…",
      "of 100": "में से 100",
      "Case closed": "केस बंद",
      "Case closed · wrong person": "केस बंद · गलत व्यक्ति",
      "Change level": "लेवल बदलें",
      "Copy case card": "केस कार्ड कॉपी करें",
      "Final score": "अंतिम स्कोर",
      "Correct killer identified.": "सही कातिल पहचाना गया।",
      "Wrong person accused.": "गलत व्यक्ति पर आरोप लगा।",
      "How precisely you named the pressure behind the murder.":
        "आपने हत्या के पीछे का दबाव कितनी सटीकता से बताया।",
      "How logically the clues and timeline connect.": "सुराग और टाइमलाइन कितने तार्किक ढंग से जुड़ते हैं।",
      "The full answer": "पूरा जवाब",
      "the killer": "कातिल",
      "Motive": "इरादा",
      "What really happened": "असल में क्या हुआ",
      "The clue chain": "सुरागों की श्रृंखला",
      "Why the fake clues were tricky": "झूठे सुराग क्यों उलझाते थे",
      "No red herrings in this case.": "इस केस में कोई झूठा सुराग नहीं।",
      "Case review": "केस की समीक्षा",
      "Questions used": "इस्तेमाल किए सवाल",
      "Hints used": "इस्तेमाल किए संकेत",
      "Scored by": "स्कोर दिया",
      "Local rubric": "लोकल रूब्रिक",
      "Timeline": "टाइमलाइन",
      "The verdict is ready": "फैसला तैयार है",
      "Make your accusation to close the case and see the full answer.":
        "केस बंद करने और पूरा जवाब देखने के लिए आरोप लगाएँ।",
      "Investigation board": "जाँच बोर्ड",
      "Connect clues to suspects.": "सुरागों को संदिग्धों से जोड़ें।",
      "This is your theory board. Link evidence to suspects to track your case. It does not accuse anyone.":
        "यह आपका थ्योरी बोर्ड है। केस ट्रैक करने के लिए सबूत संदिग्धों से जोड़ें। इससे किसी पर आरोप नहीं लगता।",
      "Unlink": "जोड़ हटाएँ",
      "Link": "जोड़ें",
      "No clues linked yet": "अभी कोई सुराग नहीं जुड़ा",
      "Timeline reconstruction": "टाइमलाइन फिर से बनाएँ",
      "Rebuild the night.": "उस रात को फिर से जोड़ें।",
      "Compare public alibis with the known timeline. Write your own reconstruction in notes.":
        "सार्वजनिक अलिबी की तय टाइमलाइन से तुलना करें। अपनी बनाई टाइमलाइन नोट्स में लिखें।",
      "Contradiction hints": "विरोधाभास संकेत",
      "These hints are based on public case info only. They never reveal the killer.":
        "ये संकेत सिर्फ सार्वजनिक केस जानकारी पर हैं। ये कातिल कभी नहीं बताते।",
      "No obvious public contradictions detected yet. Keep questioning suspects.":
        "अभी कोई साफ सार्वजनिक विरोधाभास नहीं मिला। संदिग्धों से पूछताछ जारी रखें।",
      "Detective notebook": "जासूसी नोटबुक",
      "Your theory, contradictions, and timeline notes (saved locally).":
        "आपकी थ्योरी, विरोधाभास और टाइमलाइन नोट्स (इसी डिवाइस पर सेव)।",
      "Opening the file": "फाइल खुल रही है",
      "Verifying the case, restoring your progress and loading the evidence.":
        "केस जाँचा जा रहा है, प्रगति बहाल हो रही है और सबूत लोड हो रहे हैं।",
      "Verifying case integrity": "केस की सत्यता जाँची जा रही है",
      "Loading the briefing": "ब्रीफिंग लोड हो रही है",
      "Restoring your progress": "आपकी प्रगति बहाल हो रही है",
      "Opening the file": "फाइल खुल रही है",
      "Generating a new case": "नया केस बन रहा है",
      "Choosing the cast, locking the killer, planting the clues and checking that every piece fits. The solution never touches your browser.":
        "किरदार चुने जा रहे हैं, कातिल तय हो रहा है, सुराग बिछाए जा रहे हैं और हर हिस्सा जाँचा जा रहा है। हल आपके ब्राउज़र तक नहीं आता।",
      "Casting the suspects": "संदिग्ध चुने जा रहे हैं",
      "Planting evidence and red herrings": "सबूत और झूठे सुराग बिछाए जा रहे हैं",
      "Locking the killer": "कातिल तय किया जा रहा है",
      "Gemini is writing this case. It can take 20-40 seconds. If the model fails, the local engine takes over automatically.":
        "Gemini यह केस लिख रहा है। इसमें 20-40 सेकंड लग सकते हैं। मॉडल विफल होने पर लोकल इंजन खुद संभाल लेता है।",
      "No API key is configured, so the built-in local engine is writing this case. It takes a few seconds and needs no network.":
        "कोई API key सेट नहीं है, इसलिए बिल्ट-इन लोकल इंजन केस लिख रहा है। इसमें कुछ सेकंड लगते हैं और नेटवर्क की ज़रूरत नहीं।",
      "Source: Gemini-assisted generation": "स्रोत: Gemini की मदद से बना",
      "Source: Local case engine": "स्रोत: लोकल केस इंजन",

      /* Settings + stats */
      "Case controls": "केस कंट्रोल",
      "Choose the language for the interface and new cases": "इंटरफ़ेस और नए केस के लिए भाषा चुनें",
      "Audio, visuals, and game preferences. API keys stay on the server only.":
        "ऑडियो, दिखावट और गेम की पसंद। API keys सिर्फ सर्वर पर रहती हैं।",
      "AI engine": "AI इंजन",
      "Gemini configured": "Gemini सेट है",
      "Local simulation mode": "लोकल सिमुलेशन मोड",
      "Live": "लाइव",
      "Local": "लोकल",
      "Audio": "ऑडियो",
      "Master mute/unmute": "पूरा ऑडियो बंद/चालू",
      "Muted": "बंद",
      "On": "चालू",
      "Off": "बंद",
      "Master volume": "कुल आवाज़",
      "Overall audio level": "कुल ऑडियो स्तर",
      "Music volume": "संगीत की आवाज़",
      "Background suspense music": "बैकग्राउंड सस्पेंस संगीत",
      "SFX volume": "प्रभावों की आवाज़",
      "Buttons, clues, verdicts": "बटन, सुराग, फैसले",
      "Animations": "एनिमेशन",
      "Cinematic transitions and reveals": "सिनेमाई ट्रांज़िशन और रिवील",
      "Detective profile": "जासूसी प्रोफाइल",
      "Your investigation record, ranking, and achievements.":
        "आपका जाँच रिकॉर्ड, रैंक और उपलब्धियाँ।",
      "Solved": "सुलझाए",
      "Average": "औसत",
      "Best": "सर्वश्रेष्ठ",
      "Performance report": "प्रदर्शन रिपोर्ट",
      "Achievements": "उपलब्धियाँ",
      "No achievements yet.": "अभी कोई उपलब्धि नहीं।",
      "Recent cases": "हाल के केस",
      "No solved cases yet.": "अभी कोई केस सुलझा नहीं।",
      "Correct": "सही",
      "Incorrect": "गलत",
      "New Recruit": "नया रिक्रूट",
      "Rookie Detective": "रूकी जासूस",
      "Junior Detective": "जूनियर जासूस",
      "Senior Detective": "सीनियर जासूस",
      "Master Detective": "मास्टर जासूस",
      "Case Officer": "केस अफसर",
      "Senior Investigator": "सीनियर इन्वेस्टिगेटर",
      "Master Sleuth": "मास्टर स्लूथ",

      /* Toasts */
      "Ask a real question.": "असली सवाल पूछें।",
      "Keep the question under 500 characters.": "सवाल 500 अक्षरों से छोटा रखें।",
      "Choose a suspect.": "संदिग्ध चुनें।",
      "Explain the motive.": "इरादा समझाएँ।",
      "Select at least one supporting clue.": "कम से कम एक सहायक सुराग चुनें।",
      "Explain your reasoning in at least a sentence.": "अपना कारण कम से कम एक वाक्य में समझाएँ।",
      "Copied to clipboard.": "क्लिपबोर्ड पर कॉपी हो गया।",
      "Could not copy.": "कॉपी नहीं हो सका।",
      "No cases yet.": "अभी कोई केस नहीं।",
    },

    hinglish: {
      /* Brand + navigation */
      "A fun AI detective game": "Ek mazedaar AI detective game",
      "AI live": "AI live",
      "Local simulation": "Local simulation",
      "Settings": "Settings",
      "Detective stats": "Detective stats",
      "Archive": "Archive",
      "Home": "Home",
      "Begin investigation": "Investigation shuru karein",
      "Back to the title": "Title par wapas",
      "Close": "Band karein",
      "Done": "Ho gaya",
      "Cancel": "Cancel",
      "Try again": "Phir try karein",
      "Choose a level": "Level chunein",
      "Language": "Bhasha",
      "English": "English",
      "Hinglish": "Hinglish",

      /* Home */
      "Solve a murder mystery · Question suspects · 4 difficulty levels":
        "Murder mystery solve karo · Suspects se poochho · 4 difficulty levels",
      "Every": "Har",
      "suspect": "suspect",
      "has a secret.": "ke paas ek secret hai.",
      "A murder has happened. Everyone has a story, but one person is lying. Ask questions, study the clues, and find the real killer.":
        "Ek murder hua hai. Sabki apni kahani hai, lekin ek insaan jhooth bol raha hai. Sawaal poochho, clues padho aur asli killer ko pakdo.",
      "Start a case": "Case shuru karein",
      "How to play": "Kaise khelein",
      "Fair case, no cheating": "Fair case, koi cheating nahi",
      "Ask suspects questions": "Suspects se sawaal poochho",
      "Prove your answer with clues": "Clues se apni baat prove karein",
      "Sample case file": "Sample case file",
      "Case File · 001": "Case File · 001",
      "SEALED": "SEALED",
      "The Last Chorus": "The Last Chorus",
      "A grand theatre, after the last show.": "Ek grand theatre, last show ke baad.",
      "Victim": "Victim",
      "A famous conductor": "Ek famous conductor",
      "Found": "Mila",
      "Dressing room, 11:07 PM": "Dressing room, raat 11:07",
      "Cause": "Wajah",
      "Poison in a drink": "Drink mein zeher",
      "Suspects": "Suspects",
      "3 to 10, based on level": "Level ke hisaab se 3 se 10",
      "Killer": "Killer",
      "Open the case": "Case kholein",
      "Four steps. One killer.": "Chaar kadam. Ek killer.",
      "No guessing. Read the case, ask good questions, check the clues, and prove who did it.":
        "Andaza nahi. Case padho, smart sawaal poochho, clues check karo aur prove karo kisne kiya.",
      "Read the case": "Case padho",
      "Learn about the victim, the time of death, and what happened that night.":
        "Victim, time of death aur us raat kya hua, yeh jaano.",
      "Ask questions": "Sawaal poochho",
      "Talk to every suspect. Ask smart questions to catch lies and secrets.":
        "Har suspect se baat karo. Jhooth aur secrets pakadne ke liye smart sawaal poochho.",
      "Check the clues": "Clues check karo",
      "Match clues with each suspect's story. Some clues make sense only when you connect them.":
        "Clues ko har suspect ki story se milao. Kuch clues tabhi samajh aate hain jab unhe jodo.",
      "Make your accusation": "Accusation karo",
      "Name the killer, explain the motive, pick your clues, and tell us your reason.":
        "Killer ka naam batao, motive samjhao, clues chuno aur apna reason batao.",
      "Choose your level": "Apna level chuno",
      "Four ways to play.": "Khelne ke chaar tarike.",
      "See all levels": "Saare levels dekho",
      "Your cases": "Aapke cases",
      "Recent cases.": "Recent cases.",
      "All cases": "Saare cases",
      "No cases yet": "Abhi koi case nahi",
      "Start a case and it will show up here.": "Case shuru karo, woh yahan dikhega.",
      "Untitled case": "Bina naam ka case",
      "Closed": "Closed",
      "Open": "Open",
      "Review": "Review",
      "Resume": "Resume",
      "Step 01": "Step 01",
      "Step 02": "Step 02",
      "Step 03": "Step 03",
      "Step 04": "Step 04",
      "Loading levels…": "Levels load ho rahe hain…",

      /* Levels + archive */
      "Select an investigation level": "Investigation level chuno",
      "Pick your challenge.": "Apni challenge chuno.",
      "Every case is fair and can be solved. Higher levels just hide the truth better.":
        "Har case fair hai aur solve ho sakta hai. Higher levels sach ko better chhipate hain.",
      "Could not load levels.": "Levels load nahi ho sake.",
      "The killer is fixed before the first question. Generated cases are validated server-side.":
        "Pehle sawaal se pehle killer fix hota hai. Bane hue cases server par validate hote hain.",
      "AI generation active": "AI generation active",
      "No API key needed · local engine active": "API key ki zaroorat nahi · local engine active",
      "Hints": "Hints",
      "Questions": "Sawaal",
      "Red herrings": "Red herrings",
      "Guidance": "Guidance",
      "Guided": "Guided",
      "None": "Koi nahi",
      "Complexity": "Complexity",
      "Every file you have opened.": "Aapki kholi hui har file.",
      "Closed cases keep their verdict and full solution. Open cases resume exactly where you left them, including questions already spent.":
        "Closed cases apna verdict aur poora solution rakhte hain. Open cases wahin se resume hote hain jahan aapne chhode the, spent questions ke saath.",
      "No case files yet": "Abhi koi case file nahi",
      "Open an investigation and it will be filed here.": "Investigation shuru karo, woh yahan file hogi.",
      "Review verdict": "Verdict dekho",
      "opened": "khula",

      /* Loading + errors */
      "Preparing the investigation": "Investigation ki taiyari",
      "Building your case file": "Aapki case file ban rahi hai",
      "Writing suspects, planting clues and locking the killer before you see a single page. This usually takes a few seconds.":
        "Ek page dekhne se pehle suspects likhe ja rahe hain, clues bichhaye ja rahe hain aur killer lock ho raha hai. Ismein aam taur par kuch seconds lagte hain.",
      "Securing the scene": "Scene secure kiya ja raha hai",
      "Building the cast": "Cast banaya ja raha hai",
      "Planting the evidence": "Evidence bichhaya ja raha hai",
      "Locking the solution": "Solution lock kiya ja raha hai",
      "Validating the case file": "Case file validate ho rahi hai",
      "The real answer is kept secret on the server until you finish the case.":
        "Asli jawab case poora hone tak server par secret rehta hai.",
      "Opening the case file…": "Case file khul rahi hai…",
      "Case file unavailable": "Case file unavailable",
      "The trail went cold.": "Trail thanda pad gaya.",
      "Something went wrong while loading this case.": "Yeh case load karte waqt kuch galat hua.",
      "That page is not part of this case file.": "Woh page is case file ka hissa nahi hai.",
      "Wrong door, Detective.": "Galat darwaza, Detective.",
      "Start a new case": "Naya case shuru karein",
      "This case file has expired or is no longer on the server. Start a new case.":
        "Yeh case file expire ho gayi hai ya server par nahi hai. Naya case shuru karein.",
      "This case file could not be verified. Start a new case.":
        "Yeh case file verify nahi ho saki. Naya case shuru karein.",
      "Too many requests. Wait a moment and try again.": "Bahut zyada requests. Thoda ruk kar phir try karein.",
      "Cannot reach the case server. Is it still running?": "Case server tak nahi pahunch sake. Kya woh chal raha hai?",
      "The case would not write itself.": "Case khud nahi likha ja saka.",
      "The file would not open.": "File nahi khul saki.",
      "Case generation failed": "Case generation failed",
      "Server offline": "Server offline",
      "The agency is dark.": "Agency mein andhera hai.",

      /* Case shell */
      "Case file": "Case file",
      "Closed case": "Closed case",
      "Briefing": "Briefing",
      "Evidence": "Evidence",
      "Board": "Board",
      "Interrogation": "Interrogation",
      "Accuse": "Accuse",
      "Verdict": "Verdict",
      "Case sections": "Case sections",
      "questions": "sawaal",
      "hints": "hints",
      "clues": "clues",
      "The victim": "Victim",
      "Time of death": "Time of death",
      "Body found": "Body mili",
      "Murder window": "Murder window",
      "Established timeline": "Established timeline",
      "What we know so far.": "Ab tak kya jaante hain.",
      "Persons of interest": "Persons of interest",
      "Open suspect files": "Suspect files kholo",
      "Interrogate": "Interrogate karo",
      "Investigation status": "Investigation status",
      "Your progress": "Aapki progress",
      "Questions left": "Sawaal bache",
      "Hints left": "Hints bache",
      "Suspects interviewed": "Suspects se poochtaach",
      "Clues reviewed": "Clues dekhe",
      "Evidence chain": "Evidence chain",
      "exhibits": "exhibits",
      "No hints in this level": "Is level mein koi hint nahi",
      "This is the hardest level. There are no hints, so the clues must guide you.":
        "Yeh sabse mushkil level hai. Koi hint nahi, isliye clues hi raasta dikhayenge.",
      "Need help? Use a hint. Hints never tell you the killer.":
        "Madad chahiye? Hint lo. Hints kabhi killer nahi batate.",
      "Request a hint": "Hint lo",
      "No hints left": "Hints khatam",
      "Hint added to your file.": "Hint aapki file mein add ho gaya.",
      "Guided checklist": "Guided checklist",
      "How to work this case.": "Is case par kaise kaam karein.",
      "No help here": "Yahan koi madad nahi",
      "This level gives you almost no help. Use the timeline, suspect stories, and clues to solve it yourself.":
        "Yeh level lagbhag koi madad nahi deta. Timeline, suspect stories aur clues khud jodkar solve karo.",
      "Detective notes": "Detective notes",
      "Private notes are saved locally for this case.": "Private notes is case ke liye isi device par save hote hain.",
      "Write observations, contradictions, timelines...": "Observations, contradictions, timelines likho...",
      "Save notes": "Notes save karein",
      "Notes saved.": "Notes save ho gaye.",
      "Fair case promise": "Fair case promise",
      "The killer was chosen before you started. Every real clue points to the same person, and fake clues have simple explanations.":
        "Killer aapke shuru karne se pehle chuna gaya tha. Har asli clue ek hi insaan ki taraf point karta hai, aur fake clues ki simple wajah hoti hai.",
      "Accuse a suspect": "Suspect par accuse karein",
      "After you accuse, the case is closed.": "Accuse karne ke baad case closed ho jata hai.",
      "Do not trust every story. Mark the suspects who look suspicious.":
        "Har kahani par bharosa mat karo. Jo suspects suspicious lagein unhe mark karo.",
      "Claims": "Claim",
      "Possible motive:": "Possible motive:",
      "Continue interview": "Interview continue karo",
      "Clues and evidence": "Clues aur evidence",
      "No clue is decorative. Some mean nothing alone and everything in combination.":
        "Koi clue decoration nahi hai. Kuch akele kuch nahi kehte, milkar sab kuch kehte hain.",
      "Filter evidence": "Evidence filter karein",
      "Unreviewed": "Unreviewed",
      "No exhibits in this filter": "Is filter mein koi exhibit nahi",
      "Switch back to all evidence to keep working.": "Kaam continue karne ke liye all evidence par wapas jao.",
      "Mark reviewed": "Reviewed mark karein",
      "Reviewed": "Reviewed",
      "Detective": "Detective",
      "Select a suspect": "Suspect chuno",
      "Choose someone to question": "Poochtaach ke liye kisi ko chuno",
      "Pick a suspect.": "Suspect chuno.",
      "Their file is on the left.": "Unki file left mein hai.",
      "No questions left. Review the evidence and make your accusation.":
        "Sawaal khatam. Evidence dekho aur accusation karo.",
      "Ask": "Poochho",
      "Suspects answer in character": "Suspects apne character mein jawab dete hain",
      "Final accusation": "Final accusation",
      "Name the killer. Then prove it.": "Killer ka naam batao. Phir prove karo.",
      "This closes the case. You must pick a suspect, give a motive, choose clues, and explain your reason. A right guess with weak proof will get a low score.":
        "Isse case closed ho jata hai. Suspect chuno, motive do, clues chuno aur apna reason samjhao. Sahi andaza par weak proof se kam score milega.",
      "Pick one": "Ek chuno",
      "What was the motive?": "Motive kya tha?",
      "Be clear": "Clear batao",
      "Why did they do it?": "Unhone kyun kiya?",
      "Do not just say they hated the victim. Explain the real reason.":
        "Sirf yeh mat kaho ki woh victim se nafrat karte the. Asli wajah samjhao.",
      "A clear motive can give you up to 20 points.": "Clear motive aapko 20 points tak de sakta hai.",
      "Which clues support your answer?": "Kaunse clues aapke answer ko support karte hain?",
      "Pick all that fit": "Jo bhi fit ho, sab chuno",
      "Explain your thinking.": "Apni soch samjhao.",
      "Clue → chance → reason": "Clue → mauka → reason",
      "Your explanation": "Aapki explanation",
      "Explain the timeline. Whose story breaks? Which clue puts the killer at the scene? Why are the others not guilty?":
        "Timeline samjhao. Kiska story tootta hai? Kaunsa clue killer ko scene par rakhta hai? Baaki innocent kyun hain?",
      "Use clues and the timeline, not just guessing. Up to 15 points.":
        "Sirf andaza nahi, clues aur timeline use karo. 15 points tak.",
      "After you submit, the case closes and the full answer is shown. You cannot accuse again.":
        "Submit karne ke baad case closed ho jayega aur poora jawab dikhega. Dobara accuse nahi kar sakte.",
      "Submit accusation": "Accusation submit karein",
      "Judging…": "Judging…",
      "Judging the case…": "Case judge ho raha hai…",
      "of 100": "mein se 100",
      "Case closed": "Case closed",
      "Case closed · wrong person": "Case closed · galat insaan",
      "Change level": "Level badlein",
      "Copy case card": "Case card copy karein",
      "Final score": "Final score",
      "Correct killer identified.": "Sahi killer pehchana.",
      "Wrong person accused.": "Galat insaan par accuse kiya.",
      "How precisely you named the pressure behind the murder.":
        "Aapne murder ke peeche ka pressure kitne precisely bataya.",
      "How logically the clues and timeline connect.": "Clues aur timeline kitne logically connect hote hain.",
      "The full answer": "Poora jawab",
      "the killer": "killer",
      "Motive": "Motive",
      "What really happened": "Asal mein kya hua",
      "The clue chain": "Clues ki chain",
      "Why the fake clues were tricky": "Fake clues kyun tricky the",
      "No red herrings in this case.": "Is case mein koi red herring nahi.",
      "Case review": "Case review",
      "Questions used": "Sawaal use hue",
      "Hints used": "Hints use hue",
      "Scored by": "Score diya",
      "Local rubric": "Local rubric",
      "Timeline": "Timeline",
      "The verdict is ready": "Verdict ready hai",
      "Make your accusation to close the case and see the full answer.":
        "Case close karne aur poora jawab dekhne ke liye accusation karo.",
      "Investigation board": "Investigation board",
      "Connect clues to suspects.": "Clues ko suspects se jodo.",
      "This is your theory board. Link evidence to suspects to track your case. It does not accuse anyone.":
        "Yeh aapka theory board hai. Case track karne ke liye evidence ko suspects se link karo. Isse kisi par accuse nahi hota.",
      "Unlink": "Unlink",
      "Link": "Link",
      "No clues linked yet": "Abhi koi clue linked nahi",
      "Timeline reconstruction": "Timeline reconstruction",
      "Rebuild the night.": "Us raat ko phir se jodo.",
      "Compare public alibis with the known timeline. Write your own reconstruction in notes.":
        "Public alibis ko known timeline se compare karo. Apni banayi timeline notes mein likho.",
      "Contradiction hints": "Contradiction hints",
      "These hints are based on public case info only. They never reveal the killer.":
        "Yeh hints sirf public case info par hain. Yeh killer kabhi reveal nahi karte.",
      "No obvious public contradictions detected yet. Keep questioning suspects.":
        "Abhi koi clear public contradiction nahi mila. Suspects se poochtaach jaari rakho.",
      "Detective notebook": "Detective notebook",
      "Your theory, contradictions, and timeline notes (saved locally).":
        "Aapki theory, contradictions aur timeline notes (isi device par save).",
      "Opening the file": "File khul rahi hai",
      "Verifying the case, restoring your progress and loading the evidence.":
        "Case verify ho raha hai, progress restore ho rahi hai aur evidence load ho raha hai.",
      "Verifying case integrity": "Case integrity verify ho rahi hai",
      "Loading the briefing": "Briefing load ho rahi hai",
      "Restoring your progress": "Aapki progress restore ho rahi hai",
      "Generating a new case": "Naya case ban raha hai",
      "Choosing the cast, locking the killer, planting the clues and checking that every piece fits. The solution never touches your browser.":
        "Cast chuna ja raha hai, killer lock ho raha hai, clues bichhaye ja rahe hain aur har piece check ho raha hai. Solution aapke browser tak nahi aata.",
      "Casting the suspects": "Suspects cast ho rahe hain",
      "Planting evidence and red herrings": "Evidence aur red herrings bichhaye ja rahe hain",
      "Locking the killer": "Killer lock ho raha hai",
      "Gemini is writing this case. It can take 20-40 seconds. If the model fails, the local engine takes over automatically.":
        "Gemini yeh case likh raha hai. Ismein 20-40 seconds lag sakte hain. Model fail hone par local engine khud sambhal leta hai.",
      "No API key is configured, so the built-in local engine is writing this case. It takes a few seconds and needs no network.":
        "Koi API key set nahi hai, isliye built-in local engine case likh raha hai. Ismein kuch seconds lagte hain aur network ki zaroorat nahi.",
      "Source: Gemini-assisted generation": "Source: Gemini-assisted generation",
      "Source: Local case engine": "Source: Local case engine",

      /* Settings + stats */
      "Case controls": "Case controls",
      "Choose the language for the interface and new cases": "Interface aur naye cases ke liye bhasha chuno",
      "Audio, visuals, and game preferences. API keys stay on the server only.":
        "Audio, visuals aur game preferences. API keys sirf server par rehti hain.",
      "AI engine": "AI engine",
      "Gemini configured": "Gemini configured",
      "Local simulation mode": "Local simulation mode",
      "Live": "Live",
      "Local": "Local",
      "Audio": "Audio",
      "Master mute/unmute": "Master mute/unmute",
      "Muted": "Muted",
      "On": "On",
      "Off": "Off",
      "Master volume": "Master volume",
      "Overall audio level": "Overall audio level",
      "Music volume": "Music volume",
      "Background suspense music": "Background suspense music",
      "SFX volume": "SFX volume",
      "Buttons, clues, verdicts": "Buttons, clues, verdicts",
      "Animations": "Animations",
      "Cinematic transitions and reveals": "Cinematic transitions aur reveals",
      "Detective profile": "Detective profile",
      "Your investigation record, ranking, and achievements.":
        "Aapka investigation record, ranking aur achievements.",
      "Solved": "Solved",
      "Average": "Average",
      "Best": "Best",
      "Performance report": "Performance report",
      "Achievements": "Achievements",
      "No achievements yet.": "Abhi koi achievement nahi.",
      "Recent cases": "Recent cases",
      "No solved cases yet.": "Abhi koi case solve nahi hua.",
      "Correct": "Correct",
      "Incorrect": "Incorrect",

      /* Toasts */
      "Ask a real question.": "Asli sawaal poochho.",
      "Keep the question under 500 characters.": "Sawaal 500 characters se chhota rakho.",
      "Choose a suspect.": "Suspect chuno.",
      "Explain the motive.": "Motive samjhao.",
      "Select at least one supporting clue.": "Kam se kam ek supporting clue chuno.",
      "Explain your reasoning in at least a sentence.": "Apna reason kam se kam ek sentence mein samjhao.",
      "Copied to clipboard.": "Clipboard par copy ho gaya.",
      "Could not copy.": "Copy nahi ho saka.",
    },
  };

  const PATTERNS = [
    [/^Level 0(\d) · (.*)$/, (lang, m) => (lang === "hi" ? `लेवल 0${m[1]} · ${m[2]}` : `Level 0${m[1]} · ${m[2]}`)],
    [
      /^(\d+) suspects · (\d+) clues · (.*) hints$/,
      (lang, m) =>
        lang === "hi"
          ? `${m[1]} संदिग्ध · ${m[2]} सुराग · ${m[3]} संकेत`
          : `${m[1]} suspects · ${m[2]} clues · ${m[3]} hints`,
    ],
    [/^(\d+) of (\d+) hints left$/, (lang, m) => (lang === "hi" ? `${m[2]} में से ${m[1]} संकेत बचे` : `${m[1]} of ${m[2]} hints left`)],
    [/^(\d+) of (\d+) reviewed$/, (lang, m) => (lang === "hi" ? `${m[2]} में से ${m[1]} देखे गए` : `${m[1]} of ${m[2]} reviewed`)],
    [/^(\d+) questions left$/, (lang, m) => (lang === "hi" ? `${m[1]} सवाल बचे` : `${m[1]} sawaal bache`)],
    [/^(\d+) people with a reason to lie\.$/, (lang, m) => (lang === "hi" ? `${m[1]} लोगों के पास झूठ बोलने की वजह है।` : `${m[1]} logon ke paas jhooth bolne ki wajah hai.`)],
    [/^(\d+) suspects\. One of them is the killer\.$/, (lang, m) => (lang === "hi" ? `${m[1]} संदिग्ध। इनमें से एक कातिल है।` : `${m[1]} suspects. Inmein se ek killer hai.`)],
    [/^(\d+) clues\. Read them carefully\.$/, (lang, m) => (lang === "hi" ? `${m[1]} सुराग। इन्हें ध्यान से पढ़ें।` : `${m[1]} clues. Inhein dhyan se padho.`)],
    [/^(\d+) linked clue(s?)$/, (lang, m) => (lang === "hi" ? `${m[1]} सुराग जुड़े` : `${m[1]} clue linked`)],
    [/^Clues for (.+)$/, (lang, m) => (lang === "hi" ? `${m[1]} के सुराग` : `${m[1]} ke clues`)],
    [/^Who killed (.+)\?$/, (lang, m) => (lang === "hi" ? `${m[1]} को किसने मारा?` : `${m[1]} ko kisne maara?`)],
    [/^New (.+) case$/, (lang, m) => (lang === "hi" ? `नया ${m[1]} केस` : `Naya ${m[1]} case`)],
    [/^Why (.+) did not do it$/, (lang, m) => (lang === "hi" ? `${m[1]} ने ऐसा क्यों नहीं किया` : `${m[1]} ne aisa kyun nahi kiya`)],
    [/^(.+) is ready to talk\.$/, (lang, m) => (lang === "hi" ? `${m[1]} बात करने के लिए तैयार है।` : `${m[1]} baat karne ke liye ready hai.`)],
    [/^You accused (.+)\. Your proof is strong\.$/, (lang, m) => (lang === "hi" ? `आपने ${m[1]} पर आरोप लगाया। आपका सबूत मज़बूत है।` : `Aapne ${m[1]} par accuse kiya. Aapka proof strong hai.`)],
    [/^You accused (.+), but the clues point to someone else\.$/, (lang, m) => (lang === "hi" ? `आपने ${m[1]} पर आरोप लगाया, लेकिन सुराग किसी और की ओर इशारा करते हैं।` : `Aapne ${m[1]} par accuse kiya, lekin clues kisi aur ki taraf point karte hain.`)],
    [/^Question for (.+)$/, (lang, m) => (lang === "hi" ? `${m[1]} से सवाल` : `${m[1]} se sawaal`)],
    [/^Ask (.+) a direct question…$/, (lang, m) => (lang === "hi" ? `${m[1]} से सीधा सवाल पूछें…` : `${m[1]} se seedha sawaal poochho…`)],
    [/^(\d+) to (\d+), based on level$/, (lang, m) => (lang === "hi" ? `लेवल के हिसाब से ${m[1]} से ${m[2]}` : `Level ke hisaab se ${m[1]} se ${m[2]}`)],
    [/^Open (.+)$/, (lang, m) => (lang === "hi" ? `${m[1]} खोलें` : `${m[1]} kholo`)],
    [/^New (.+) case$/, (lang, m) => (lang === "hi" ? `नया ${m[1]} केस` : `Naya ${m[1]} case`)],
  ];

  function translate(text) {
    const lang = MM.language || "en";
    const value = String(text == null ? "" : text);
    if (lang === "en") return value;
    const dict = STRINGS[lang];
    if (!dict) return value;
    if (Object.prototype.hasOwnProperty.call(dict, value)) return dict[value];
    for (const [re, build] of PATTERNS) {
      const match = re.exec(value);
      if (match) return build(lang, match);
    }
    return value;
  }

  MM.languages = LANGUAGES;
  MM.language = initialLanguage();
  MM.t = translate;

  MM.setLanguage = function setLanguage(value) {
    MM.language = normalize(value);
    try {
      localStorage.setItem(STORAGE_KEY, MM.language);
    } catch (_) {
      /* ignore */
    }
    if (MM.settings) {
      MM.settings.language = MM.language;
      try {
        MM.saveSettings();
      } catch (_) {
        /* ignore */
      }
    }
    document.documentElement.lang = MM.language === "en" ? "en" : MM.language === "hi" ? "hi" : "hi-Latn";
    document.documentElement.setAttribute("data-language", MM.language);
  };

  MM.languageSelect = function languageSelect() {
    const options = LANGUAGES.map(
      (entry) => `<option value="${entry.id}" ${MM.language === entry.id ? "selected" : ""}>${entry.label}</option>`
    ).join("");
    return `<label class="lang-picker" title="${MM.t("Language")}" data-i18n-skip>
      <span class="sr-only">${MM.t("Language")}</span>
      <select data-language-select aria-label="${MM.t("Language")}">${options}</select>
    </label>`;
  };

  MM.errorText = function errorText(code, fallback) {
    const lang = MM.language;
    const messages = {
      hi: {
        NETWORK: "केस सर्वर तक नहीं पहुँच सके। कनेक्शन जाँचें और फिर कोशिश करें।",
        RATE_LIMITED: "बहुत ज़्यादा अनुरोध। थोड़ा रुककर फिर कोशिश करें।",
        CASE_NOT_FOUND: "यह केस फाइल खत्म हो गई है या सर्वर पर नहीं है। नया केस शुरू करें।",
        CASE_TOKEN_INVALID: "यह केस फाइल सत्यापित नहीं हो सकी। नया केस शुरू करें।",
        CASE_TOKEN_MISMATCH: "यह केस फाइल सत्यापित नहीं हो सकी। नया केस शुरू करें।",
        AI_UNAVAILABLE: "AI अभी व्यस्त है। लोकल इंजन से कोशिश हो रही है।",
        GEMINI_NOT_CONFIGURED: "AI सेट नहीं है। लोकल इंजन इस्तेमाल हो रहा है।",
      },
      hinglish: {
        NETWORK: "Case server tak nahi pahunch sake. Connection check karke phir try karein.",
        RATE_LIMITED: "Bahut zyada requests. Thoda ruk kar phir try karein.",
        CASE_NOT_FOUND: "Yeh case file expire ho gayi hai ya server par nahi hai. Naya case shuru karein.",
        CASE_TOKEN_INVALID: "Yeh case file verify nahi ho saki. Naya case shuru karein.",
        CASE_TOKEN_MISMATCH: "Yeh case file verify nahi ho saki. Naya case shuru karein.",
        AI_UNAVAILABLE: "AI abhi busy hai. Local engine se try ho raha hai.",
        GEMINI_NOT_CONFIGURED: "AI set nahi hai. Local engine use ho raha hai.",
      },
    };
    const table = messages[lang];
    return (table && table[code]) || fallback;
  };

  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA"]);

  function translateTextNode(node) {
    const raw = node.nodeValue;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 400) return;
    const translated = translate(trimmed);
    if (translated === trimmed) return;
    node.nodeValue = raw.replace(trimmed, translated);
  }

  MM.localizeDom = function localizeDom(root) {
    if (!root) return;
    if ((MM.language || "en") === "en") return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      if (
        node.parentElement &&
        !SKIP_TAGS.has(node.parentElement.tagName) &&
        !node.parentElement.closest("[data-i18n-skip]")
      ) {
        translateTextNode(node);
      }
      node = walker.nextNode();
    }
    root.querySelectorAll("[placeholder], [title], [aria-label]").forEach((element) => {
      if (element.closest("[data-i18n-skip]")) return;
      ["placeholder", "title", "aria-label"].forEach((attr) => {
        const value = element.getAttribute(attr);
        if (!value) return;
        const translated = translate(value);
        if (translated !== value) element.setAttribute(attr, translated);
      });
    });
    root.querySelectorAll("option").forEach((option) => {
      if (option.closest("[data-i18n-skip]")) return;
      const translated = translate(option.textContent.trim());
      if (translated !== option.textContent.trim()) option.textContent = translated;
    });
  };

  MM.setLanguage(MM.language);
})(window.MM);
