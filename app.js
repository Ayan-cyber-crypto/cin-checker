// app.js: connects the page to the logic.
// It reads the paste box, calls checkText (in validator.js) and draws the results.

// ---------- PARTS OF THE PAGE ----------
const input = document.getElementById("input");
const checkButton = document.getElementById("check-button");
const sampleButton = document.getElementById("sample-button");
const clearButton = document.getElementById("clear-button");
const summary = document.getElementById("summary");
const changed = document.getElementById("changed");
const resultsArea = document.getElementById("results");
const resultsTable = document.getElementById("results-table");
const filterButtons = document.querySelectorAll("#filters button");
const downloadButton = document.getElementById("download-button");

// Shows a good CIN, a good LLPIN and one of each kind of problem
const SAMPLE = [
  "L17110MH1973PLC019786",
  "L85110KA1981PLC013115",
  "AAA-1234",
  "aaa - 1234",
  "L17110MHPLC019786",
  "L1711OMH1973PLC019786",
  "U17110CG2015PTC019786",
  "AAA1234",
  "Reliance Industries",
].join("\n");


// ---------- SMALL HELPERS ----------

// Makes one HTML element. We always use textContent, never innerHTML,
// so pasted text can never run as code on the page.
function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

// "1 line", "2 lines"
function count(number, word) {
  return `${number} ${word}${number === 1 ? "" : "s"}`;
}

// Very long text would push everything else off the screen
const LONGEST_SHOWN = 40;
function shorten(text) {
  return text.length > LONGEST_SHOWN ? `${text.slice(0, LONGEST_SHOWN)}…` : text;
}

// Makes one line of a message. Quoted text and full numbers are put in the
// fixed-width font, where the letter O and the digit 0 look different.
function makeMessage(className, text) {
  const item = makeElement("li", className);
  const special = /("[^"]+"|[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}|[A-Z]{3}-[0-9]{4})/;

  // split() with brackets in the pattern keeps the special parts, at odd positions
  text.split(special).forEach((part, index) => {
    item.append(index % 2 === 1 ? makeElement("span", "number", shorten(part)) : part);
  });
  return item;
}


// ---------- DRAWING ONE RESULT ----------

// Marks a bad part, and marks the exact character if only one or two are wrong
function makeBadPiece(text, expected) {
  const piece = makeElement("span", "piece bad");
  const wrong = wrongCharacters(text, expected);

  [...text].forEach((character, index) => {
    const isCulprit = wrong.length <= 2 && wrong.includes(index);
    piece.append(isCulprit ? makeElement("span", "culprit", character) : character);
  });
  return piece;
}

// Fills the Number cell. A CIN is shown in its six parts, with the bad ones marked.
function drawNumber(cell, result) {
  const isPlainCIN = result.type === "CIN"
    && /^[A-Z0-9]+$/.test(result.value)
    && result.value.length <= LONGEST_SHOWN;
  const pieces = isPlainCIN ? splitCIN(result.value) : null;

  if (pieces === null) {
    // Show what was typed if we could not recognise it, the tidy version if we could
    const text = result.type === "UNKNOWN" ? result.original.trim() : result.value;
    cell.append(makeElement("span", result.valid ? "piece" : "piece bad", shorten(text)));
    return;
  }

  const badParts = result.errors.map((error) => error.part);
  pieces.forEach((text, index) => {
    const part = CIN_PARTS[index];

    if (text === "") {
      const slot = makeElement("span", "piece missing");
      slot.style.width = `${part.to - part.from + 1}ch`;
      cell.append(slot);
    } else if (badParts.includes(part.key)) {
      cell.append(makeBadPiece(text, part.expected));
    } else {
      cell.append(makeElement("span", "piece", text));
    }
  });
}

// Makes a normal cell. If we have no value, it shows a dash.
function makeCell(label, value, note) {
  const cell = makeElement("td");
  cell.dataset.label = label; // phones show this as the heading

  const known = value !== null && !String(value).startsWith("Not ");
  const content = makeElement("span", known ? "" : "unknown", value === null ? "–" : value);
  if (note) {
    content.append(makeElement("span", "note", note));
  }
  cell.append(content);
  return cell;
}

// Makes the list of errors, hint, note and warnings. Returns null if there are none.
function makeMessages(result) {
  const messages = [
    ...result.errors.map((error) => ["message-error", error.message]),
    ...(result.hint ? [["message-hint", `Hint: ${result.hint}`]] : []),
    ...(result.note ? [["message-note", `Note: ${result.note}`]] : []),
    ...result.warnings.map((warning) => ["message-warning", `Warning: ${warning.message}`]),
  ];
  if (messages.length === 0) {
    return null;
  }

  const list = makeElement("ul");
  for (const [className, text] of messages) {
    list.append(makeMessage(className, text));
  }

  const row = makeElement("tr", "messages");
  const cell = makeElement("td");
  cell.colSpan = 7;
  cell.append(list);
  row.append(makeElement("td"), cell); // the empty cell sits under "Line"
  return row;
}

