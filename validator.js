// validator.js: the checking logic.
// Nothing here touches the page, so every function can be tested on its own.


// ---------- CLEAN THE INPUT ----------

const LONG_DASHES = /[\u2010-\u2015\u2212]/g; // Word often changes "-" to one of these

// Tidies one line without changing what the person meant.
//   "  l17110mh1973plc019786 "  ->  "L17110MH1973PLC019786"
function cleanLine(line) {
  return line
    .replace(/[\s\u200B-\u200D\u2060]/g, "")  // remove spaces, tabs and invisible characters
    .replace(LONG_DASHES, "-")                // turn long dashes into "-"
    .toUpperCase();
}

// Explains what cleanLine changed, so nothing is tidied up secretly.
// Returns null if the line was already tidy.
function describeCleaning(entry) {
  const typed = entry.original.trim(); // spaces at the two ends are not worth a note
  if (typed === entry.value) {
    return null;
  }

  const changes = [];
  if (typed !== typed.toUpperCase()) {
    changes.push("small letters changed to capitals");
  }
  if (/\s/.test(typed)) {
    changes.push("spaces removed");
  }
  if (typed.search(LONG_DASHES) !== -1) {
    changes.push("long dash changed to a hyphen");
  }
  if (/[\u200B-\u200D\u2060]/.test(typed)) {
    changes.push("invisible characters removed");
  }
  return `You typed "${typed}", which we read as ${entry.value} (${changes.join(", ")}).`;
}

// Turns the whole pasted text into a list of entries, one per filled line.
// Each entry looks like:
//   { lineNumber: 1, original: " aaa-1234", value: "AAA-1234" }
function cleanInput(text) {
  const entries = [];

  // Windows ends lines with \r\n, Mac and Linux with \n. This handles both.
  const lines = text.split(/\r?\n/);

  lines.forEach((line, index) => {
    const value = cleanLine(line);

    if (value === "") {
      return; // blank line: skip it
    }

    entries.push({
      lineNumber: index + 1, // index counts from 0, people count from 1
      original: line,        // kept so we can show exactly what was typed
      value: value,          // the tidy version that we will check
    });
  });

  return entries;
}


// ---------- DETECT THE TYPE ----------

// Decides what the person was TRYING to type: "CIN", "LLPIN" or "UNKNOWN".
// This does not mean the number is valid. It only picks which rules to run.
// "value" must already be cleaned by cleanLine.
function detectType(value) {
  const digitCount = (value.match(/[0-9]/g) || []).length;
  const hasLetter = /[A-Z]/.test(value);

  // Every CIN and LLPIN mixes letters and digits, so plain words
  // (a company name) and plain numbers (a phone number) stop here.
  if (digitCount === 0 || !hasLetter) {
    return "UNKNOWN";
  }

  // Starts like a perfect LLPIN: AAA-1234
  if (/^[A-Z]{3}-[0-9]{4}/.test(value)) {
    return "LLPIN";
  }

  // Starts like a CIN: L or U, then digits. Catches a CIN that is cut short.
  if (/^[LU][0-9]{2}/.test(value)) {
    return "CIN";
  }

  // Long and full of digits, like a CIN with a wrong or missing first letter.
  // A real CIN has 21 characters, 15 of them digits, so this leaves room for typos.
  if (value.length >= 16 && digitCount >= 8) {
    return "CIN";
  }

  // Roughly LLPIN-shaped, with a hyphen: AAA-123, AA-1234, AAA-12O4
  if (/^[A-Z0-9]{2,4}-+[A-Z0-9]{3,5}$/.test(value)) {
    return "LLPIN";
  }

  // Roughly LLPIN-shaped, without the hyphen: AAA1234.
  // O and I are allowed because people type them instead of 0 and 1.
  if (/^[A-Z]{2,4}[0-9OI]{3,5}$/.test(value)) {
    return "LLPIN";
  }

  return "UNKNOWN";
}


// Every result has the same "details" list, so the page can show CINs and
// LLPINs in one table. null means "we could not read this part".
const EMPTY_DETAILS = {
  entity: null,
  listing: null,
  industryCode: null,
  state: null,
  stateNote: null,
  year: null,
  companyType: null,
  companyTypeNote: null,
  registrationNumber: null,
};


// ---------- VALIDATE A CIN ----------

const CIN_LENGTH = 21;
const EARLIEST_YEAR = 1850; // India's first companies law was passed in 1850

