# CIN Checker

**Live page: [cin-checker-xi-tawny.vercel.app](https://cin-checker-xi-tawny.vercel.app)** ([tests](https://cin-checker-xi-tawny.vercel.app/tests.html))

Paste a list of Indian company and LLP numbers, one per line. For each line, the page shows whether it is valid, exactly what is wrong if it isn't, and what it means: company or LLP, listed or unlisted, state, year of incorporation and company type.

- **CIN** (Corporate Identity Number): 21 characters, given to every company, for example `L17110MH1973PLC019786`
- **LLPIN** (LLP Identification Number): given to every limited liability partnership, for example `AAA-1234`

Made by Ayan Bera as a project for FileSure. It is not an official FileSure page.

## What it does

- Lists every problem on a line, and marks the exact wrong character or the missing part
- Suggests a correction when there is only one sensible answer, with one click to use it and one to undo it
- Shows problems first, with filters for invalid lines, warnings and valid lines
- Warns about duplicates, and about valid numbers that look unusual
- Downloads the lines you are looking at as a CSV file
- Handles 100,000 lines in about 1.5 seconds on the machine it was tested on, by drawing 50 rows at a time

## Architecture

There is no server and no build step. The page is plain HTML, CSS and JavaScript modules, and the pasted list never leaves the browser.

```mermaid
flowchart LR
  text[Pasted text] --> clean
  subgraph rules [src/rules: knows the numbers, not the page]
    clean[clean.js] --> detect[detect.js]
    detect --> cin[cin.js]
    detect --> llpin[llpin.js]
    cin --> hints[hints.js]
    llpin --> hints
    hints --> warnings[warnings.js]
  end
  warnings --> results[List of results]
  results --> page
  subgraph page [src/page: knows the page, not the rules]
    app[app.js] --> select[select.js] --> draw[draw.js]
    select --> csv[csv.js]
  end
```

| File | Job |
|---|---|
| `src/rules/check.js` | The only way in: `checkText(text)` returns a list of results |
| `src/rules/codes.js` | The tables of state and company type codes. A new code is one new line here |
| `src/rules/clean.js` | Splits the text into lines, tidies them, and records what was changed |
| `src/rules/detect.js` | Works out what the person was trying to type, so a broken CIN still gets CIN advice |
| `src/rules/cin.js`, `llpin.js` | Check one number and explain it |
| `src/rules/hints.js`, `warnings.js` | Suggest corrections, and point out unusual numbers |
| `src/page/app.js` | Keeps the page's state, and draws the page from it |
| `src/page/select.js` | Filters and sorts the results |
| `src/page/draw.js`, `csv.js` | Turn results into table rows, or into a CSV file |

Three choices behind this:

- **The rules never touch the page.** They can be tested alone, and could move to a server or an API without changes.
- **Rules describe a correct number, not every possible mistake.** Anything that doesn't match is invalid, even a mistake nobody thought of.
- **Security headers in `vercel.json` stop the page from sending data anywhere**, so "Nothing is uploaded" is enforced, not only promised.

## How a CIN is read

| Characters | Part | In `L17110MH1973PLC019786` |
|---|---|---|
| 1 | Listing: `L` listed, `U` unlisted | `L` |
| 2-6 | Industry code | `17110` |
| 7-8 | State, or Registrar of Companies (ROC) office | `MH`, Maharashtra |
| 9-12 | Year of incorporation | `1973` |
| 13-15 | Company type | `PLC`, public limited |
| 16-21 | Registration number | `019786` |

An LLPIN is only a serial number: three letters, a hyphen and four digits. It contains no state or year, so the page says so instead of guessing.

## Decisions

- **The right part gets the blame.** If a CIN is too short, every later character moves. The checker then splits it where letters change to digits, which shows which part is short or missing.
- **Small letters and extra spaces are accepted**, and a note says what was changed.
- **A missing hyphen in an LLPIN is an error**, because the hyphen is part of the format.
- **Nothing is corrected silently.** A correction is offered only if it passes every check, and used only if you click it. If a digit is missing, no correction is offered, because a guess could be a different company's number.
- **Unusual is not the same as wrong.** A listed private company gets a warning, not an error.
- **Old and new state codes both work**, such as `OR` and `OD` for Odisha.
- **The industry code is not translated.** The official list has changed over time, so the same code can mean different things.
- **The purple is darker than FileSure's.** White text on their button purple has a contrast of 4.2:1, and small text needs 4.5:1.

## Limits

- **Valid means correctly formed. It does not prove that the company exists or is active.** The records at [mca.gov.in](https://www.mca.gov.in) can confirm that, and a lookup there asks for a captcha.
- A typo that still looks correct, such as 1974 for 1973, can't be detected.
- I could not find a full official specification of the CIN. The code lists come from the guides below.
- Guides disagree about the type `FLC`: financial lease company, or public subsidiary of a foreign company. Both are public companies, so the page shows "Public limited company (FLC)" with a note.
- The state comes from the code in the CIN. A few companies carry the code of a neighbouring ROC, for example some Sikkim companies show `WB`.

## Run it and test it

Browsers only load JavaScript modules from a web server, so opening `index.html` by double-clicking does not work. In this folder, run:

```
python -m http.server
```

Then open `http://localhost:8000`, or `http://localhost:8000/tests.html` for the tests. With Node.js you can also run `npm test`.

There are 84 tests. One checks every combination of listing letter, state code and company type. Another damages 20,000 correct numbers at random and compares each answer with a separate definition of a correct number.

## How AI was used

Claude wrote the code, the tests and this README. I directed the work step by step, tried each step in the browser, and decided what to change. Some of what came from that:

- I asked for the concepts and a plan before any code, then for one step at a time so that I could follow and review it.
- I asked what happens to mistakes that no rule expects. The answer was tested by feeding the checker 500,000 randomly damaged lines.
- I noticed that `aaa - 1234` was tidied into `AAA-1234` without saying so. The page now explains every change it makes.
- I questioned an error that said "should be 5 digits, but found 17110". It contained the letter O, which looks like a zero. The page now names and marks the exact character.
- I asked whether the page really checks with MCA. It doesn't, so the page and this README say clearly what "valid" means.
- I had the finished page checked against the judging points. That led to this version: FileSure's look, problems first, compact results on phones, and long lists that don't freeze.

## Sources

- [CIN format, state and ROC codes, including the five codes added in February 2026](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html) (FalconEbiz)
- [CIN structure and company types](https://taxguru.in/company-law/corporate-identity-number-cin-structure-cin.html) (TaxGuru)
- [LLPIN format](https://www.incorpx.io/blog/llpin-llp-identification-number) (IncorpX)

The fonts are Geist and Geist Mono, free under the SIL Open Font License. The licence is in the `fonts` folder.
