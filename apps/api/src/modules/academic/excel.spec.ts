import ExcelJS from 'exceljs';
import type { Response } from 'express';
import { sendWorkbook, spreadsheetType } from './excel';

async function exportRows(rows: Parameters<typeof sendWorkbook>[4]) {
  const headers = new Map<string, string>();
  let body: Buffer = Buffer.alloc(0);
  const res = {
    setHeader: (name: string, value: string) => headers.set(name, value),
    send: (data: Buffer) => {
      body = data;
    },
  } as unknown as Response;
  await sendWorkbook(res, 'informe.xlsx', 'Informe', ['A', 'B'], rows);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(body as unknown as ArrayBuffer);
  const sheet = workbook.getWorksheet('Informe')!;
  return { headers, sheet, cell: (row: number) => sheet.getCell(row, 1) };
}

describe('Exportación Excel', () => {
  it('declara tipo, nombre y número de filas exportadas', async () => {
    const { headers, sheet } = await exportRows([
      ['uno', 1],
      ['dos', 2],
    ]);
    expect(headers.get('Content-Type')).toBe(spreadsheetType);
    expect(headers.get('Content-Disposition')).toBe(
      'attachment; filename="informe.xlsx"',
    );
    expect(headers.get('X-Export-Rows')).toBe('2');
    expect(sheet.getRow(1).values).toEqual([undefined, 'A', 'B']);
    expect(sheet.getCell(1, 1).font?.bold).toBe(true);
    expect(sheet.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 });
  });

  it('elimina caracteres de control y conserva tabulador y saltos de línea', async () => {
    const { cell } = await exportRows([
      ['a\u0000b\u0007c\u000bd\u000ce\u001ff\u007fg'],
      ['x\ty\nz\rw'],
      ['📚 Biblioteca á'],
    ]);
    expect(cell(2).value).toBe('abcdefg');
    // El XML del libro normaliza \r a \n al leerlo; eliminarlo daría «zw».
    expect(cell(3).value).toBe('x\ty\nz\nw');
    expect(cell(4).value).toBe('📚 Biblioteca á');
  });

  it('neutraliza fórmulas al inicio del texto, también tras espacios o BOM', async () => {
    const { cell } = await exportRows([
      ['=HYPERLINK("http://x")'],
      ['  +1'],
      ['\uFEFF@SUM(A1)'],
      ['-5'],
      ['\u0000=1'],
      ['correo@example.test'],
    ]);
    expect(cell(2).value).toBe('\'=HYPERLINK("http://x")');
    expect(cell(3).value).toBe("'  +1");
    expect(cell(4).value).toBe("'\uFEFF@SUM(A1)");
    expect(cell(5).value).toBe("'-5");
    expect(cell(6).value).toBe("'=1");
    expect(cell(7).value).toBe('correo@example.test');
  });

  it('mantiene números como números y convierte el resto a texto', async () => {
    const date = new Date('2026-12-03T10:00:00Z');
    const { cell } = await exportRows([
      [-5],
      [true],
      [date],
      [null],
      [undefined],
    ]);
    expect(cell(2).value).toBe(-5);
    expect(cell(3).value).toBe('true');
    expect(cell(4).value).toBe(String(date));
    expect(cell(5).value ?? '').toBe('');
    expect(cell(6).value ?? '').toBe('');
  });

  it('recorta el texto al máximo admitido por una celda', async () => {
    const { cell } = await exportRows([['x'.repeat(40000)]]);
    expect(cell(2).text).toBe('x'.repeat(32760));
  });
});
