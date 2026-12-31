// hints.js: suggests how to fix a line that is not valid.

import { STATE_CODES, STATE_MIXUPS } from "./codes.js";
import { LONG_DASHES } from "./clean.js";
import { nameOf } from "./shared.js";
import { CIN_LENGTH, splitCIN, validateCIN } from "./cin.js";
import { validateLLPIN } from "./llpin.js";

// A hint never decides whether a number is valid, and we never correct a number
// silently. "Did you mean" is only offered if the suggestion passes every check.

// Characters that look alike and get swapped
const LOOKS_LIKE_DIGIT = { O: "0", I: "1", L: "1", Z: "2", S: "5", B: "8" };
const LOOKS_LIKE_LETTER = { 0: "O", 1: "I", 2: "Z", 5: "S", 8: "B" };

// Is this a perfectly good CIN or LLPIN?
function isValidNumber(text) {
  return validateCIN(text).valid || validateLLPIN(text).valid;
}

// Swaps look-alikes so each character is the kind its position needs.
// "shape" has one letter per character: A = letter, 9 = digit, L = the listing letter.
// Returns the new text and a list of the swaps made.
function swapLookalikes(text, shape) {
  const swaps = [];

  const fixed = [...text].map((character, index) => {
    let better;
    if (shape[index] === "9") {
      better = LOOKS_LIKE_DIGIT[character];
    } else if (shape[index] === "A") {
      better = LOOKS_LIKE_LETTER[character];
    } else if (character === "1" || character === "I") {
      better = "L";
    }

    if (better === undefined) {
      return character;
    }
    swaps.push(`${nameOf(character)} should be ${nameOf(better)}`);
    return better;
  }).join("");

  return { fixed, swaps };
}

// Tries to repair the number. Returns { text, fix }, or null if the repair is not valid.
function suggestCorrection(value) {
  const plain = value.replace(/[^A-Z0-9]/gu, "");
  let suggestion;
  let swaps;

  if (plain.length === CIN_LENGTH) {
    const result = swapLookalikes(plain, "L99999AA9999AAA999999");
    suggestion = result.fixed;
    swaps = result.swaps;
  } else if (plain.length === 7) {
    const result = swapLookalikes(plain, "AAA9999");
    suggestion = `${result.fixed.slice(0, 3)}-${result.fixed.slice(3)}`;
    swaps = result.swaps;
  } else {
    return null; // a character is missing or extra, and we can't know which
  }

  if (!isValidNumber(suggestion)) {
    return null;
  }
  const reason = swaps.length > 0 ? ` (${[...new Set(swaps)].join(", ")})` : "";
  return { text: `Did you mean ${suggestion}?${reason}`, fix: suggestion };
}

// Looks for correct numbers with other text around them: "CIN: L17110MH1973PLC019786".
// Uses the original line, because its spaces show where a number starts and ends.
function findNumbersInside(original) {
  const text = original.replace(LONG_DASHES, "-").toUpperCase();
  const candidates = text.match(/\b(?:[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}|[A-Z]{3}-[0-9]{4})\b/g) || [];
  return candidates.filter(isValidNumber);
}

// Other Indian ID numbers that people paste by mistake
const OTHER_IDS = [
  { name: "a GSTIN (GST number)", pattern: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/ },
  { name: "a PAN (income tax number)", pattern: /^[A-Z]{5}[0-9]{4}[A-Z]$/ },
  { name: "an FCRN (foreign company number)", pattern: /^F[0-9]{5}$/ },
  { name: "a DIN (director number)", pattern: /^[0-9]{8}$/ },
];

// Picks the most useful hint for a line that is not valid.
// Returns { text, fix }. "fix" is a complete, valid number that can replace the line,
// or null if we can only explain. If we have no hint, both are null.
export function findHint(entry, result) {
  const inside = findNumbersInside(entry.original);
  if (inside.length > 1) {
    return { text: `Found ${inside.length} numbers on this line. Put each one on its own line.`, fix: null };
  }
  if (inside.length === 1) {
    return { text: `Found ${inside[0]} on this line. Remove the other text around it.`, fix: inside[0] };
  }

  const correction = suggestCorrection(entry.value);
  if (correction !== null) {
    return correction;
  }

  if (result.type === "CIN") {
    const pieces = splitCIN(entry.value);
    const mixup = pieces ? STATE_MIXUPS[pieces[2]] : undefined;
    if (mixup) {
      const corrected = [pieces[0], pieces[1], mixup, ...pieces.slice(3)].join("");
      return {
        text: `CINs use ${mixup} for ${STATE_CODES[mixup].state}, not ${pieces[2]}.`,
        fix: isValidNumber(corrected) ? corrected : null,
      };
    }
  }

  const otherId = OTHER_IDS.find((id) => id.pattern.test(entry.value));
  return { text: otherId ? `This looks like ${otherId.name}, not a CIN or LLPIN.` : null, fix: null };
}
