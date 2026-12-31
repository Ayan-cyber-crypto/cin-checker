// llpin.js: checks one LLPIN.

import { EMPTY_DETAILS, describeShape } from "./shared.js";

// Checks a cleaned LLPIN, which looks like AAA-1234.
// Returns the same shape of result as validateCIN.
export function validateLLPIN(value) {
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
