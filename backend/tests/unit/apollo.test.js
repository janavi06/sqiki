import test from 'node:test';
import assert from 'node:assert/strict';
import {validateRow} from '../../src/validators/doctorRow.validator.js';
test('Apollo dates preserve original text and reject impossible dates',()=>{
  for(const [updatedDate,expected] of [['13-Oct-26','2026-10-13'],['13 Oct 26','2026-10-13'],['46313','2026-10-18'],['31 Feb 26',null]]){
    const {row}=validateRow({updatedDate});
    assert.equal(row.updatedDateRaw,updatedDate);
    assert.equal(row.updatedDate,expected);
  }
});
