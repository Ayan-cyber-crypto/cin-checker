// cin.js: checks and explains one CIN.

import { LISTING_CODES, STATE_CODES, COMPANY_TYPES } from "./codes.js";
import { EMPTY_DETAILS, describeShape } from "./shared.js";

export const CIN_LENGTH = 21;
const EARLIEST_YEAR = 1850; // India's first companies law was passed in 1850

// The six parts of a CIN, in order.
// "from" and "to" are positions counted from 1, the way people count.
export const CIN_PARTS = [
  { key: "listing",      label: "Listing letter",      from: 1,  to: 1,  expected: "L or U",    pattern: /^[LU]$/ },
  { key: "industry",     label: "Industry code",       from: 2,  to: 6,  expected: "5 digits",  pattern: /^[0-9]{5}$/ },
  { key: "state",        label: "State code",          from: 7,  to: 8,  expected: "2 letters", pattern: /^[A-Z]{2}$/ },
  { key: "year",         label: "Year",                from: 9,  to: 12, expected: "4 digits",  pattern: /^[0-9]{4}$/ },
  { key: "companyType",  label: "Company type",        from: 13, to: 15, expected: "3 letters", pattern: /^[A-Z]{3}$/ },
  { key: "registration", label: "Registration number", from: 16, to: 21, expected: "6 digits",  pattern: /^[0-9]{6}$/ },
];

// Cuts a CIN into its six parts. Returns null if we can't tell where they are.
export function splitCIN(text) {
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

// Checks a cleaned CIN and explains it.
// Returns { type, valid, errors, details }. Each error is { part, message }.
// "currentYear" can be passed in by tests; normally it is this year.
export function validateCIN(value, currentYear = new Date().getFullYear()) {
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
