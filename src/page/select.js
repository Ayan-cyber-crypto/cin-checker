// select.js: decides which results to show, and in what order.
// It only works with lists, so it can be tested without a page.

// Each filter has a name for its button, and a rule for which results it keeps
export const FILTERS = {
  all: { name: "All", keeps: () => true },
  invalid: { name: "Invalid", keeps: (result) => !result.valid },
  warnings: { name: "Warnings", keeps: (result) => result.warnings.length > 0 },
  valid: { name: "Valid", keeps: (result) => result.valid },
};

// 0 comes first: what must be fixed, then what to look at, then what is fine
function urgency(result) {
  if (!result.valid) {
    return 0;
  }
  return result.warnings.length > 0 ? 1 : 2;
}

// Returns the results that the filter keeps. With problemsFirst, invalid lines
// come first; lines that are equally urgent stay in the order they were pasted.
export function selectResults(results, filterName, problemsFirst) {
  const kept = results.filter(FILTERS[filterName].keeps);
  return problemsFirst ? kept.sort((a, b) => urgency(a) - urgency(b)) : kept;
}
