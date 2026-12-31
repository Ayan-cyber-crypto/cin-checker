// shared.js: small pieces that both the CIN and the LLPIN rules use.

// Every result has the same "details" list, so the page can show CINs and
// LLPINs in one table. null means "we could not read this part".
export const EMPTY_DETAILS = {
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

// Says which kind of character it is, because O and 0 look the same in many fonts
export function nameOf(character) {
  return `the ${/[0-9]/.test(character) ? "digit" : "letter"} "${character}"`;
}

// Finds the characters of the wrong kind in one part, such as a letter among digits.
// Returns their positions, counted from 0. "expected" is text like "5 digits".
export function wrongCharacters(piece, expected) {
  const wrongKind = expected.endsWith("digits") ? /[A-Z]/ : /[0-9]/;
  return [...piece].map((character, index) => (wrongKind.test(character) ? index : -1))
    .filter((index) => index !== -1);
}

// Says what is wrong with one part. It names a wrong character, because
// "should be 5 digits, but found 1711O" is baffling when O looks like 0.
// "from" is where the part starts in the number, or null if we can't be sure.
export function describeShape(label, expected, piece, from) {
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
