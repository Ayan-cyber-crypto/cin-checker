// detect.js: works out whether a line is meant to be a CIN or an LLPIN.

// Decides what the person was TRYING to type: "CIN", "LLPIN" or "UNKNOWN".
// This does not mean the number is valid. It only picks which rules to run.
// "value" must already be cleaned by cleanLine.
export function detectType(value) {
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
