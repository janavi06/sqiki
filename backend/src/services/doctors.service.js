import { catalog } from '../repositories/doctors.repo.js';
import { requireThat } from '../lib/errors.js';
export async function detail(id, branch) {
  const [d] = await doctors(id);
  requireThat(d, 'Doctor not found', 404);
  if (branch) {
    d.branches = d.branches.filter((b) => b.branchId === branch);
    requireThat(d.branches.length, 'Branch not found', 404);
    for (const k of roleKeys)
      d[k] =
        [
          ...new Set(
            practices(d)
              .map((p) => p[k])
              .filter(Boolean),
          ),
        ].join(' / ') || null;
    d.profileLinks = d.profileLinks
      .filter((l) => l.branchIds.includes(branch))
      .map((l) => ({ ...l, branchIds: [branch] }));
  }
  return d;
}

import { fields, branchKeys, choices } from '../validators/doctors.model.js';
const match = (a, b) =>
  !b ||
  String(a ?? '')
    .toLowerCase()
    .includes(b.toLowerCase());
const roleKeys = ['department', 'designation', 'speciality', 'workingAt'];
function practices(d) {
  return d.branches.flatMap((b) => (b.roles ?? [{}]).map((r) => ({ ...d, ...b, ...r })));
}
export async function list(f) {
  const rows = (await doctors()).filter(
    (d) =>
      fields.every((k) => roleKeys.includes(k) || match(d[k], f[k])) &&
      practices(d).some((b) => [...branchKeys, ...roleKeys].every((k) => match(b[k], f[k]))) &&
      (!(f.course || f.institution || f.year) ||
        d.qualifications.some((q) =>
          ['course', 'institution', 'year'].every((k) => match(q[k], f[k])),
        )) &&
      match([d.doctorName, d.hospital, d.speciality,d.department,...d.branches.flatMap(b=>[b.city,b.branchArea,b.branchName])].join(' '), f.q),
  );
  rows.sort(
    (a, b) =>
      String(a[f.sort] ?? '').localeCompare(String(b[f.sort] ?? ''), 'en', { numeric: true }) *
      (f.order === 'asc' ? 1 : -1),
  );
  return {
    total: rows.length,
    page: f.page,
    items: rows.slice((f.page - 1) * f.limit, f.page * f.limit),
  };
}
export async function filters() {
  const rows = await doctors();
  return Object.fromEntries(
    [...choices,'experienceDisplay'].map((k) => [
      k,
      [
        ...new Set(
          rows
            .flatMap((d) =>
              k === 'experienceDisplay' ? [d.experienceDisplay ?? d.experienceYears] :
              roleKeys.includes(k)
                ? practices(d).map((r) => r[k])
                : fields.includes(k)
                  ? [d[k]]
                  : (branchKeys.includes(k) ? d.branches : d.qualifications).map((item) => item[k]),
            )
            .filter((v) => v != null && v !== ''),
        ),
      ].sort(),
    ]),
  );
}

export async function doctors(id=null,visitor=null,limit=null){
  return (await catalog(id,visitor,limit)).map(({practices,qualifications,...d})=>{
    const branches=new Map(),links=new Map(),sources=new Map();
    for(const {branchId,branchName,branchArea,city,state,sourceName,sourceUrl,...role} of practices){
      if(!branches.has(branchId)) branches.set(branchId,{branchId,branchName,branchArea,city,state,roles:[]});
      branches.get(branchId).roles.push(role);
      if(role.profileUrl){
        if(!links.has(role.profileUrl)) links.set(role.profileUrl,new Set());
        links.get(role.profileUrl).add(branchId);
      }
      if(sourceUrl||sourceName) sources.set(sourceUrl||sourceName,{sourceUrl,sourceName});
    }
    for(const key of roleKeys) d[key]=[...new Set(practices.map(p=>p[key]).filter(Boolean))].join(' / ');
    return {...d,qualifications:qualifications??[],branches:[...branches.values()],sources:[...sources.values()],
      profileLinks:[...links].map(([url,ids])=>({url,branchIds:[...ids]}))};
  });
}
