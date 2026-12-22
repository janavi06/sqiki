// Retain blank lines. Never shift an institution or year to another course.
const lines=value=>value?.split('\n').map(v=>v.trim()||null)??[];

export function qualifications(row,warn,fail) {
  const courses=lines(row.qualification);
  function aligned(value,field) {
    const list=lines(value);
    if(list.length && (list.length!==courses.length || list.some((v,i)=>v&&!courses[i]))) {
      warn('Check '+field+' alignment');
      return [];
    }
    return list;
  }
  const schools=aligned(row.institution,'institution');
  const years=aligned(row.passingYear,'passing year');
  return courses.flatMap((course,index)=>{
    if(!course) return [];
    const institution=schools[index]??null;
    const year=years[index]??null;
    if(course.length>255 || institution?.length>255 || year?.length>20)
      fail('Qualification exceeds database limit');
    return [{course,institution,year}];
  });
}