// The six parts of a CIN, in order.
// "from" and "to" are positions counted from 1, the way people count.
const CIN_PARTS = [
  { key: "listing",      label: "Listing letter",      from: 1,  to: 1,  expected: "L or U",    pattern: /^[LU]$/ },
  { key: "industry",     label: "Industry code",       from: 2,  to: 6,  expected: "5 digits",  pattern: /^[0-9]{5}$/ },
  { key: "state",        label: "State code",          from: 7,  to: 8,  expected: "2 letters", pattern: /^[A-Z]{2}$/ },
  { key: "year",         label: "Year",                from: 9,  to: 12, expected: "4 digits",  pattern: /^[0-9]{4}$/ },
  { key: "companyType",  label: "Company type",        from: 13, to: 15, expected: "3 letters", pattern: /^[A-Z]{3}$/ },
  { key: "registration", label: "Registration number", from: 16, to: 21, expected: "6 digits",  pattern: /^[0-9]{6}$/ },
];

// Cuts a CIN into its six parts. Returns null if we can't tell where they are.
function splitCIN(text) {
  // Right length: cut by position.
  if (text.length === CIN_LENGTH) {
    return CIN_PARTS.map((part) => text.slice(part.from - 1, part.to));
  }

  // Wrong length: positions have shifted, so cut wherever letters change to
  // digits or back. This is how we find WHICH part is too short or too long.
  const match = text.match(/^([A-Z]*)([0-9]*)([A-Z]*)([0-9]*)([A-Z]*)([0-9]*)$/);
  if (match === null) {
    return null;
  }
  const pieces = match.slice(1);

  // If one whole part is missing, its neighbours join up: without the year,
  // "MH" and "PLC" become "MHPLC". Split them again and leave a gap between.
  if (pieces[4] === "" && pieces[5] === "") {
    const sizeOf = (part) => part.to - part.from + 1;

    for (const i of [0, 1, 2, 3]) {
      const size = sizeOf(CIN_PARTS[i]);
      const joinedSize = size + sizeOf(CIN_PARTS[i + 2]); // i + 1 is the missing part
      if (pieces[i].length === joinedSize) {
        const first = pieces[i].slice(0, size);
        const second = pieces[i].slice(size);
        return [...pieces.slice(0, i), first, "", second, ...pieces.slice(i + 1, 4)];
      }
    }
  }

  return pieces;
}

// Finds the characters of the wrong kind in one part, such as a letter among digits.
// Returns their positions, counted from 0. "expected" is text like "5 digits".
function wrongCharacters(piece, expected) {
  const wrongKind = expected.endsWith("digits") ? /[A-Z]/ : /[0-9]/;
  return [...piece].map((character, index) => (wrongKind.test(character) ? index : -1))
    .filter((index) => index !== -1);
}

// Says what is wrong with one part. It names a wrong character, because
// "should be 5 digits, but found 1711O" is baffling when O looks like 0.
// "from" is where the part starts in the number, or null if we can't be sure.
function describeShape(label, expected, piece, from) {
  const wrong = wrongCharacters(piece, expected);
  const rightLength = piece.length === parseInt(expected, 10);

  if (rightLength && wrong.length > 0 && wrong.length <= 2) {
    const names = wrong.map((index) => nameOf(piece[index]) + (from === null ? "" : ` at character ${from + index}`));
    return `${label} should be ${expected}, but "${piece}" contains ${names.join(" and ")}.`;
  }

  const to = from + piece.length - 1;
  const where = from === null ? "" : ` at ${from === to ? `character ${from}` : `characters ${from}-${to}`}`;
  return `${label} should be ${expected}, but found "${piece}"${where}.`;
}

