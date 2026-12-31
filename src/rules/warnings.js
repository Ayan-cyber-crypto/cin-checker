// warnings.js: points out valid numbers that are worth a second look.

import { COMPANY_TYPES } from "./codes.js";
import { CIN_PARTS, splitCIN } from "./cin.js";

// Error   = the number is wrong.
// Warning = the number is correctly formed, but worth a second look.

// Finds anything unusual in one valid number. Each warning is { part, message }.
export function findWarnings(value, result) {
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
export function addDuplicateWarnings(results) {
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
export function addSimilarWarnings(results) {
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
