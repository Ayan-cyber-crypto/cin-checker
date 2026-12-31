// clean.js: turns pasted text into tidy lines, and says what was tidied.

export const LONG_DASHES = /[\u2010-\u2015\u2212]/g; // Word often changes "-" to one of these

// Tidies one line without changing what the person meant.
//   "  l17110mh1973plc019786 "  ->  "L17110MH1973PLC019786"
export function cleanLine(line) {
  return line
    .replace(/[\s\u200B-\u200D\u2060]/g, "")  // remove spaces, tabs and invisible characters
    .replace(LONG_DASHES, "-")                // turn long dashes into "-"
    .toUpperCase();
}

// Explains what cleanLine changed, so nothing is tidied up secretly.
// Returns null if the line was already tidy.
export function describeCleaning(entry) {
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
export function cleanInput(text) {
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
