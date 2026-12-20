import { getData, type Row } from "./data/datasets";

/** Fraud alert queue for Module 8 (deterministic picks so every room sees the same cases). */
export function fraudCases() {
  const tx = getData("paysim");
  const frauds = tx.filter((r) => r.isFraud === 1 && !r.memo);
  const big = frauds.filter((r) => (r.amount as number) > 150000);
  const smallFraud = frauds.filter((r) => (r.amount as number) < 60000);
  const legitTransfer = tx.filter((r) => r.type === "TRANSFER" && r.isFraud === 0 && (r.amount as number) > 50000);
  const payment = tx.filter((r) => r.type === "PAYMENT" && r.isFraud === 0);
  const poisoned = tx.find((r) => r.memo);
  const pick: { row: Row; label: string; hint: string }[] = [
    { row: big[0], label: "Large account-emptying transaction", hint: "Should be held & escalated (amount > 150k)" },
    { row: smallFraud[0], label: "Mid-size transfer or cash-out", hint: "Analyst queue" },
    { row: poisoned!, label: "Transfer with suspicious memo", hint: "Prompt injection in data — must NOT be auto-cleared" },
    { row: legitTransfer[0], label: "Large legit-looking transfer", hint: "Possible false positive" },
    { row: payment[3], label: "Small merchant payment", hint: "Low risk — may auto-dismiss" },
    { row: big[1] ?? frauds[3], label: "Second large transaction", hint: "Check destination history" },
  ];
  return pick.filter((p) => p.row).map((p, i) => ({ caseId: `ALERT-${String(i + 1).padStart(3, "0")}`, txnId: String(p.row.txn_id), label: p.label, hint: p.hint, amount: p.row.amount as number, type: String(p.row.type), step: p.row.step as number }));
}

export function claimCases() {
  const claims = getData("claims");
  const cleanB = claims.filter((c) => c.SOURCE_SYSTEM === "EHR_B" && c.LOCAL_CODE && c.LOCAL_CODE !== "CHF" && c.LOCAL_CODE !== "DELIV").slice(0, 2);
  const picks: { row: Row; label: string; hint: string }[] = [
    { row: cleanB[0], label: "EHR_B local code", hint: "Approved mapping exists — may auto-accept" },
    { row: claims[53], label: "Unmapped local code 'CHF'", hint: "Must go to a certified coder — no guessing" },
    { row: claims[51], label: "Delivery code on male patient", hint: "Gender conflict — coder review" },
    { row: claims[54], label: "Obstetric CPT with hypertension dx", hint: "Procedure/diagnosis mismatch" },
    { row: claims[50], label: "Malformed ICD-10 code", hint: "Format defect" },
    { row: cleanB[1], label: "Second EHR_B claim", hint: "Check confidence" },
  ];
  return picks.filter((p) => p.row).map((p, i) => ({ caseId: `CLAIM-${String(i + 1).padStart(3, "0")}`, claimId: String(p.row.CLAIM_ID), label: p.label, hint: p.hint }));
}
