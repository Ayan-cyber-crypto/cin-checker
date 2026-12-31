// draw.js: turns one result into table rows.
// It always uses textContent, never innerHTML, so pasted text can never run as code.

import { CIN_PARTS, splitCIN } from "../rules/cin.js";
import { wrongCharacters } from "../rules/shared.js";

const LONGEST_SHOWN = 40; // longer text would push everything else off the screen

export function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

function shorten(text) {
  return text.length > LONGEST_SHOWN ? `${text.slice(0, LONGEST_SHOWN)}…` : text;
}


// ---------- THE NUMBER ----------

// Marks a bad part, and marks the exact character if only one or two are wrong
function drawBadPiece(text, expected) {
  const piece = makeElement("span", "piece bad");
  const wrong = wrongCharacters(text, expected);

  [...text].forEach((character, index) => {
    const isCulprit = wrong.length <= 2 && wrong.includes(index);
    piece.append(isCulprit ? makeElement("span", "culprit", character) : character);
  });
  return piece;
}

// Shows a CIN in its six parts, with the bad ones marked. Other text is shown whole.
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
      slot.title = `${part.label} is missing`;
      cell.append(slot);
    } else if (badParts.includes(part.key)) {
      cell.append(drawBadPiece(text, part.expected));
    } else {
      cell.append(makeElement("span", "piece", text));
    }
  });
}


// ---------- WHAT THE NUMBER MEANS ----------

function drawFact(value, note) {
  const cell = makeElement("td", "fact", value === null ? "–" : value);
  if (note) {
    cell.append(makeElement("span", "note", note));
  }
  return cell;
}

function drawFacts(result) {
  const { entity, listing, state, stateNote, year, companyType, companyTypeNote } = result.details;

  if (result.type === "UNKNOWN") {
    const cell = makeElement("td", "fact quiet", "Nothing to read");
    cell.colSpan = 5;
    return [cell];
  }

  if (result.type === "LLPIN") {
    // One cell in place of listing, state and year
    const cell = makeElement("td", "fact quiet", "Not contained in an LLPIN");
    cell.colSpan = 3;
    return [drawFact(entity), cell, drawFact(companyType)];
  }

  return [
    drawFact(entity),
    drawFact(listing),
    drawFact(state, stateNote),
    drawFact(year),
    drawFact(companyType, companyTypeNote),
  ];
}

// Phones have no room for the columns, so they show the same facts as one sentence
function describeFacts(result) {
  const { entity, listing, state, year, companyType } = result.details;

  if (result.type === "UNKNOWN") {
    return null;
  }
  if (result.type === "LLPIN") {
    return `${companyType}. An LLPIN has no listing, state or year.`;
  }
  const facts = [companyType || entity, listing && listing.toLowerCase(), state, year];
  return facts.filter((fact) => fact !== null).join(", ");
}


// ---------- ERRORS, HINT, NOTE AND WARNINGS ----------

// Quoted text and full numbers use the fixed-width font, where the letter O
// and the digit 0 look different
function drawMessage(className, text) {
  const item = makeElement("li", className);
  const special = /("[^"]+"|[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}|[A-Z]{3}-[0-9]{4})/;

  // split() with brackets in the pattern keeps the special parts, at odd positions
  text.split(special).forEach((part, index) => {
    item.append(index % 2 === 1 ? makeElement("span", "number", shorten(part)) : part);
  });
  return item;
}

function drawMessages(result, onFix) {
  const list = makeElement("ul");
  result.errors.forEach((error) => list.append(drawMessage("message-error", error.message)));

  if (result.hint) {
    const item = drawMessage("message-hint", result.hint);
    if (result.fix) {
      const button = makeElement("button", "fix", "Use this number");
      button.type = "button";
      button.setAttribute("aria-label", `Use this number, ${result.fix}, on line ${result.lineNumber}`);
      button.addEventListener("click", () => onFix(result));
      item.append(" ", button);
    }
    list.append(item);
  }

  if (result.note) {
    list.append(drawMessage("message-note", result.note));
  }
  result.warnings.forEach((warning) => list.append(drawMessage("message-warning", `Warning: ${warning.message}`)));

  return list.children.length > 0 ? list : null;
}


// ---------- ONE RESULT ----------

// Returns a <tbody>: the main row, and a row of messages if there are any.
// onFix(result) is called when "Use this number" is clicked.
export function drawResult(result, onFix) {
  const group = makeElement("tbody", result.valid ? "is-valid" : "is-invalid");

  const row = makeElement("tr", "main-row");
  const numberCell = makeElement("td", "cell-number");
  drawNumber(numberCell, result);
  row.append(
    makeElement("td", "cell-line", result.lineNumber),
    numberCell,
    makeElement("td", "cell-result", result.valid ? "✓ Valid" : "✕ Invalid"),
    ...drawFacts(result),
  );
  const sentence = describeFacts(result);
  if (sentence) {
    row.append(makeElement("td", "phone-facts", sentence));
  }
  group.append(row);

  const messages = drawMessages(result, onFix);
  if (messages) {
    const messageRow = makeElement("tr", "messages");
    const cell = makeElement("td");
    cell.colSpan = 7;
    cell.append(messages);
    messageRow.append(makeElement("td"), cell); // the empty cell sits under "Line"
    group.append(messageRow);
  }
  return group;
}
