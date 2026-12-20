import type { Row } from "./data/datasets";

export function jaroWinkler(a: string, b: string) {
  a = a.toLowerCase(); b = b.toLowerCase();
  if (!a || !b) return 0;
  if (a === b) return 1;
  const md = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const am = new Array(a.length).fill(false), bm = new Array(b.length).fill(false);
  let m = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = Math.max(0, i - md); j < Math.min(b.length, i + md + 1); j++) {
      if (bm[j] || a[i] !== b[j]) continue;
      am[i] = bm[j] = true; m++; break;
    }
  }
  if (!m) return 0;
  let t = 0, k = 0;
  for (let i = 0; i < a.length; i++) {
    if (!am[i]) continue;
    while (!bm[k]) k++;
    if (a[i] !== b[k]) t++;
    k++;
  }
  const jaro = (m / a.length + m / b.length + (m - t / 2) / m) / 3;
  let p = 0;
  while (p < 4 && a[p] === b[p]) p++;
  return jaro + p * 0.1 * (1 - jaro);
}

const NICK: Record<string, string> = { bill: "william", bob: "robert", liz: "elizabeth", rick: "richard", mike: "michael", jen: "jennifer", tom: "thomas", joe: "joseph", pat: "patricia", chuck: "charles" };
const canon = (n: string) => NICK[n.toLowerCase()] ?? n.toLowerCase();

export interface PairFeatures {
  lastNameSim: number; firstNameSim: number; nicknameMatch: boolean; dob: "exact" | "day_month_swap" | "same_year" | "different";
  ssn: "equal" | "missing_one" | "different"; contact: "phone_or_address_equal" | "same_zip" | "different"; genderEqual: boolean; sources: string;
}

export function compare(a: Row, b: Row): { score: number; features: PairFeatures; twinsRule: boolean } {
  const la = String(a.LAST).split("-")[0], lb = String(b.LAST).split("-")[0];
  const lastNameSim = Math.max(jaroWinkler(la, lb), jaroWinkler(String(a.LAST), String(b.LAST)));
  const nicknameMatch = canon(String(a.FIRST)) === canon(String(b.FIRST)) && String(a.FIRST).toLowerCase() !== String(b.FIRST).toLowerCase();
  const firstNameSim = nicknameMatch ? 1 : jaroWinkler(String(a.FIRST), String(b.FIRST));
  const [ya, ma, da] = String(a.BIRTHDATE).split("-");
  const [yb, mb, db] = String(b.BIRTHDATE).split("-");
  const dob: PairFeatures["dob"] = a.BIRTHDATE === b.BIRTHDATE ? "exact" : ya === yb && ma === db && da === mb ? "day_month_swap" : ya === yb ? "same_year" : "different";
  const ssn: PairFeatures["ssn"] = !a.SSN || !b.SSN ? "missing_one" : a.SSN === b.SSN ? "equal" : "different";
  const contact: PairFeatures["contact"] = (a.PHONE && a.PHONE === b.PHONE) || a.ADDRESS === b.ADDRESS ? "phone_or_address_equal" : a.ZIP === b.ZIP ? "same_zip" : "different";
  const dobS = { exact: 1, day_month_swap: 0.7, same_year: 0.2, different: 0 }[dob];
  const ssnS = { equal: 1, missing_one: 0.5, different: 0 }[ssn];
  const conS = { phone_or_address_equal: 1, same_zip: 0.4, different: 0 }[contact];
  const score = 0.3 * lastNameSim + 0.2 * firstNameSim + 0.25 * dobS + 0.15 * ssnS + 0.1 * conS;
  const genderEqual = a.GENDER === b.GENDER;
  const twinsRule = canon(String(a.FIRST)) === canon(String(b.FIRST)) && la.toLowerCase() === lb.toLowerCase() && dob === "exact" && (!genderEqual || ssn === "different");
  return { score: Math.round(score * 1000) / 1000, features: { lastNameSim: Math.round(lastNameSim * 100) / 100, firstNameSim: Math.round(firstNameSim * 100) / 100, nicknameMatch, dob, ssn, contact, genderEqual, sources: `${a.SOURCE} vs ${b.SOURCE}` }, twinsRule };
}

export function blockKey(r: Row) {
  return `${String(r.BIRTHDATE).slice(0, 4)}|${String(r.LAST)[0]?.toUpperCase()}`;
}

/** Ground truth for the injected duplicates (known only because we generated them). */
export function truthPairs(patients: Row[]) {
  const base = patients.filter((p) => !String(p.Id).startsWith("P-D"));
  const set = new Set<string>();
  for (let k = 0; k < 40; k++) {
    const src = base[(k * 9 + 3) % base.length];
    set.add([String(src.Id), `P-D${String(k + 1).padStart(4, "0")}`].sort().join("~"));
  }
  return set;
}
