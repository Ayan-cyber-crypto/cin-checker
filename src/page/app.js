// app.js: runs the page. It keeps what we know in "state", and draws the page from it.

import { checkText } from "../rules/check.js";
import { FILTERS, selectResults } from "./select.js";
import { drawResult, makeElement } from "./draw.js";
import { makeCSV } from "./csv.js";

const find = (id) => document.getElementById(id);
const input = find("input");
const filterButtons = document.querySelectorAll("#filters button");

const PAGE_SIZE = 50; // drawing thousands of rows at once would freeze the browser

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

const state = {
  results: [],          // from the last check
  filter: "all",
  problemsFirst: true,
  limit: PAGE_SIZE,     // how many rows to draw
};


// ---------- WORDS ----------

// "1 line", "2 lines", "1,000 lines"
function count(number, word) {
  return `${number.toLocaleString("en-IN")} ${word}${number === 1 ? "" : "s"}`;
}

function countLines(text) {
  return text.split("\n").filter((line) => line.trim() !== "").length;
}

// The heading says what to do next, not only the numbers
function describeOutcome(results) {
  const invalid = results.filter(FILTERS.invalid.keeps).length;
  if (invalid === 0) {
    return results.length === 1 ? "This number is valid" : `All ${count(results.length, "line")} are valid`;
  }
  if (results.length === 1) {
    return "This number is not valid";
  }
  return `${invalid.toLocaleString("en-IN")} of ${count(results.length, "line")} ${invalid === 1 ? "needs" : "need"} fixing`;
}


// ---------- DRAWING ----------

function drawInputInfo() {
  const lines = countLines(input.value);
  find("line-count").textContent = lines === 0 ? "" : count(lines, "line");
}

function showStatus(text, undo) {
  const status = find("status");
  status.replaceChildren(text);
  if (undo) {
    const button = makeElement("button", "link", "Undo");
    button.type = "button";
    button.addEventListener("click", undo);
    status.append(" ", button);
  }
}

function drawResults() {
  const { results, filter, problemsFirst, limit } = state;
  const selected = selectResults(results, filter, problemsFirst);

  find("results").hidden = results.length === 0;
  if (results.length === 0) {
    return;
  }

  find("outcome").textContent = describeOutcome(results);
  find("names-tip").hidden = results.some((result) => result.type !== "UNKNOWN");

  filterButtons.forEach((button) => {
    const { name, keeps } = FILTERS[button.dataset.filter];
    const amount = results.filter(keeps).length;
    button.textContent = `${name} ${amount.toLocaleString("en-IN")}`;
    button.disabled = amount === 0;
    button.setAttribute("aria-pressed", button.dataset.filter === filter);
  });

  find("order-button").textContent = problemsFirst ? "Show in pasted order" : "Show problems first";
  find("download-button").textContent = `Download ${count(selected.length, "line")} (CSV)`;

  const table = find("results-table");
  table.querySelectorAll("tbody").forEach((group) => group.remove());
  table.append(...selected.slice(0, limit).map((result) => drawResult(result, handleFix)));

  const hiddenRows = selected.length - limit;
  find("more").hidden = hiddenRows <= 0;
  if (hiddenRows > 0) {
    find("more-text").textContent = `Showing ${limit.toLocaleString("en-IN")} of ${count(selected.length, "line")}.`;
    find("more-button").textContent = `Show ${Math.min(PAGE_SIZE, hiddenRows)} more`;
  }
}

function update(changes) {
  Object.assign(state, changes);
  drawResults();
}


// ---------- ACTIONS ----------

function showInputProblem(text) {
  find("input-problem").textContent = text;
  input.setAttribute("aria-invalid", text !== "");
}

function handleCheck() {
  const results = checkText(input.value);
  drawInputInfo();
  showStatus("");
  showInputProblem(results.length === 0 ? "Paste at least one CIN or LLPIN first, or try the sample." : "");
  update({ results, filter: "all", limit: PAGE_SIZE });

  if (results.length === 0) {
    input.focus();
    return;
  }

  // Take the reader to the answer. Focus also makes screen readers say the heading.
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  find("outcome").focus({ preventScroll: true });
  find("results").scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
}

// Puts a suggested number in the list. Only ever runs when the person clicks.
function handleFix(result) {
  const before = input.value;
  const lines = before.split("\n");
  const index = result.lineNumber - 1;

  // The list may have been edited since the check
  if (lines[index] === undefined || lines[index].replace(/\r$/, "") !== result.original) {
    showStatus("The list has changed. Check it again first.");
    return;
  }

  lines[index] = result.fix;
  input.value = lines.join("\n");
  recheckInPlace();
  showStatus(`Line ${result.lineNumber} is now ${result.fix}. Compare it with your document.`, () => {
    input.value = before;
    recheckInPlace();
    showStatus(`Line ${result.lineNumber} is back to what you typed.`);
    find("status").focus({ preventScroll: true });
  });
  find("status").focus({ preventScroll: true });
}

// Checks again without moving the page or changing the filter
function recheckInPlace() {
  const results = checkText(input.value);
  const stillUseful = results.some(FILTERS[state.filter].keeps);
  update({ results, filter: stillUseful ? state.filter : "all" });
}

function handleTyping() {
  drawInputInfo();
  showInputProblem("");
  if (state.results.length > 0) {
    showStatus("You changed the list. Check it again to update these results.");
  }
}

function handleSample() {
  input.value = SAMPLE;
  handleCheck();
}

function handleClear() {
  input.value = "";
  drawInputInfo();
  showStatus("");
  showInputProblem("");
  update({ results: [] });
  input.focus();
}

// Saves the lines that the filter keeps, in the order they were pasted
function handleDownload() {
  const selected = selectResults(state.results, state.filter, false);

  // "\uFEFF" at the start tells Excel the file is UTF-8, so Hindi text stays readable
  const file = new Blob(["\uFEFF" + makeCSV(selected)], { type: "text/csv;charset=utf-8" });

  // The usual way to save a file from a page: make a link to it and click the link
  const link = makeElement("a");
  link.href = URL.createObjectURL(file);
  link.download = state.filter === "all" ? "cin-results.csv" : `cin-results-${state.filter}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000); // free the memory afterwards
}

input.addEventListener("input", handleTyping);
find("check-button").addEventListener("click", handleCheck);
find("sample-button").addEventListener("click", handleSample);
find("clear-button").addEventListener("click", handleClear);
find("download-button").addEventListener("click", handleDownload);
find("order-button").addEventListener("click", () => update({ problemsFirst: !state.problemsFirst, limit: PAGE_SIZE }));
find("more-button").addEventListener("click", () => update({ limit: state.limit + PAGE_SIZE }));
filterButtons.forEach((button) => {
  button.addEventListener("click", () => update({ filter: button.dataset.filter, limit: PAGE_SIZE }));
});

drawInputInfo(); // browsers can bring back old text after a refresh
