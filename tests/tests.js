// tests.js: checks that the rules work.
// Two ways to run it: open tests.html in a browser, or run "npm test".

import { LISTING_CODES, STATE_CODES, COMPANY_TYPES } from "../src/rules/codes.js";
import { checkText } from "../src/rules/check.js";
import { csvCell, makeCSV } from "../src/page/csv.js";
import { selectResults } from "../src/page/select.js";


// ---------- A TINY TEST TOOL ----------

const testResults = []; // one { group, name, passed, details } for each test
let currentGroup = "";

function group(name) {
  currentGroup = name;
}

// Passes if the two values are the same. JSON.stringify lets us compare lists too.
function test(name, actual, expected) {
  const passed = JSON.stringify(actual) === JSON.stringify(expected);
  const details = passed ? "" : `Expected ${JSON.stringify(expected)}, but got ${JSON.stringify(actual)}`;
  testResults.push({ group: currentGroup, name, passed, details });
}

// Short ways to get what a test needs from one line
const checkLine = (text) => checkText(text)[0];
const errorParts = (text) => checkLine(text).errors.map((error) => error.part);
const warningParts = (text) => checkText(text).map((result) => result.warnings.map((warning) => warning.part));


// ---------- THE TESTS ----------

group("Valid CINs");
{
  const { valid, details } = checkLine("L17110MH1973PLC019786");
  test("The example from the brief is valid", valid, true);
  test("It is a company", details.entity, "Company");
  test("It is listed", details.listing, "Listed");
  test("Its state is Maharashtra", details.state, "Maharashtra");
  test("Its year is 1973", details.year, 1973);
  test("Its type is public limited", details.companyType, "Public limited company");
}
test("U means unlisted", checkLine("U62013ME2026PTC475068").details.listing, "Unlisted");
test("A 2026 code works: ME is Maharashtra", checkLine("U62013ME2026PTC475068").details.state, "Maharashtra");
test("Old and new codes both work: OR and OD are Odisha",
  ["OR", "OD"].map((code) => checkLine(`U17110${code}2015PTC019786`).details.state), ["Odisha", "Odisha"]);
test("One-person company", checkLine("U62099OD2025OPC050509").details.companyType, "One-person company");
test("Central government company", checkLine("L17110DL1993GOI054155").details.companyType, "Central government company");
{
  // Every listing letter with every state code and every company type
  const wrong = [];
  for (const listing of Object.keys(LISTING_CODES)) {
    for (const state of Object.keys(STATE_CODES)) {
      for (const type of Object.keys(COMPANY_TYPES)) {
        const cin = `${listing}17110${state}1973${type}019786`;
        if (!checkLine(cin).valid) {
          wrong.push(cin);
        }
      }
    }
  }
  test("Every combination of listing, state and type code is valid", wrong, []);
}

group("Broken CINs: the right part is blamed");
{
  const thisYear = new Date().getFullYear();
  test("First letter is not L or U", errorParts("X17110MH1973PLC019786"), ["listing"]);
  test("Letter O typed in the industry code", errorParts("L1711OMH1973PLC019786"), ["industry"]);
  test("Unknown state code", errorParts("L17110XX1973PLC019786"), ["state"]);
  test("This year is accepted", errorParts(`U17110MH${thisYear}PLC019786`), []);
  test("Next year is in the future", errorParts(`U17110MH${thisYear + 1}PLC019786`), ["year"]);
  test("1850 is accepted", errorParts("U17110MH1850PLC019786"), []);
  test("1849 is too early", errorParts("U17110MH1849PLC019786"), ["year"]);
  test("Unknown company type", errorParts("L17110MH1973ABC019786"), ["companyType"]);
  test("Letter in the registration number", errorParts("L17110MH1973PLC01978X"), ["registration"]);
  test("Hyphens inside", errorParts("L17110-MH-1973-PLC-019786"), ["characters"]);
  test("Every mistake is listed, from left to right", errorParts("X17110XX1700ABC01978X"),
    ["listing", "state", "year", "companyType", "registration"]);
}

group("The wrong character is named");
{
  const firstError = (text) => checkLine(text).errors[0].message;
  test("Letter O among the digits of a CIN", firstError("L1711OMH1973PLC019786"),
    'Industry code should be 5 digits, but "1711O" contains the letter "O" at character 6.');
  test("Digit 0 among the letters of a CIN", firstError("L17110M01973PLC019786"),
    'State code should be 2 letters, but "M0" contains the digit "0" at character 8.');
  test("Letter O in an LLPIN", firstError("AAA-12O4"),
    'Second part should be 4 digits, but "12O4" contains the letter "O".');
}

