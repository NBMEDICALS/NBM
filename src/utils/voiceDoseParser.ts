import type { RefillReminder } from '../types/pharmacy';

export type VoiceAction = 'take' | 'undo';

export interface VoiceCommandParseResult {
  transcript: string;
  action: VoiceAction;
  status: 'matched' | 'ambiguous' | 'no_match' | 'empty';
  match?: RefillReminder;
  candidates: RefillReminder[];
  confidence: 'high' | 'medium' | 'low';
  spokenNote?: string;
}

const UNDO_KEYWORDS = [
  'undo',
  'cancel',
  'oops',
  'mistake',
  'reverse',
  'put back',
  'restore',
  'remove last',
  'revert',
];

const STOP_WORDS = new Set([
  'i',
  'my',
  'the',
  'a',
  'an',
  'just',
  'have',
  'has',
  'had',
  'took',
  'take',
  'taken',
  'log',
  'logged',
  'mark',
  'marked',
  'done',
  'finished',
  'drank',
  'ate',
  'swallowed',
  'dose',
  'tablet',
  'tablets',
  'tab',
  'pill',
  'pills',
  'capsule',
  'capsules',
  'cap',
  'medicine',
  'med',
  'meds',
  'reminder',
  'please',
  'now',
  'today',
  'tonight',
  'morning',
  'evening',
  'after',
  'before',
  'with',
  'dinner',
  'lunch',
  'breakfast',
  'for',
  'as',
  'undo',
  'cancel',
  'oops',
  'mistake',
  'reverse',
  'restore',
  'revert',
  'one',
  'two',
  'three',
  'mg',
  'sr',
  'er',
  'xr',
  'chewable',
]);

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\bthree\b/g, '3')
    .replace(/\btwo\b/g, '2')
    .replace(/\bone\b/g, '1')
    .replace(/\bd three\b/g, 'd3')
    .replace(/\bd 3\b/g, 'd3')
    .replace(/\b60 k\b/g, '60k')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j];
  }
  return prev[b.length];
}

function scoreReminderMatch(normalizedTranscript: string, spokenTokens: string[], reminder: RefillReminder): number {
  const medNorm = normalizeText(reminder.medicineName);
  if (!medNorm) return 0;

  let score = 0;

  // Full normalized medicine name appears directly
  if (normalizedTranscript.includes(medNorm)) {
    score += 100;
  }

  // Primary name token (e.g. "metformin", "cetirizine", "vitamin")
  const medTokens = medNorm.split(' ').filter((t) => t.length >= 2);
  const meaningfulMedTokens = medTokens.filter((t) => !STOP_WORDS.has(t));
  const primaryToken = meaningfulMedTokens[0] || medTokens[0];

  if (primaryToken && normalizedTranscript.includes(primaryToken)) {
    score += 55;
  }

  // Score token-by-token overlap including light fuzzy tolerance for speech-to-text typos
  let matchedMeaningful = 0;
  meaningfulMedTokens.forEach((medTok) => {
    const exactHit = spokenTokens.some((sp) => sp === medTok);
    if (exactHit) {
      score += 32;
      matchedMeaningful += 1;
      return;
    }

    // Handle strength / short token like "d3", "500"
    if (medTok.length <= 3) {
      if (spokenTokens.some((sp) => sp.includes(medTok) && sp.length <= 5)) {
        score += 20;
        matchedMeaningful += 1;
      }
      return;
    }

    // Prefix or edit-distance fuzzy match (e.g., "cetrizine" vs "cetirizine", "metform" vs "metformin")
    const fuzzyHit = spokenTokens.some((sp) => {
      if (sp.length < 4) return false;
      if (medTok.startsWith(sp) || sp.startsWith(medTok)) return true;
      const dist = levenshtein(sp, medTok);
      const maxAllowed = medTok.length >= 8 ? 2 : 1;
      return dist <= maxAllowed;
    });
    if (fuzzyHit) {
      score += 24;
      matchedMeaningful += 1;
    }
  });

  if (meaningfulMedTokens.length > 0 && matchedMeaningful === meaningfulMedTokens.length) {
    score += 25;
  }

  return score;
}

export function parseVoiceDoseCommand(
  rawTranscript: string,
  refills: RefillReminder[]
): VoiceCommandParseResult {
  const transcript = rawTranscript.trim();
  if (!transcript) {
    return {
      transcript: '',
      action: 'take',
      status: 'empty',
      candidates: [],
      confidence: 'low',
    };
  }

  const normalized = normalizeText(transcript);
  const action: VoiceAction = UNDO_KEYWORDS.some((kw) => normalized.includes(kw))
    ? 'undo'
    : 'take';

  const spokenTokens = normalized
    .split(' ')
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  const scored = refills
    .map((reminder) => ({
      reminder,
      score: scoreReminderMatch(normalized, spokenTokens, reminder),
    }))
    .filter((item) => item.score >= 24)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return {
      transcript,
      action,
      status: 'no_match',
      candidates: refills.slice(0, 3),
      confidence: 'low',
      spokenNote: 'No medicine name recognized. Try saying the brand or generic name.',
    };
  }

  const top = scored[0];
  const second = scored[1];

  // If two medicines score closely, ask the patient to confirm instead of guessing
  if (second && top.score - second.score < 20 && second.score >= 30) {
    return {
      transcript,
      action,
      status: 'ambiguous',
      candidates: scored.slice(0, 3).map((s) => s.reminder),
      confidence: 'medium',
      spokenNote: 'Multiple medicines matched. Tap the exact medicine below.',
    };
  }

  const confidence: 'high' | 'medium' | 'low' =
    top.score >= 55 ? 'high' : top.score >= 32 ? 'medium' : 'low';

  return {
    transcript,
    action,
    status: 'matched',
    match: top.reminder,
    candidates: [top.reminder],
    confidence,
  };
}
