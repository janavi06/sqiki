// Preserve the original record for audit and later manual review.
const clean = value => {
  const text = String(value ?? '').trim();
  return /^(?:-|na|n\/a|not available|null)?$/i.test(text) ? null : text;
};

function multiline(value) {
  if (!clean(value)) return null;
  // Keep empty lines so courses and institutions stay aligned.
  return String(value).split(/\r\n?|\n/).map(line => clean(line) ?? '').join('\n');
}

function dateOnly(text) {
  if (!text) return null;
  // The client uses day-first dates or ISO dates. Never invent a missing year.
  // Apollo displays dates as 13-Oct-26 or 13 Oct 26. Preserve the source string in rawData.
  const named = text.match(/^(\d{1,2})[\s-]+([a-z]{3})[\s-]+(\d{2}|\d{4})$/i);
  if (named) {
    const month = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(named[2].toLowerCase()) + 1;
    if (!month) return null;
    const year = named[3].length === 2 ? '20' + named[3] : named[3];
    text = [year,month,named[1]].join('-');
  }
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const local = text.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if (!iso && !local) return null;
  const [year, month, day] = iso ? iso.slice(1) : local.slice(1).reverse();
  const result = [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-');
  const date = new Date(result + 'T00:00:00Z');
  return Number(year) > 0 && Number.isFinite(date.getTime()) &&
    date.toISOString().startsWith(result) ? result : null;
}

export function normalizeDoctorRow(record) {
  const row = { ...record };
  const warnings = [];
  for (const [field, value] of Object.entries(record)) {
    if (typeof value === 'string') row[field] = clean(value);
  }
  for (const field of ['qualification','institution','passingYear','durationYear']) {
    row[field] = multiline(record[field]);
  }

  row.branchArea ??= '';
  row.experienceDisplay = row.experience;
  const match = row.experience?.match(/^(\d+(?:\.\d{1,2})?)\s*\+?\s*(?:years?|yrs?)?$/i);
  row.experienceYears = match && Number(match[1]) <= 999.99 ? Number(match[1]) : null;
  if (row.experience && row.experienceYears === null) warnings.push('Check experience');

  for (const field of ['updatedDate','lastChecked']) {
    const original = row[field];
    row[field + 'Raw'] = original;
    row[field] = dateOnly(original);
    if (original && !row[field]) warnings.push('Check ' + field);
  }

  // Keep URL paths and query strings intact. Flag invalid links for Phase 5.
  for (const field of ['profileUrl','sourceUrl','photoUrl']) {
    const value = row[field];
    if (value && (!/^https?:\/\//i.test(value) || !URL.canParse(value) || /\s/.test(value))) {
      warnings.push('Check ' + field);
    }
  }
  return { ...row, warnings };
}
