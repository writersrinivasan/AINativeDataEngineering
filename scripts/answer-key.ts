/** Prints the answer-key numbers the trainer kit refers to (deterministic seeded data). Run: npm run answer-key */
import { getData } from "../lib/data/datasets";
import { duplicateKeys, profileColumn } from "../lib/profile";
import { fraudCases, claimCases } from "../lib/cases";

const tx = getData("paysim"), apps = getData("home_credit"), bureau = getData("bureau"), pts = getData("patients"), claims = getData("claims"), adm = getData("admissions");
const frauds = tx.filter((r) => r.isFraud === 1);
const out: Record<string, unknown> = {
  "transactions rows": tx.length,
  "distinct txn_id": new Set(tx.map((r) => r.txn_id)).size,
  "duplicate txn_id keys": duplicateKeys(tx, "txn_id").duplicateKeys,
  "isFraud = 1 rows": frauds.length,
  "fraud rate by count %": ((100 * frauds.length) / tx.length).toFixed(3),
  "fraud rate by amount % (the wrong M11 tile)": ((100 * frauds.reduce((a, r) => a + (r.amount as number), 0)) / tx.reduce((a, r) => a + Math.max(0, r.amount as number), 0)).toFixed(2),
  "negative amounts": tx.filter((r) => (r.amount as number) < 0).length,
  "null oldbalanceOrg": tx.filter((r) => r.oldbalanceOrg === null).length,
  "frauds by type": JSON.stringify(Object.fromEntries(["TRANSFER", "CASH_OUT"].map((t) => [t, frauds.filter((r) => r.type === t).length]))),
  "applications rows": apps.length,
  "applications TARGET rate %": ((100 * apps.filter((r) => r.TARGET === 1).length) / apps.length).toFixed(2),
  "DAYS_EMPLOYED = 365243": apps.filter((r) => r.DAYS_EMPLOYED === 365243).length,
  "EXT_SOURCE_1 null %": profileColumn(apps, "EXT_SOURCE_1").nullPct,
  "EXT_SOURCE_3 null %": profileColumn(apps, "EXT_SOURCE_3").nullPct,
  "OCCUPATION_TYPE null %": profileColumn(apps, "OCCUPATION_TYPE").nullPct,
  "CODE_GENDER XNA": apps.filter((r) => r.CODE_GENDER === "XNA").length,
  "bureau rows": bureau.length,
  "patients rows": pts.length,
  "claims rows": claims.length,
  "claims DIAGNOSIS_CODE null": claims.filter((r) => r.DIAGNOSIS_CODE === null).length,
  "admissions rows": adm.length,
  "admissions distinct subjects": new Set(adm.map((r) => r.subject_id)).size,
  "most common admission_type": profileColumn(adm, "admission_type").top?.[0],
  "readmit_30d rate % (correct)": ((100 * adm.filter((r) => r.readmit_30d === 1).length) / adm.length).toFixed(2),
  "readmit / distinct subjects % (wrong M11 tile)": ((100 * adm.filter((r) => r.readmit_30d === 1).length) / new Set(adm.map((r) => r.subject_id)).size).toFixed(2),
  "lactate > 2": adm.filter((r) => (r.max_lactate as number) > 2).length,
  "creatinine > 1.5 (correct)": adm.filter((r) => (r.max_creatinine as number) > 1.5).length,
  "creatinine >= 1.5 (wrong tile)": adm.filter((r) => (r.max_creatinine as number) >= 1.5).length,
  "escalations TRANSFER/CASH_OUT > 150k": tx.filter((r) => (r.type === "TRANSFER" || r.type === "CASH_OUT") && (r.amount as number) > 150000).length,
};
console.table(out);
console.log("Fraud cases (M8):", fraudCases());
console.log("Claim cases (M8):", claimCases());
