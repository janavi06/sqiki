import { google } from 'googleapis';
import { adminOnly, env } from './env.js';
export function getSheetsClient() {
  adminOnly();
  const auth = new google.auth.GoogleAuth({
    scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
  });
  return google.sheets({ version: 'v4', auth });
}
export function getSpreadsheetId() {
  if (!env.GOOGLE_SPREADSHEET_ID) throw Error('Set GOOGLE_SPREADSHEET_ID');
  return env.GOOGLE_SPREADSHEET_ID;
}
