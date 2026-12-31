// check.js: the way in to all the rules. The page only uses checkText.

import { cleanInput, describeCleaning } from "./clean.js";
import { detectType } from "./detect.js";
import { validateCIN } from "./cin.js";
import { validateLLPIN } from "./llpin.js";
import { EMPTY_DETAILS } from "./shared.js";
import { findHint } from "./hints.js";
import { findWarnings, addDuplicateWarnings, addSimilarWarnings } from "./warnings.js";

// Checks one entry from cleanInput, whatever type it is.
function checkEntry(entry) {
  const type = detectType(entry.value);
  let result;

  if (type === "CIN") {
    result = validateCIN(entry.value);
  } else if (type === "LLPIN") {
    result = validateLLPIN(entry.value);
  } else {
    result = {
      type: "UNKNOWN",
      valid: false,
      errors: [{
        part: "type",
        message: "Not recognised as a CIN (like L17110MH1973PLC019786) or an LLPIN (like AAA-1234).",
      }],
      details: { ...EMPTY_DETAILS },
    };
  }

  const { text: hint, fix } = result.valid ? { text: null, fix: null } : findHint(entry, result);

  const warnings = findWarnings(entry.value, result);
  const note = type === "UNKNOWN" ? null : describeCleaning(entry);

  // Join everything we know about this line into one object
  return { ...entry, ...result, hint, fix, note, warnings };
}

// The only function the page needs: pasted text in, list of results out.
export function checkText(text) {
  const results = cleanInput(text).map(checkEntry);
  addDuplicateWarnings(results); // these two compare lines, so they run last
  addSimilarWarnings(results);
  return results;
}
