import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../majalis-app-v1159.html',import.meta.url),'utf8');
function source(start,end){
  const i=html.indexOf(start),j=html.indexOf(end,i+start.length);
  assert.ok(i>=0&&j>i,start);
  return html.slice(i,j);
}
const context=vm.createContext({
  attendees:[{id:1,name:'  أول  ',role:'شريك',attendance:'absent'},{id:2,name:'  '},{id:3,name:'ثانية',role:'شريكة',countsQuorum:false}],
  numericFieldValue:x=>x??'',
  normalizeParticipantVoteMap:x=>x||{}
});
vm.runInContext([
  source('const esc=value','\n'),
  source('const agendaPurposes=', 'function participantVotingWeight'),
  source('const invitationTitles=', 'function syncInvitationOutput()'),
  source('function invitationAddress(address)',"inviteOutput.addEventListener('click'"),
  source('function preparePrintDocuments(mode)', 'function printDocuments(mode)')
].join('\n'),context);

const purpose='مناقشة وتصويت';
assert.ok(vm.runInContext('agendaPurposes',context).includes(purpose));
for(const label of ['مناقشة','إحاطة','اعتماد','تصويت',purpose]){
  const item=context.normalizeAgendaItem({purpose:label});
  assert.equal(item.includeInBallot,['تصويت',purpose].includes(label));
  assert.equal(item.vote,'لم يجر تصويت');
  assert.equal(context.normalizeAgendaItem({...item,includeInBallot:false,ballotPreferenceSet:true}).includeInBallot,false);
}
const recipients=JSON.parse(JSON.stringify(context.invitationRecipients()));
assert.deepEqual(recipients.map(p=>[p.key,p.address]),[['1','المكرم أول'],['3','المكرمة ثانية']]);
const addressFor=person=>{context.attendees=[person];return context.invitationRecipients()[0].address};
assert.equal(addressFor({name:'مثال',role:'شريك',invitationTitle:'السيدة'}),'السيدة مثال');
assert.equal(addressFor({name:'السيد / مثال',role:'شريك'}),'السيد مثال');
assert.equal(addressFor({name:'مثال',role:'المديرة التنفيذية'}),'المكرمة مثال');
assert.equal(addressFor({name:'مثال',role:'مدير شركة مساهمة'}),'المكرم مثال');
assert.equal(addressFor({name:'مثال',role:'شركة مساهمة'}),'السادة مثال');
assert.equal(addressFor({name:'مثال'}),'عناية مثال');
const doctorTitles=['الدكتور','الدكتورة'];
const availableTitles=vm.runInContext('invitationTitles',context);
context.attendees=doctorTitles.map((title,i)=>({id:i+4,name:'مثال '+(i+1),role:i?'شريكة':'شريك',invitationTitle:title}));
const doctors=context.invitationRecipients();
const expectedDoctors=['الدكتور مثال 1','الدكتورة مثال 2'];
for(const [i,title] of doctorTitles.entries()){
  assert.ok(availableTitles.includes(title));
  assert.equal(doctors[i].address,expectedDoctors[i]);
  assert.ok(context.invitationAddress(doctors[i].address).includes(expectedDoctors[i]));
  assert.equal(addressFor({name:title+' / مثال',role:'شريك'}),title+' مثال');
  assert.equal(addressFor({name:title+' مثال',invitationTitle:title}),title+' مثال');
  assert.equal(addressFor({name:title+' مثال',invitationTitle:'السيد'}),'السيد مثال');
  assert.equal(addressFor({name:'السيدة، مثال',invitationTitle:title}),title+' مثال');
}
assert.ok(!context.invitationAddress('المكرمة مثال').includes('إلى'));
assert.ok(context.invitationAddress('<test>').includes('&lt;test&gt;'));
const address={textContent:'معاينة'};
const invitation={cloneNode:()=>{const target={...address};return {querySelector:()=>target,target}}};
const agenda={type:'agenda'};
Object.assign(context,{
  $:id=>id==='docInvitation'?invitation:null,
  document:{querySelectorAll:()=>[invitation,agenda]},
  activeDocument:()=>invitation,
  inviteOutput:{dataset:{mode:'general'}},
  invitePreview:{options:recipients.map(p=>({textContent:p.name,dataset:{address:p.address}}))},
  extractPrintSections:doc=>doc.target?.textContent??doc
});
for(const mode of ['general','single']){
  context.inviteOutput.dataset.mode=mode;
  assert.equal(context.preparePrintDocuments('current')[0],invitation);
}
context.inviteOutput.dataset.mode='batch';
assert.deepEqual([...context.preparePrintDocuments('current')],['المكرم أول','المكرمة ثانية']);
assert.deepEqual([...context.preparePrintDocuments('all')],['المكرم أول','المكرمة ثانية',agenda]);
context.invitePreview.options.shift();
assert.deepEqual([...context.preparePrintDocuments('current')],['المكرمة ثانية']);
context.invitePreview.options=[];
assert.equal(context.preparePrintDocuments('current').length,0);
context.invitePreview.options=doctors.map(p=>({textContent:p.name,dataset:{address:p.address}}));
assert.deepEqual([...context.preparePrintDocuments('current')],expectedDoctors);
assert.deepEqual([...context.preparePrintDocuments('all')],[...expectedDoctors,agenda]);
assert.equal(address.textContent,'معاينة');
console.log('Invitation recipients, print groups and combined agenda purpose passed.');
