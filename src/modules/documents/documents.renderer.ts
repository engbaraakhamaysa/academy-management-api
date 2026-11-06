import type { source } from "./documents.repository.js";
export const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!,
  );
export function renderDocument(
  kind: "receipt" | "refund" | "teacher-payment",
  data: Awaited<ReturnType<typeof source>>,
) {
  const titles = {
    receipt: "Student receipt",
    refund: "Refund voucher",
    "teacher-payment": "Teacher payment voucher",
  };
  const record = data.record;
  const prefix = { receipt: "R", refund: "RF", "teacher-payment": "TP" }[kind];
  const fields: [string, unknown][] = [
    ["Document", `${prefix}-${record.id}`],
    ["Status", record.status],
    ["Name", data.person.name],
    ["Phone", data.person.phone],
    ["Business date", record.paidOn],
    ["Amount (ILS)", record.amount],
    ["Recorded by", record.createdBy],
    ["Recorded at", record.createdAt.toISOString()],
  ];
  if ("method" in record) fields.push(["Method", record.method]);
  if ("reason" in record) fields.push(["Reason", record.reason]);
  if ("voidReason" in record && record.voidReason)
    fields.push(
      ["Void reason", record.voidReason],
      ["Voided by", record.voidedBy],
      ["Voided at", record.voidedAt?.toISOString()],
    );
  if ("reverseReason" in record && record.reverseReason)
    fields.push(
      ["Reversal reason", record.reverseReason],
      ["Cash returned on", record.returnedOn],
      ["Reversed by", record.reversedBy],
      ["Reversed at", record.reversedAt?.toISOString()],
    );
  const details = fields
    .map(
      ([label, value]) =>
        `<tr><th>${escapeHtml(label)}</th><td dir="auto">${escapeHtml(value)}</td></tr>`,
    )
    .join("");
  const allocations = data.allocations.length
    ? `<h2>Enrollment allocations</h2><table><thead><tr><th>Enrollment</th><th>Amount (ILS)</th></tr></thead><tbody>${data.allocations.map((a) => `<tr><td>${escapeHtml(a.enrollmentId)}</td><td>${escapeHtml(a.amount)}</td></tr>`).join("")}</tbody></table>`
    : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${titles[kind]} ${escapeHtml(record.id)}</title><style>body{font:16px system-ui,sans-serif;max-width:900px;margin:2rem auto;color:#111;padding:1rem}h1{font-size:24px}table{border-collapse:collapse;width:100%;margin:1rem 0}td,th{border:1px solid #ccc;padding:.6rem;text-align:start;overflow-wrap:anywhere}th{width:30%}@media print{body{margin:0;padding:0}table{break-inside:avoid}}@page{size:A4;margin:18mm}</style></head><body><h1 dir="auto">${escapeHtml(data.academy.name)}</h1><h2>${titles[kind]}</h2><table><tbody>${details}</tbody></table>${allocations}<p>Currency: ILS. Retain this document ID for verification.</p></body></html>`;
}
