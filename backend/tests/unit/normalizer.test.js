import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeDoctorRow as normalize} from '../../src/integrations/googleSheets/normalizer.js';

test('preserves serial, phone, original data and multiline positions', () => {
  const rawData = {original:' NA '};
  const row = normalize({serialNumber:' 001 ',domesticContact:'022 123',rawData,
    institution:' College A \r\nNA\r\n College B ',experience:'22+'});
  assert.equal(row.serialNumber,'001');
  assert.equal(row.domesticContact,'022 123');
  assert.equal(row.institution,'College A\n\nCollege B');
  assert.equal(row.rawData.original,' NA ');
  assert.equal(row.experienceYears,22);
  assert.equal(row.experienceDisplay,'22+');
});
test('does not invent dates or missing experience', () => {
  const row = normalize({experience:'NA',lastChecked:'25th Oct.',updatedDate:'29/02/2024'});
  assert.equal(row.experienceYears,null);
  assert.equal(row.lastChecked,null);
  assert.equal(row.lastCheckedRaw,'25th Oct.');
  assert.equal(row.updatedDate,'2024-02-29');
  assert.equal(normalize({updatedDate:'31/02/2024'}).updatedDate,null);
});
test('preserves link case and query and flags unsupported links', () => {
  const url='https://example.invalid/Profile?Case=A';
  const row = normalize({profileUrl:url,sourceUrl:'javascript:void(0)'});
  assert.equal(row.profileUrl,url);
  assert.deepEqual(row.warnings,['Check sourceUrl']);
});
