// csv.js: turns the results into a CSV file, which Excel and Google Sheets can open.
// CSV is plain text: one line per row, with commas between the columns.

// The columns, in order: a heading, and how to get the value from one result
const CSV_COLUMNS = [
  { heading: "Line", get: (result) => result.lineNumber },
  { heading: "As typed", get: (result) => result.original.trim() },
  { heading: "Number", get: (result) => (result.type === "UNKNOWN" ? "" : result.value) },
  { heading: "Result", get: (result) => (result.valid ? "Valid" : "Invalid") },
  { heading: "Company or LLP", get: (result) => result.details.entity },
  { heading: "Listing", get: (result) => result.details.listing },
  { heading: "State", get: (result) => result.details.state },
  { heading: "Year", get: (result) => result.details.year },
  { heading: "Type", get: (result) => result.details.companyType },
  { heading: "Errors", get: (result) => result.errors.map((error) => error.message).join(" ") },
  { heading: "Hint", get: (result) => result.hint },
  { heading: "Warnings", get: (result) => result.warnings.map((warning) => warning.message).join(" ") },
];

// Makes one value safe to put in a CSV file
function csvCell(value) {
  let text = value === null ? "" : String(value);

  // Excel runs text that starts with = + - or @ as a formula. Someone could paste
  // a harmful one, so we put ' in front, which makes Excel treat it as plain text.
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }

  // Quotes around every value let it contain commas. A quote inside is doubled.
  return `"${text.replace(/"/g, '""')}"`;
}

// Returns the whole file as one piece of text
function makeCSV(results) {
  const headings = CSV_COLUMNS.map((column) => csvCell(column.heading));
  const rows = results.map((result) => CSV_COLUMNS.map((column) => csvCell(column.get(result))));

  return [headings, ...rows].map((row) => row.join(",")).join("\r\n");
}


// Lets our tests load this file in Node.js. Browsers skip this part.
if (typeof module !== "undefined") {
  module.exports = { csvCell, makeCSV };
}
