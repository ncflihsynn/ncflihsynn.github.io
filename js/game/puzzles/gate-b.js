// Fixed email examples and pure checks for the supervised-label lesson.

export const GATE_B_EMAILS = Object.freeze([
  { subject: "You won a free phone, click now", spam: true },
  { subject: "Lab report due Friday", spam: false },
  { subject: "Claim your prize in 10 minutes", spam: true },
  { subject: "Meeting moved to room 204", spam: false },
  { subject: "Cheap watches, 90% off today", spam: true },
  { subject: "Your library book is due Monday", spam: false },
]);

export const GATE_B_LESSON = Object.freeze({
  term: "Supervised learning",
  lesson: "Models learn from\nlabeled examples.\nWrong labels mislead.",
});

export function isAnswered(labels) {
  return Array.isArray(labels) && labels.length === GATE_B_EMAILS.length &&
    labels.every((label) => typeof label === "boolean");
}

// Positions of answers that do not match the fixed examples.
export function wrongEmails(labels) {
  return GATE_B_EMAILS.flatMap((email, index) =>
    typeof labels[index] === "boolean" && labels[index] !== email.spam ? [index] : []);
}

export function checkGateB(labels) {
  return Array.isArray(labels) &&
    labels.length === GATE_B_EMAILS.length &&
    GATE_B_EMAILS.every((email, index) => labels[index] === email.spam);
}

export function getSpamWordList(labels) {
  if (!Array.isArray(labels)) return [];
  const stopWords = new Set(["a", "in", "is", "it", "now", "the", "to", "you", "your"]);
  const counts = new Map();
  for (const [index, isSpam] of labels.entries()) {
    if (isSpam !== true || typeof GATE_B_EMAILS[index]?.subject !== "string") continue;
    for (const word of GATE_B_EMAILS[index].subject.toLowerCase().match(/[a-z0-9]+/g) ?? []) {
      if (stopWords.has(word)) continue;
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  return [...counts]
    .sort(([, countA], [, countB]) => countB - countA)
    .slice(0, 5)
    .map(([word]) => word);
}