// Checks a cleaned CIN and explains it.
// Returns { type, valid, errors, details }. Each error is { part, message }.
// "currentYear" can be passed in by tests; normally it is this year.
function validateCIN(value, currentYear = new Date().getFullYear()) {
  const errors = [];
  const addError = (part, message) => errors.push({ part, message });

  const details = { ...EMPTY_DETAILS, entity: "Company" };

  // Check 1: only letters and digits. Report the others, then carry on without them.
  const strange = [...new Set(value.match(/[^A-Z0-9]/gu) || [])];
  if (strange.length > 0) {
    addError("characters", `Contains ${strange.map((c) => `"${c}"`).join(", ")}; a CIN has only the letters A-Z and digits.`);
  }
  const text = value.replace(/[^A-Z0-9]/gu, "");

  // Check 2: the total length
  const difference = text.length - CIN_LENGTH;
  if (difference !== 0) {
    const amount = `${Math.abs(difference)} too ${difference > 0 ? "many" : "few"}`;
    addError("length", `Has ${text.length} characters, but a CIN needs ${CIN_LENGTH} (${amount}).`);
  }

  // Check 3: the shape of each part
  const pieces = splitCIN(text);
  if (pieces === null) {
    return { type: "CIN", valid: false, errors, details };
  }

  const good = {}; // the parts that have the right shape
  CIN_PARTS.forEach((part, index) => {
    const piece = pieces[index];

    if (piece === "") {
      addError(part.key, `${part.label} is missing; it should be ${part.expected}.`);
    } else if (!part.pattern.test(piece)) {
      // Positions are only true when the total length is right
      addError(part.key, describeShape(part.label, part.expected, piece, difference === 0 ? part.from : null));
    } else {
      good[part.key] = piece;
    }
  });

  // Check 4: what each part means
  if (good.listing) {
    details.listing = LISTING_CODES[good.listing];
  }

  if (good.industry) {
    details.industryCode = good.industry;
  }

  if (good.state) {
    const found = STATE_CODES[good.state];
    if (found) {
      details.state = found.state;
      details.stateNote = found.note || null;
    } else {
      addError("state", `"${good.state}" is not a known state code.`);
    }
  }

  if (good.year) {
    const year = Number(good.year);
    if (year > currentYear) {
      addError("year", `Year ${year} is in the future.`);
    } else if (year < EARLIEST_YEAR) {
      addError("year", `Year ${good.year} is too early; India's first companies law dates from ${EARLIEST_YEAR}.`);
    } else {
      details.year = year;
    }
  }

  if (good.companyType) {
    const found = COMPANY_TYPES[good.companyType];
    if (found) {
      details.companyType = found.name;
      details.companyTypeNote = found.note || null;
    } else {
      addError("companyType", `"${good.companyType}" is not a known company type.`);
    }
  }

  if (good.registration) {
    details.registrationNumber = good.registration;
  }

  // List the errors from left to right, the way the CIN is read
  const order = ["characters", "length", ...CIN_PARTS.map((part) => part.key)];
  errors.sort((a, b) => order.indexOf(a.part) - order.indexOf(b.part));

  return { type: "CIN", valid: errors.length === 0, errors, details };
}


// ---------- VALIDATE AN LLPIN ----------

// Checks a cleaned LLPIN, which looks like AAA-1234.
// Returns the same shape of result as validateCIN.
function validateLLPIN(value) {
  const errors = [];
  const addError = (part, message) => errors.push({ part, message });

  // An LLPIN is only a serial number, so we say what it does not tell us
  // instead of guessing.
  const details = {
    ...EMPTY_DETAILS,
    entity: "LLP",
    listing: "Not applicable",
    state: "Not in an LLPIN",
    year: "Not in an LLPIN",
    companyType: "Limited liability partnership",
  };

  // Check 1: only letters, digits and hyphens. Report the others, then carry on.
  const strange = [...new Set(value.match(/[^A-Z0-9-]/gu) || [])];
  if (strange.length > 0) {
    addError("characters", `Contains ${strange.map((c) => `"${c}"`).join(", ")}; an LLPIN has only letters, digits and one hyphen.`);
  }
  const text = value.replace(/[^A-Z0-9-]/gu, "");

  // Check 2: exactly one hyphen
  const hyphens = text.split("-").length - 1;
  if (hyphens === 0) {
    addError("hyphen", "Hyphen is missing between the letters and the digits.");
  } else if (hyphens > 1) {
    addError("hyphen", `Has ${hyphens} hyphens, but an LLPIN needs only 1.`);
  }

  // Find where the first part ends: at the hyphen if there is one,
  // after 3 characters if the length is right, or where the letters stop.
  let first;
  let second;
  if (hyphens > 0) {
    first = text.slice(0, text.indexOf("-"));
    second = text.slice(text.indexOf("-")).replace(/-/g, "");
  } else {
    const cut = text.length === 7 ? 3 : text.match(/^[A-Z]*/)[0].length;
    first = text.slice(0, cut);
    second = text.slice(cut);
  }

  // Check 3: three letters, then four digits
  if (first === "") {
    addError("letters", "First part is missing; it should be 3 letters.");
  } else if (!/^[A-Z]{3}$/.test(first)) {
    addError("letters", describeShape("First part", "3 letters", first, null));
  }

  if (second === "") {
    addError("digits", "Second part is missing; it should be 4 digits.");
  } else if (!/^[0-9]{4}$/.test(second)) {
    addError("digits", describeShape("Second part", "4 digits", second, null));
  }

  return { type: "LLPIN", valid: errors.length === 0, errors, details };
}


// ---------- HELPFUL HINTS ----------
// A hint never decides whether a number is valid, and we never correct a number
// silently. "Did you mean" is only offered if the suggestion passes every check.

// Characters that look alike and get swapped
const LOOKS_LIKE_DIGIT = { O: "0", I: "1", L: "1", Z: "2", S: "5", B: "8" };
const LOOKS_LIKE_LETTER = { 0: "O", 1: "I", 2: "Z", 5: "S", 8: "B" };

// Is this a perfectly good CIN or LLPIN?
function isValidNumber(text) {
  return validateCIN(text).valid || validateLLPIN(text).valid;
}

