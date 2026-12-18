// day already represents the calendar date in Africa/Cairo. Don't recalculate
// earlier Fridays in history when rolling out the new reading schedule.
export const isKahfDay=day=>day>='2026-12-18'&&new Date(day+'T12:00:00Z').getUTCDay()===5;
export const firstPage=293;
const starts=[1,5,16,21,28,35,46,54,62,75,84,98,111];
export const kahfPages=starts.length-1;
export function kahfReading(entry,regularPages=0){
  return {kahf:true,start:firstPage,goal:kahfPages,pages:entry?.pages??0,rev:entry?.rev??0,regularPages};
}
export function readingFor(state){
  return isKahfDay(state.day)?kahfReading(state.kahf,state.quran.pages):state.quran;
}
// The first page also contains the end of Al-Isra. Only return surah 18.
export function onlyKahf(page){
  const index=page.page-firstPage;
  const sections=page.sections.filter(section=>section.id===18);
  const section=sections[0];
  if(index<0||index>=kahfPages||sections.length!==1||section.first!==starts[index]||
    section.verses.length!==starts[index+1]-starts[index])throw Error('incomplete');
  return {...page,sections,kahf:true};
}
