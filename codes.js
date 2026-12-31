// codes.js: the lookup tables.
// This file only holds facts. The checking rules go in validator.js.
//
// MCA has not published an official CIN specification, so these lists come
// from published guides and from CINs seen on real companies.


// Character 1 of a CIN
const LISTING_CODES = {
  L: "Listed",
  U: "Unlisted",
};


// Characters 7-8 of a CIN.
// These name the Registrar of Companies (ROC) office, which is why some
// states have more than one code. "note" is only there when it adds something.
const STATE_CODES = {
  // --- One code for the state or union territory ---
  AN: { state: "Andaman and Nicobar Islands" },
  AP: { state: "Andhra Pradesh" },
  AR: { state: "Arunachal Pradesh" },
  AS: { state: "Assam" },
  BR: { state: "Bihar" },
  CH: { state: "Chandigarh" },
  CT: { state: "Chhattisgarh" },
  DD: { state: "Daman and Diu" },
  DN: { state: "Dadra and Nagar Haveli" },
  GA: { state: "Goa" },
  GJ: { state: "Gujarat" },
  HP: { state: "Himachal Pradesh" },
  HR: { state: "Haryana" },
  JH: { state: "Jharkhand" },
  JK: { state: "Jammu and Kashmir" },
  KA: { state: "Karnataka" },
  KL: { state: "Kerala" },
  LD: { state: "Lakshadweep" },
  LH: { state: "Ladakh" },
  ML: { state: "Meghalaya" },
  MN: { state: "Manipur" },
  MP: { state: "Madhya Pradesh" },
  MZ: { state: "Mizoram" },
  NL: { state: "Nagaland" },
  PB: { state: "Punjab" },
  PY: { state: "Puducherry" },
  RJ: { state: "Rajasthan" },
  SK: { state: "Sikkim" },
  TR: { state: "Tripura" },

  // --- Two spellings in use for the same state ---
  OD: { state: "Odisha" },
  OR: { state: "Odisha", note: "Older code; newer CINs use OD" },
  TS: { state: "Telangana" },
  TG: { state: "Telangana", note: "Older code; newer CINs use TS" },
  UT: { state: "Uttarakhand" },
  UR: { state: "Uttarakhand", note: "Older code; newer CINs use UT" },

  // --- States with more than one ROC office ---
  // DC, ME, MR, UW and WR started on 16 February 2026
  DL: { state: "Delhi" },
  DC: { state: "Delhi", note: "ROC Delhi-II" },
  MH: { state: "Maharashtra" },
  ME: { state: "Maharashtra", note: "ROC Nagpur" },
  MR: { state: "Maharashtra", note: "ROC Mumbai-II (Navi Mumbai)" },
  PN: { state: "Maharashtra", note: "ROC Pune" },
  TN: { state: "Tamil Nadu" },
  TZ: { state: "Tamil Nadu", note: "ROC Coimbatore" },
  UP: { state: "Uttar Pradesh" },
  UW: { state: "Uttar Pradesh", note: "ROC Uttar Pradesh-II (Noida)" },
  WB: { state: "West Bengal" },
  WR: { state: "West Bengal", note: "ROC Kolkata-II" },
};


// Codes people type because they are used elsewhere (GST, vehicle plates),
// with the code that CINs use for the same place. Used only for hints.
const STATE_MIXUPS = {
  CG: "CT", // Chhattisgarh
  UK: "UT", // Uttarakhand
  UA: "UT", // Uttarakhand, when it was called Uttaranchal
  LA: "LH", // Ladakh
};


// Characters 13-15 of a CIN.
// isPrivate marks private companies, which can't sell shares on a stock exchange.
const COMPANY_TYPES = {
  PTC: { name: "Private limited company", isPrivate: true },
  PLC: { name: "Public limited company" },
  OPC: { name: "One-person company", isPrivate: true },
  GOI: { name: "Central government company" },
  SGC: { name: "State government company" },
  NPL: { name: "Not-for-profit company (Section 8)" },
  FTC: { name: "Private subsidiary of a foreign company", isPrivate: true },
  FLC: {
    name: "Public limited company (FLC)",
    note: "Most guides say financial lease company; some say subsidiary of a foreign company",
  },
  GAP: { name: "Public company limited by guarantee" },
  GAT: { name: "Private company limited by guarantee", isPrivate: true },
  ULL: { name: "Public company with unlimited liability" },
  ULT: { name: "Private company with unlimited liability", isPrivate: true },
};


// Lets our tests load this file in Node.js. Browsers skip this part.
if (typeof module !== "undefined") {
  module.exports = { LISTING_CODES, STATE_CODES, STATE_MIXUPS, COMPANY_TYPES };
}
