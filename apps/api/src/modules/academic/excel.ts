import type { Response } from 'express';
import ExcelJS from 'exceljs';

export const spreadsheetType =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Valores que llegan de SQL o de los informes; Date usa su propio toString. */
export type ExcelCell =
  string | number | boolean | bigint | Date | null | undefined;

/** C0 salvo tabulador, LF y CR, más DEL: no son válidos en celdas XLSX. */
function isControlCharacter(code: number): boolean {
  return (
    code <= 0x08 ||
    code === 0x0b ||
    code === 0x0c ||
    (code >= 0x0e && code <= 0x1f) ||
    code === 0x7f
  );
}

function excelText(value: ExcelCell): string | number {
  if (typeof value === 'number') return value;
  let text = '';
  for (const character of String(value ?? ''))
    if (!isControlCharacter(character.charCodeAt(0))) text += character;
  text = text.slice(0, 32760);
  return /^[\s\uFEFF]*[=+\-@]/u.test(text) ? `'${text}` : text;
}

export async function sendWorkbook(
  res: Response,
  filename: string,
  title: string,
  headers: string[],
  rows: ExcelCell[][],
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'E-SAPIENS';
  const sheet = workbook.addWorksheet(title);
  sheet.addRow(headers);
  for (const row of rows) sheet.addRow(row.map(excelText));
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, sheet.rowCount), column: headers.length },
  };
  sheet.getRow(1).height = 28;
  sheet.getRow(1).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0F2A4A' },
    };
  });
  sheet.columns.forEach((column, index) => {
    column.width = index === 0 ? 38 : index === headers.length - 2 ? 55 : 28;
    column.alignment = { vertical: 'top', wrapText: true };
  });
  res.setHeader('Content-Type', spreadsheetType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('X-Export-Rows', String(rows.length));
  res.send(Buffer.from(await workbook.xlsx.writeBuffer()));
}