group("Broken CINs: something is missing or extra");
test("One digit missing from the industry code", errorParts("L1711MH1973PLC019786"), ["length", "industry"]);
test("One digit too many at the end", errorParts("L17110MH1973PLC0197866"), ["length", "registration"]);
test("No listing letter", errorParts("17110MH1973PLC019786"), ["length", "listing"]);
test("No industry code", errorParts("LMH1973PLC019786"), ["length", "industry"]);
test("No state", errorParts("L171101973PLC019786"), ["length", "state"]);
test("No year", errorParts("L17110MHPLC019786"), ["length", "year"]);
test("No company type", errorParts("L17110MH1973019786"), ["length", "companyType"]);
test("No registration number", errorParts("L17110MH1973PLC"), ["length", "registration"]);

group("LLPINs");
test("AAA-1234 is valid", checkLine("AAA-1234").valid, true);
test("It is an LLP", checkLine("AAA-1234").details.entity, "LLP");
test("Listing does not apply", checkLine("AAA-1234").details.listing, "Not applicable");
test("We don't guess a state or year",
  [checkLine("AAA-1234").details.state, checkLine("AAA-1234").details.year], ["Not in an LLPIN", "Not in an LLPIN"]);
test("Hyphen missing", errorParts("AAA1234"), ["hyphen"]);
test("Two hyphens", errorParts("AAA--1234"), ["hyphen"]);
test("Two letters", errorParts("AA-1234"), ["letters"]);
test("Three digits", errorParts("AAA-123"), ["digits"]);
test("Two mistakes at once", errorParts("AA-123"), ["letters", "digits"]);

group("Messy input");
test("Small letters and spaces are tidied", checkLine("  l17110 mh1973 plc019786 ").value, "L17110MH1973PLC019786");
test("A long dash becomes a hyphen", checkLine("AAA\u20131234").value, "AAA-1234");
test("Tidying is explained in a note", checkLine("aaa - 1234").note,
  'You typed "aaa - 1234", which we read as AAA-1234 (small letters changed to capitals, spaces removed).');
test("No note if nothing was changed", checkLine("AAA-1234").note, null);
test("Blank lines are skipped, and line numbers stay right",
  checkText("AAA-1234\n\n  \r\nAAB-1234").map((result) => result.lineNumber), [1, 4]);
test("An empty box gives no results", checkText(" \n "), []);

group("Lines that are neither");
test("A company name", errorParts("Reliance Industries"), ["type"]);
test("A phone number", errorParts("9876543210"), ["type"]);
test("HTML code", errorParts("<b>hello</b>"), ["type"]);

group("Hints");
test("Missing hyphen", checkLine("AAA1234").hint, "Did you mean AAA-1234?");
test("Letter O in place of zero", checkLine("L1711OMH1973PLC019786").hint,
  'Did you mean L17110MH1973PLC019786? (the letter "O" should be the digit "0")');
test("Extra text on the line", checkLine("CIN: L17110MH1973PLC019786").hint,
  "Found L17110MH1973PLC019786 on this line. Remove the other text around it.");
test("Two numbers on one line", checkLine("AAA-1234, AAB-1234").hint,
  "Found 2 numbers on this line. Put each one on its own line.");
test("Wrong code for a state", checkLine("U17110CG2015PTC019786").hint, "CINs use CT for Chhattisgarh, not CG.");
test("A GSTIN", checkLine("27AAAAA0000A1Z5").hint, "This looks like a GSTIN (GST number), not a CIN or LLPIN.");
test("No guess when a digit is missing", checkLine("L1711MH1973PLC019786").hint, null);

group("Warnings");
test("The same number twice", warningParts("AAA-1234\naaa - 1234"), [[], ["duplicate"]]);
test("A listed private company", warningParts("L17110MH1973PTC019786"), [["listing"]]);
test("A warning does not make a number invalid", checkLine("L17110MH1973PTC019786").valid, true);
test("CINs that differ only in the type", warningParts("U17110MH1973PLC019786\nU17110MH1973PTC019786"), [[], ["similar"]]);
test("Different companies get no warning", warningParts("U17110MH1973PLC019786\nU17110MH1973PLC019787"), [[], []]);
test("Registration number of all zeros", warningParts("U17110MH1973PLC000000"), [["registration"]]);

group("One-click fixes");
{
  const fixFor = (text) => checkLine(text).fix;
  test("Missing hyphen", fixFor("AAA1234"), "AAA-1234");
  test("Letter O in place of zero", fixFor("L1711OMH1973PLC019786"), "L17110MH1973PLC019786");
  test("Extra text on the line", fixFor("CIN: L17110MH1973PLC019786"), "L17110MH1973PLC019786");
  test("Wrong code for a state", fixFor("U17110CG2015PTC019786"), "U17110CT2015PTC019786");
  test("No fix if there is a second problem", fixFor("U17110CG2099PTC019786"), null);
  test("No fix if a digit is missing", fixFor("L1711MH1973PLC019786"), null);
  test("No fix for two numbers on one line", fixFor("AAA-1234, AAB-1234"), null);
  test("Nothing to fix on a valid line", fixFor("AAA-1234"), null);
}