// Makes everything for one line: the main row, and a row of messages if needed
function makeResult(result) {
  const { entity, listing, state, stateNote, year, companyType, companyTypeNote } = result.details;
  const row = makeElement("tr");

  const lineCell = makeCell("Line", result.lineNumber);
  lineCell.classList.add("cell-line");

  const numberCell = makeElement("td", "cell-number");
  drawNumber(numberCell, result);

  const resultCell = makeCell("Result", result.valid ? "✓ Valid" : "✕ Invalid");
  resultCell.classList.add("cell-result");

  row.append(
    lineCell,
    numberCell,
    resultCell,
    makeCell("Company or LLP", entity),
    makeCell("Listing", listing),
    makeCell("State", state, stateNote),
    makeCell("Year", year),
    makeCell("Type", companyType, companyTypeNote),
  );

  const group = makeElement("tbody", result.valid ? "is-valid" : "is-invalid");
  group.append(row);
  const messages = makeMessages(result);
  if (messages) {
    group.append(messages);
  }
  return group;
}


// ---------- DRAWING ALL RESULTS ----------

function removeOldResults() {
  summary.replaceChildren();
  changed.textContent = "";
  resultsTable.querySelectorAll("tbody").forEach((group) => group.remove());
  resultsArea.hidden = true;
  currentResults = [];
}

function showResults(results) {
  const valid = results.filter((result) => result.valid).length;
  const warned = results.filter((result) => result.warnings.length > 0).length;

  let text = `${count(results.length, "line")} checked: ${valid} valid, ${results.length - valid} invalid`;
  if (warned > 0) {
    text += `, ${count(warned, "warning")}`;
  }
  summary.append(makeElement("h2", "", text));

  resultsTable.append(...results.map(makeResult));
  currentResults = results;
  applyFilter("all");
  resultsArea.hidden = false;
}


// ---------- FILTER AND DOWNLOAD ----------

// What we remember between clicks
let currentResults = []; // from the last check
let currentFilter = "all";

// Each filter has a name for its button, and a rule for which lines it keeps
const FILTERS = {
  all: { name: "All", keeps: () => true },
  valid: { name: "Valid", keeps: (result) => result.valid },
  invalid: { name: "Invalid", keeps: (result) => !result.valid },
  warnings: { name: "Warnings", keeps: (result) => result.warnings.length > 0 },
};

function applyFilter(filterName) {
  currentFilter = filterName;

  // The table has one <tbody> for each result, in the same order
  const groups = resultsTable.querySelectorAll("tbody");
  currentResults.forEach((result, index) => {
    groups[index].hidden = !FILTERS[filterName].keeps(result);
  });

  filterButtons.forEach((button) => {
    const filter = FILTERS[button.dataset.filter];
    const amount = currentResults.filter(filter.keeps).length;
    button.textContent = `${filter.name} (${amount})`;
    button.disabled = amount === 0;
    button.setAttribute("aria-pressed", button.dataset.filter === filterName);
  });

  const shown = currentResults.filter(FILTERS[filterName].keeps).length;
  downloadButton.textContent = `Download ${count(shown, "line")} as CSV`;
}

// Saves the lines that are showing now
function handleDownload() {
  const shown = currentResults.filter(FILTERS[currentFilter].keeps);

  // "\uFEFF" at the start tells Excel the file is UTF-8, so Hindi text stays readable
  const file = new Blob(["\uFEFF" + makeCSV(shown)], { type: "text/csv;charset=utf-8" });

  // The usual way to save a file from a page: make a link to it and click the link
  const link = makeElement("a");
  link.href = URL.createObjectURL(file);
  link.download = currentFilter === "all" ? "cin-results.csv" : `cin-results-${currentFilter}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000); // free the memory afterwards
}


// ---------- BUTTONS AND TYPING ----------

// The results stay visible while you correct the list, but they are now old
function handleTyping() {
  if (currentResults.length > 0) {
    changed.textContent = "You changed the list. Check numbers again to update these results.";
  }
}

function handleCheck() {
  removeOldResults();
  const results = checkText(input.value); // from validator.js

  if (results.length === 0) {
    summary.append(makeElement("p", "", "Paste at least one CIN or LLPIN, then check again."));
    input.focus();
    return;
  }
  showResults(results);
}

function handleSample() {
  input.value = SAMPLE;
  handleCheck();
}

function handleClear() {
  input.value = "";
  removeOldResults();
  input.focus();
}

input.addEventListener("input", handleTyping);
checkButton.addEventListener("click", handleCheck);
sampleButton.addEventListener("click", handleSample);
clearButton.addEventListener("click", handleClear);
downloadButton.addEventListener("click", handleDownload);
filterButtons.forEach((button) => {
  button.addEventListener("click", () => applyFilter(button.dataset.filter));
});
