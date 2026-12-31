# CIN Checker

**Live page: [cin-checker-xi-tawny.vercel.app](https://cin-checker-xi-tawny.vercel.app)** ([tests](https://cin-checker-xi-tawny.vercel.app/tests.html))

Paste a list of Indian company and LLP numbers, one per line, and see what each one means.

- **CIN** (Corporate Identity Number): 21 characters, given to every company, for example `L17110MH1973PLC019786`
- **LLPIN** (LLP Identification Number): given to every limited liability partnership, for example `AAA-1234`

For each line, the page shows:

- whether it is valid, and if not, exactly what is wrong
- company or LLP
- listed or unlisted
- state
- year of incorporation
- company type (public, private, one-person, government and others)

It also gives hints ("Did you mean ...?"), warns about duplicates and unusual combinations, filters the results and downloads them as a CSV file.

## Run it

Use the live page, or run it on your own computer. There is nothing to install: download the files and open `index.html` in a browser.

The page is plain HTML, CSS and JavaScript. It has no server, and the pasted list never leaves the browser.

## Test it

Open `tests.html` in a browser, or run `node tests.js`.

There are 70 tests. One checks every combination of listing letter, state code and company type. Another damages 20,000 correct numbers at random and compares each answer with a separate definition of a correct number.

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

- **Every error is listed, not only the first**, so a line can be corrected in one go.
- **The right part gets the blame.** If a CIN is too short, every later character moves. The checker then splits it where letters change to digits, which shows which part is short or missing.
- **Small letters and extra spaces are accepted**, and a note says what was changed.
- **A missing hyphen in an LLPIN is an error**, because the hyphen is part of the format.
- **Nothing is corrected silently.** "Did you mean" is a suggestion, and it is shown only if it passes every check.
- **Unusual is not the same as wrong.** A listed private company gets a warning, not an error.
- **Old and new state codes both work**, such as `OR` and `OD` for Odisha.
- **The industry code is not translated.** The official list of industry codes has changed over time, so the same code can mean different things.

## Limits

- **Valid means correctly formed. It does not prove that the company exists or is active.** Only the records at [mca.gov.in](https://www.mca.gov.in) can confirm that, and a lookup there asks for a captcha.
- A typo that still looks correct, such as 1974 for 1973, can't be detected.
- The Ministry of Corporate Affairs (MCA) has not published a full CIN specification that I could find. The code lists come from the guides below. If a new code appears, add it to `codes.js`.
- Guides disagree about the type `FLC`: financial lease company, or public subsidiary of a foreign company. Both are public companies, so the page shows "Public limited company (FLC)" with a note.
- The state comes from the code in the CIN. A few companies carry the code of a neighbouring ROC, for example some Sikkim companies show `WB`.

## Files

| File | Job |
|---|---|
| `codes.js` | The tables of state and company type codes |
| `validator.js` | All the checking rules; it never touches the page |
| `csv.js` | Turns the results into a CSV file |
| `app.js` | Connects the page to the rules and draws the results |
| `index.html`, `style.css` | The page and its design |
| `tests.html`, `tests.js` | The tests |
| `vercel.json` | Security headers; they also stop the page from sending data anywhere |

## Sources

- [CIN format, state and ROC codes, including the five codes added in February 2026](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html) (FalconEbiz)
- [CIN structure and company types](https://taxguru.in/company-law/corporate-identity-number-cin-structure-cin.html) (TaxGuru)
- [LLPIN format](https://www.incorpx.io/blog/llpin-llp-identification-number) (IncorpX)

The fonts are Anek Latin and JetBrains Mono. Both are free under the SIL Open Font License; the licences are in the `fonts` folder.
