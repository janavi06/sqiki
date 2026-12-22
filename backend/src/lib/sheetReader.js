import { getSheetsClient, getSpreadsheetId } from '../config/sheets.js';
export async function getAvailableSheets() {
  const { data } = await getSheetsClient().spreadsheets.get({
    spreadsheetId: getSpreadsheetId(),
    fields: 'sheets(properties(sheetId,title))',
  });
  return data.sheets.map((s) => s.properties);
}
export async function readSheetData(tab, spreadsheetId = getSpreadsheetId()) {
  const { data } = await getSheetsClient().spreadsheets.get({
    spreadsheetId,
    ranges: ["'" + tab.replaceAll("'", "''") + "'!A:AZ"],
    fields: 'sheets(properties(sheetId),data(rowData(values(formattedValue,hyperlink))))',
  });
  const rows = data.sheets[0].data[0].rowData;
  const headers = rows[0].values.map((c) => c.formattedValue?.trim() || '');
  const records = rows
    .slice(1)
    .map(({ values = [] }, i) => {
      const data = Object.create(null),
        hyperlinks = Object.create(null);
      headers.forEach((h, j) => {
        if (!h) return;
        data[h] = values[j]?.formattedValue ?? '';
        if (values[j]?.hyperlink) hyperlinks[h] = values[j].hyperlink;
      });
      return { rowNumber: i + 2, data, hyperlinks };
    })
    .filter((r) => Object.values(r.data).some((v) => v.trim()));
  return { headers, records, sheetId:data.sheets[0].properties.sheetId };
}