group("Filters and order");
{
  // Line 1 valid, 2 invalid, 3 valid with a warning, 4 invalid
  const results = checkText("AAA-1234\nAAA1234\nAAA-1234\nhello");
  const lines = (filter, problemsFirst) => selectResults(results, filter, problemsFirst).map((result) => result.lineNumber);
  test("Problems first: invalid, then warnings, then valid", lines("all", true), [2, 4, 3, 1]);
  test("Pasted order", lines("all", false), [1, 2, 3, 4]);
  test("Only invalid", lines("invalid", true), [2, 4]);
  test("Only warnings", lines("warnings", true), [3]);
  test("Only valid", lines("valid", false), [1, 3]);
  test("Sorting does not change the original list", results.map((result) => result.lineNumber), [1, 2, 3, 4]);
}

group("CSV file");
test("Commas and quotes are kept safe", csvCell('a "b", c'), '"a ""b"", c"');
test("A formula is turned into plain text", csvCell("=1+1"), '"\'=1+1"');
test("One heading row, then one row for each line", makeCSV(checkText("AAA-1234\nhello")).split("\r\n").length, 3);

group("Random mistakes");
{
  // A separate, simple definition of a correct number, to compare our answers with
  const states = Object.keys(STATE_CODES).join("|");
  const types = Object.keys(COMPANY_TYPES).join("|");
  const cinShape = new RegExp(`^[LU][0-9]{5}(?:${states})([0-9]{4})(?:${types})[0-9]{6}$`);
  const isCorrect = (text) => {
    const cin = text.match(cinShape);
    return cin
      ? Number(cin[1]) >= 1850 && Number(cin[1]) <= new Date().getFullYear()
      : /^[A-Z]{3}-[0-9]{4}$/.test(text);
  };

  const random = (limit) => Math.floor(Math.random() * limit);
  const characters = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ01234567890123456789-–., /abcकé😀<\"="];
  const starts = ["L17110MH1973PLC019786", "U62013ME2026PTC475068", "AAA-1234"];

  const LINES = 20000;
  const wrongAnswers = [];
  const noReason = [];
  for (let i = 0; i < LINES; i++) {
    // Take a correct number and damage it 1 to 4 times
    const line = [...starts[random(starts.length)]];
    for (let times = 1 + random(4); times > 0; times--) {
      const newCharacters = random(3) === 0 ? [] : [characters[random(characters.length)]];
      line.splice(random(line.length + 1), random(2), ...newCharacters);
    }

    const result = checkLine(line.join(""));
    if (result.valid !== isCorrect(result.value)) {
      wrongAnswers.push(line.join(""));
    }
    if (!result.valid && result.errors.length === 0) {
      noReason.push(line.join(""));
    }
  }
  test(`${LINES.toLocaleString("en-IN")} randomly damaged numbers are all judged correctly`, wrongAnswers.slice(0, 5), []);
  test("Every invalid one gets a reason", noReason.slice(0, 5), []);
}


// ---------- SHOWING THE RESULTS ----------

const failures = testResults.filter((result) => !result.passed);
const testSummary = failures.length === 0
  ? `All ${testResults.length} tests passed`
  : `${failures.length} of ${testResults.length} tests failed`;

if (typeof document !== "undefined") {
  // In the browser: a heading and a list for each group
  const summaryElement = document.getElementById("test-summary");
  summaryElement.textContent = testSummary;
  summaryElement.className = failures.length === 0 ? "pass" : "fail";

  const area = document.getElementById("test-groups");
  let list;
  let lastGroup;
  for (const result of testResults) {
    if (result.group !== lastGroup) {
      const heading = document.createElement("h2");
      heading.textContent = result.group;
      list = document.createElement("ul");
      const section = document.createElement("section");
      section.append(heading, list);
      area.append(section);
      lastGroup = result.group;
    }

    const item = document.createElement("li");
    item.className = result.passed ? "pass" : "fail";
    item.textContent = `${result.passed ? "✓" : "✕"} ${result.name}${result.passed ? "" : `. ${result.details}`}`;
    list.append(item);
  }
} else {
  // In Node.js: print the failures and the summary
  failures.forEach((result) => console.log(`FAILED  ${result.group}: ${result.name}\n        ${result.details}`));
  console.log(testSummary);
  process.exitCode = failures.length === 0 ? 0 : 1;
}
