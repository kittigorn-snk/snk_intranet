import {
  INVENTORY_CONFIG,
  type InventoryKind,
} from "@/lib/inventory";

type Row = Record<string, string | number | null | undefined>;

function cellValue(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === "") return "";
  return String(value);
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildInventoryExcelHtml(
  kind: InventoryKind,
  items: Row[],
  fieldLabels: Record<string, string>,
  title: string,
) {
  const fields = INVENTORY_CONFIG[kind].fields;
  const head = fields
    .map(
      (f) =>
        `<th style="border:1px solid #333;padding:6px 8px;background:#eef2f7;">${escapeHtml(
          fieldLabels[f.labelKey] || f.key,
        )}</th>`,
    )
    .join("");
  const body = items
    .map((item) => {
      const cells = fields
        .map(
          (f) =>
            `<td style="border:1px solid #333;padding:6px 8px;">${escapeHtml(
              cellValue(item[f.key]),
            )}</td>`,
        )
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
</head>
<body>
<h2>${escapeHtml(title)}</h2>
<table style="border-collapse:collapse;font-family:Tahoma,sans-serif;font-size:12px;">
<thead><tr>${head}</tr></thead>
<tbody>${body}</tbody>
</table>
</body>
</html>`;
}

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadInventoryExcel(
  kind: InventoryKind,
  items: Row[],
  fieldLabels: Record<string, string>,
  title: string,
) {
  // Excel-compatible HTML workbook (.xls) — opens with Thai text intact.
  const html = buildInventoryExcelHtml(kind, items, fieldLabels, title);
  const blob = new Blob([`\uFEFF${html}`], {
    type: "application/vnd.ms-excel;charset=utf-8",
  });
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(`${kind}-${stamp}.xls`, blob);
}

export function exportInventoryPdf(
  kind: InventoryKind,
  items: Row[],
  fieldLabels: Record<string, string>,
  title: string,
) {
  const fields = INVENTORY_CONFIG[kind].fields;
  const head = fields
    .map(
      (f) =>
        `<th>${escapeHtml(fieldLabels[f.labelKey] || f.key)}</th>`,
    )
    .join("");
  const body = items
    .map((item) => {
      const cells = fields
        .map((f) => `<td>${escapeHtml(cellValue(item[f.key]))}</td>`)
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");

  const win = window.open("", "_blank", "noopener,noreferrer,width=1024,height=768");
  if (!win) return false;
  win.document.open();
  win.document.write(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: "Sarabun", "Tahoma", sans-serif; padding: 24px; color: #152033; }
  h2 { margin: 0 0 16px; font-size: 18px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { border: 1px solid #334155; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #eef2f7; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
<h2>${escapeHtml(title)}</h2>
<table>
<thead><tr>${head}</tr></thead>
<tbody>${body}</tbody>
</table>
<script>
  window.onload = function () {
    window.focus();
    window.print();
  };
</script>
</body>
</html>`);
  win.document.close();
  return true;
}
