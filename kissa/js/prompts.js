// Kissa: English writing prompts ("Today's opening line"). Neutral, general, no personal data; one line, ≤12 words.
// Each is tagged with the kind it suggests. game.promptOfDay(today, list) picks one per day; locale files pass their own list,
// and this list is the fallback.

/** 60 English prompts, each {text, kind}. */
export const PROMPTS = [
  // event
  { kind: "event", text: "What happened today that you'd like to remember?" },
  { kind: "event", text: "What was the most ordinary good moment of your week?" },
  { kind: "event", text: "Who did you talk to today, and what about?" },
  { kind: "event", text: "What surprised you this week?" },
  { kind: "event", text: "Describe a small moment from today in one line." },
  // win
  { kind: "win", text: "What went right today, even if it was small?" },
  { kind: "win", text: "What did you finish that you'd been putting off?" },
  { kind: "win", text: "When did you feel proud of yourself lately?" },
  { kind: "win", text: "What's one thing you handled better than you used to?" },
  { kind: "win", text: "What made you laugh this week?" },
  // setback
  { kind: "setback", text: "What was hard today? Just name it." },
  { kind: "setback", text: "What didn't go to plan this week?" },
  { kind: "setback", text: "What's weighing on you right now?" },
  { kind: "setback", text: "What drained your energy today?" },
  // oops
  { kind: "oops", text: "What's the silliest thing you did this week?" },
  { kind: "oops", text: "What did you forget, lose or mix up lately?" },
  { kind: "oops", text: "What mistake taught you something small?" },
  { kind: "oops", text: "What would you laugh about if it happened to a friend?" },
  // fight
  { kind: "fight", text: "Was there a clash lately? What was it really about?" },
  { kind: "fight", text: "What's a disagreement you keep having?" },
  { kind: "fight", text: "What was your part in the last argument you had?" },
  { kind: "fight", text: "Is there a fight you'd like to sort out?" },
  // change
  { kind: "change", text: "What's different in your life compared to a year ago?" },
  { kind: "change", text: "What started or ended recently?" },
  { kind: "change", text: "What habit is slowly changing?" },
  { kind: "change", text: "What chapter of your life are you in right now?" },
  // thought
  { kind: "thought", text: "What's been on your mind all day?" },
  { kind: "thought", text: "What do you believe now that you didn't five years ago?" },
  { kind: "thought", text: "What would you tell your younger self today?" },
  { kind: "thought", text: "What's an opinion you've been quietly forming?" },
  { kind: "thought", text: "What are you looking forward to?" },
  // question
  { kind: "question", text: "Ask a weird question you've never looked up." },
  { kind: "question", text: "What do you wish someone would explain to you?" },
  { kind: "question", text: "What question about yourself don't you have an answer to yet?" },
  { kind: "question", text: "If you could ask anyone one question, what would it be?" },
  { kind: "question", text: "What's something everyone seems to know except you?" },
  // curiosity
  { kind: "curiosity", text: "What's the most interesting thing you learned this week?" },
  { kind: "curiosity", text: "What rabbit hole did you fall into lately?" },
  { kind: "curiosity", text: "What's a fact you can't stop thinking about?" },
  { kind: "curiosity", text: "What would you study if you had a free year?" },
  { kind: "curiosity", text: "What did you read, watch or hear that stuck with you?" },
  // pattern
  { kind: "pattern", text: "What keeps happening to you, again and again?" },
  { kind: "pattern", text: "When do you feel most like yourself?" },
  { kind: "pattern", text: "What time of day do you tend to feel best?" },
  { kind: "pattern", text: "What do you always put off?" },
  { kind: "pattern", text: "What tends to come right before a bad day?" },
  // meta
  { kind: "meta", text: "How did you make your last big choice?" },
  { kind: "meta", text: "What story do you tell yourself when things go wrong?" },
  { kind: "meta", text: "What do you notice about how you've been thinking lately?" },
  { kind: "meta", text: "Which of your thoughts today was not quite fair to you?" },
  { kind: "meta", text: "What do you avoid thinking about, and why?" },
  // decision
  { kind: "decision", text: "What choice are you weighing right now?" },
  { kind: "decision", text: "What's a small decision you made today? Why that one?" },
  { kind: "decision", text: "What would you do if you weren't afraid of getting it wrong?" },
  { kind: "decision", text: "What did you say yes to that deserved a no?" },
  { kind: "decision", text: "What are you hoping will happen after a choice you made?" },
  // note
  { kind: "note", text: "Write down anything. One line is enough." },
  { kind: "note", text: "What do you want to remember about this season of life?" },
  { kind: "note", text: "What are you grateful for right now?" },
  { kind: "note", text: "Describe where you are right now in three words." },
];