// Says which kind of character it is, because O and 0 look the same in many fonts
function nameOf(character) {
  return `the ${/[0-9]/.test(character) ? "digit" : "letter"} "${character}"`;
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

// Tries to repair the number. Returns a hint, or null if the repair is not valid.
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
  return `Did you mean ${suggestion}?${reason}`;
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

// Picks the most useful hint for a line that is not valid, or null if we have none.
function findHint(entry, result) {
  const inside = findNumbersInside(entry.original);
  if (inside.length > 1) {
    return `Found ${inside.length} numbers on this line. Put each one on its own line.`;
  }
  if (inside.length === 1) {
    return `Found ${inside[0]} on this line. Remove the other text around it.`;
  }

  const correction = suggestCorrection(entry.value);
  if (correction !== null) {
    return correction;
  }

  if (result.type === "CIN") {
    const pieces = splitCIN(entry.value);
    const mixup = pieces ? STATE_MIXUPS[pieces[2]] : undefined;
    if (mixup) {
      return `CINs use ${mixup} for ${STATE_CODES[mixup].state}, not ${pieces[2]}.`;
    }
  }

  const otherId = OTHER_IDS.find((id) => id.pattern.test(entry.value));
  return otherId ? `This looks like ${otherId.name}, not a CIN or LLPIN.` : null;
}


// ---------- WARNINGS ----------
// Error   = the number is wrong.
// Warning = the number is correctly formed, but worth a second look.

// Finds anything unusual in one valid number. Each warning is { part, message }.
function findWarnings(value, result) {
  const warnings = [];

  if (!result.valid || result.type !== "CIN") {
    return warnings; // an LLPIN holds no facts that could look odd together
  }

  // The CIN is valid, so cutting by position is safe
  const [listing, , , , companyType, registration] = splitCIN(value);

  if (listing === "L" && COMPANY_TYPES[companyType].isPrivate) {
    warnings.push({
      part: "listing",
      message: `Marked as listed, but ${companyType} is a private company type, and private companies can't list their shares.`,
    });
  }

  if (registration === "000000") {
    warnings.push({ part: "registration", message: "Registration number is all zeros, which is unusual." });
  }

  return warnings;
}

// Adds a warning to every valid number that already appeared on an earlier line.
function addDuplicateWarnings(results) {
  const firstLine = new Map(); // number -> the line where we first saw it

  for (const result of results) {
    if (!result.valid) {
      continue;
    }
    if (firstLine.has(result.value)) {
      result.warnings.push({
        part: "duplicate",
        message: `Same number as line ${firstLine.get(result.value)}.`,
      });
    } else {
      firstLine.set(result.value, result.lineNumber);
    }
  }
}

// Adds a warning when two CINs differ but seem to belong to one company.
// A company keeps its year and registration number, so if those and the state match,
// the second CIN is probably a typo, or an older or newer CIN of the same company.
function addSimilarWarnings(results) {
  const firstSeen = new Map(); // state + year + registration number -> first result

  for (const result of results) {
    if (!result.valid || result.type !== "CIN") {
      continue;
    }
    const { state, year, registrationNumber } = result.details;
    const key = `${state} ${year} ${registrationNumber}`;
    const first = firstSeen.get(key);

    if (first === undefined) {
      firstSeen.set(key, result);
    } else if (first.value !== result.value) {
      const before = splitCIN(first.value);
      const differences = splitCIN(result.value)
        .map((piece, i) => (piece === before[i] ? null : `${CIN_PARTS[i].label.toLowerCase()} is "${piece}", not "${before[i]}"`))
        .filter((difference) => difference !== null);

      result.warnings.push({
        part: "similar",
        message: `Almost the same as line ${first.lineNumber}: ${differences.join(", ")}. This may be a typo, or an older or newer CIN of the same company.`,
      });
    }
  }
}


// ---------- THE MAIN FUNCTIONS ----------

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

  const hint = result.valid ? null : findHint(entry, result);

  const warnings = findWarnings(entry.value, result);
  const note = type === "UNKNOWN" ? null : describeCleaning(entry);

  // Join everything we know about this line into one object
  return { ...entry, ...result, hint, note, warnings };
}

// The only function the page needs: pasted text in, list of results out.
function checkText(text) {
  const results = cleanInput(text).map(checkEntry);
  addDuplicateWarnings(results); // these two compare lines, so they run last
  addSimilarWarnings(results);
  return results;
}


// Lets our tests load this file in Node.js. Browsers skip this part.
if (typeof module !== "undefined") {
  Object.assign(globalThis, require("./codes.js")); // the browser gets these from its own <script> tag
  module.exports = { cleanLine, cleanInput, detectType, wrongCharacters, validateCIN, validateLLPIN, checkEntry, checkText };
}
