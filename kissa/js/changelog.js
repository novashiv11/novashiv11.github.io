// Revisions: the app's own story, newest first. VERSION must equal VERSION in sw.js.
export const VERSION = "2.1.0";

export const CHANGELOG = [
  {
    v: "2.1.0",
    date: "2026-12-16",
    title: "Threads",
    lines: [
      "Type [[ in any text to link a page or a character, and #word to start a thread. Links show as tappable chips, and every page and character lists where it is mentioned.",
      "Each thread has its own page: when it started, how it felt over the months, the forks and lessons, the people, and a timeline. The new Find in your kissa searches every page, character, lesson, answer and photo caption, with filters, recent and saved searches. Ask what you know about anything, and see related pages under each page. All of it is made on this phone.",
    ],
    tr: {
      hi: { title: "धागे", lines: [
        "किसी भी लिखावट में [[ टाइप करके पन्ना या किरदार जोड़िए, और #शब्द से एक धागा शुरू कीजिए। लिंक छूने लायक चिप बन जाते हैं, और हर पन्ने और किरदार पर दिखता है कि उसका ज़िक्र कहाँ-कहाँ है।",
        "हर धागे का अपना पन्ना है: कब शुरू हुआ, महीनों में कैसा लगा, चौराहे और सीख, लोग और समय-रेखा। नया \"अपने किस्से में ढूँढें\" हर पन्ने, किरदार, सीख, जवाब और फ़ोटो के कैप्शन में खोजता है, फ़िल्टर और हाल की व सहेजी हुई खोजों के साथ। किसी भी चीज़ के बारे में पूछिए कि आपको क्या पता है, और हर पन्ने के नीचे मिलते-जुलते पन्ने देखिए। सब कुछ इसी फ़ोन पर बनता है।" ] },
      hinglish: { title: "Threads", lines: [
        "Kisi bhi text mein [[ type karo aur page ya character link ho jaata hai, aur #word se ek thread shuru karo. Links tap karne wale chips ban jaate hain, aur har page aur character par dikhta hai ki uska zikr kahan-kahan hai.",
        "Har thread ka apna page hai: kab shuru hua, mahino mein kaisa laga, forks aur seekh, log aur timeline. Naya \"Kissa mein dhundo\" har page, character, seekh, jawab aur photo caption mein dhundta hai, filters, haal ki aur saved searches ke saath. Kisi bhi cheez ke baare mein poochho ki tumhe kya pata hai, aur har page ke neeche milte-julte pages dekho. Sab kuch isi phone par banta hai." ] },
      es: { title: "Hilos", lines: [
        "Escribe [[ en cualquier texto para enlazar una página o un personaje, y #palabra para empezar un hilo. Los enlaces se ven como etiquetas que se pueden tocar, y cada página y personaje muestra dónde se menciona.",
        "Cada hilo tiene su propia página: cuándo empezó, cómo se sintió con los meses, las encrucijadas y lecciones, las personas y una línea de tiempo. El nuevo «Busca en tu kissa» recorre cada página, personaje, lección, respuesta y pie de foto, con filtros, búsquedas recientes y guardadas. Pregunta qué sabes de cualquier cosa y mira las páginas relacionadas bajo cada página. Todo se hace en este teléfono." ] },
      ar: { title: "الخيوط", lines: [
        "اكتب [[ في أي نص لتربط صفحة أو شخصية، واكتب #كلمة لتبدأ خيطًا. تظهر الروابط شارات يمكن لمسها، وتعرض كل صفحة وشخصية الأماكن التي ورد ذكرها فيها.",
        "لكل خيط صفحته: متى بدأ، وكيف كان الشعور على مدى الأشهر، والمفترقات والدروس، والأشخاص، وخط زمني. ويبحث «ابحث في Kissa» الجديد في كل صفحة وشخصية ودرس وإجابة وتعليق صورة، مع مرشّحات وعمليات بحث أخيرة ومحفوظة. اسأل عمّا تعرفه عن أي شيء، وشاهد صفحات ذات صلة أسفل كل صفحة. كل ذلك يُصنع على هذا الهاتف." ] },
    },
  },
  {
    v: "2.0.0",
    date: "2026-12-16",
    title: "Pictures in the book",
    lines: [
      "A page can hold up to 4 photos. They are made smaller and re-saved on your phone, which removes all hidden data, including the location where a photo was taken. Nothing is uploaded. Tap a photo on a page to see it full screen, and give it a short caption if you like.",
      "Story rows show a small thumbnail, the printed book includes your photos, and your year in Kissa can have a Pictures of the year card (3 or more photos).",
      "Backups can include your photos (you see the size first) or leave them out to stay small. Closing the book deletes the photos too, and nothing is drawn while Kissa is locked. Backstage shows how many photos you keep and how much space they use.",
    ],
  },
  {
    v: "1.9.1",
    date: "2026-12-11",
    title: "Safer restore, bigger tap targets",
    lines: [
      "Restoring a file with \"Replace this book\" can no longer empty your book when the file holds no usable pages or characters: it is refused and nothing changes.",
      "A few small tap targets (checkbox labels, the for and against fields, \"And more\" links, glossary words) are now at least 44 pixels tall, found by the new test lab.",
    ],
  },
  {
    v: "1.9.0",
    date: "2026-12-11",
    title: "Your year in Kissa",
    lines: [
      "In December (and the first half of January), once a year has 10 pages, Today offers \"Your year in Kissa\": a tap-through story of up to eight cards, made only on this phone: your busiest month, what you wrote most, your cast, your forks, how it felt and what you learned. Protagonist has a permanent row for any past year too.",
      "Every card can be shared as a picture. Before it is made, \"Hide names and titles\" is on by default (names become initials, page titles become their kind). Nothing leaves your phone unless you press Share.",
      "Small text got a contrast pass: every 12 to 14 pixel text role is now at least 4.6 to 1 in light and dark.",
    ],
  },
  {
    v: "1.8.0",
    date: "2026-12-10",
    title: "Less, clearer",
    lines: [
      "Today is calmer: the field to write in comes first, then at most two things for today. Plot hooks fold to one line, and everything else (recap, ink, season, memories) waits behind \"From your book\". After the first open of the day the cover shrinks to a slim strip.",
      "The first card of the tour asks your language. Every screen has a plain one-line description, and themed words (ink, chapter, tropes, plot hooks, cliffhangers, forks) say what they mean the first time you meet them.",
      "Backstage is four tidy groups, Story shows your latest two months first, taps are at least 44 pixels, and after you write a line Kissa just asks how it felt. It also understands more Hindi and Hinglish.",
    ],
  },
  {
    v: "1.7.0",
    date: "2026-12-09",
    title: "Lock and key",
    lines: [
      "Backstage → Privacy can lock Kissa with your phone's own unlock (fingerprint, face or screen lock) and/or a Kissa PIN. The book opens locked and relocks after 1, 5 or 15 minutes away; nothing of your pages is drawn behind the lock, and the app switcher only sees a blurred cover. The lock keeps out someone holding your unlocked phone; your pages stay on this device either way.",
      "Kissa now has home-screen shortcuts (New page, Ask the narrator, Story), and offers to sit on your home screen once you have written three pages.",
    ],
  },
  {
    v: "1.6.0",
    date: "2026-12-09",
    title: "Bound and sealed",
    lines: [
      "Bound copies are now sealed with a passphrase by default (AES-GCM, made on this phone), so a backup sitting in Downloads, Drive or WhatsApp stays private. Restore asks for the passphrase; plain copies from before still open.",
      "Print this volume turns a year of your pages into a book: cover, contents, one chapter a month, every page with its narrator line. Save it as a PDF from the print window.",
      "Plot hooks put the field they need right under the title, and Hindi and Hinglish now speak in one register each.",
    ],
  },
  {
    v: "1.5.1",
    date: "2026-12-08",
    title: "Kinder answers",
    lines: [
      "Ask the narrator now says exactly what it is missing for each question, and only names people who really brighten your pages. Backstage can set how the narrator calls you: neutral, he or she.",
      "Sheets close when you go Back, Arabic and Hindi lines keep titles and punctuation on the right side, leaving a form with Back is safer, and restoring a backup is stricter about size and contents.",
    ],
  },
  {
    v: "1.5.0",
    date: "2026-12-08",
    title: "The narrator talks back",
    lines: [
      "Ask the narrator six questions about your own pages: what you keep coming back to, who is in your best chapters, and when you are happiest. It answers only from what you wrote, on this phone.",
      "A \"Last week, on your kissa\" card appears once at the start of a week you wrote at least three pages. Forms now ask before you leave with unsaved changes.",
    ],
  },
  {
    v: "1.4.0",
    date: "2026-12-08",
    title: "Every tongue",
    lines: [
      "The book learned to speak Hindi, Hinglish, Spanish and Arabic, and to read right to left.",
      "Pick a language in Backstage, or let the book follow your phone. Your pages stay just as you wrote them.",
    ],
  },
  {
    v: "1.3.1",
    date: "2026-12-08",
    title: "Mind the road",
    lines: [
      "A first step is only a draft until you tap Save, Back stops reopening forms, and a chosen road can be changed.",
      "Points now describe what a road exercises and never judge it, and the dark book wears indigo buttons instead of gold.",
    ],
  },
  {
    v: "1.3.0",
    date: "2026-12-08",
    title: "Roads",
    lines: [
      "Every page learned to fork: pick a possible next move, and watch the road you took turn gold.",
      "The roads you did not take stay on the map, faint and dashed, in case you wonder.",
    ],
  },
  {
    v: "1.2.1",
    date: "2026-12-08",
    title: "Pocket-sized",
    lines: [
      "The protagonist read a page on the phone and the title was squeezed into a corner.",
      "So every page learned to stand up straight, with room for the thumb.",
    ],
  },
  {
    v: "1.2.0",
    date: "2026-12-07",
    title: "The book woke up",
    lines: [
      "Pages now fly into the cover, the ink counts up, and old words explain themselves when tapped.",
      "At night the paper turns warm and dim, and a short tour greets anyone opening the book for the first time.",
    ],
  },
  {
    v: "1.1.0",
    date: "2026-12-07",
    title: "Storybook at night",
    lines: [
      "The book changed its ink to indigo, the colour of late-night reading.",
      "Its gold turned saffron, and a red ribbon kept your place.",
    ],
  },
  {
    v: "1.0.2",
    date: "2026-12-07",
    title: "Tidied margins",
    lines: [
      "The for-and-against lists stopped spilling off the edge of the page.",
    ],
  },
  {
    v: "1.0.1",
    date: "2026-12-07",
    title: "A new binding",
    lines: [
      "The protagonist looked at the book and said: ugly.",
      "So the book shook off its dusty grid, lit a warmer lamp at night,",
      "and learned to listen in one round line. Even blank, it now shows its cover.",
    ],
  },
  {
    v: "1.0.0",
    date: "2026-12-07",
    title: "The first page",
    lines: [
      "Once there was a blank book and a phone that kept secrets.",
      "Kissa learned to hold pages, characters, and how things turned out.",
      "A month after each fork, it learned to ask: what happened next?",
      "It worked offline, told no one, and waited for its protagonist.",
    ],
  },
];
