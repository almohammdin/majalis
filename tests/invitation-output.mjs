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
  attendees:[{id:1,name:'  أول  ',attendance:'absent'},{id:2,name:'  '},{id:3,name:'ثان',countsQuorum:false}],
  numericFieldValue:x=>x??'',
  normalizeParticipantVoteMap:x=>x||{}
});
vm.runInContext([
  source('const esc=value','\n'),
  source('const agendaPurposes=', 'function participantVotingWeight'),
  source('function invitationRecipients()', 'function syncInvitationOutput()'),
  source('function invitationAddress(name)',"inviteOutput.addEventListener('click'"),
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
assert.deepEqual(recipients,[{key:'1',name:'أول'},{key:'3',name:'ثان'}]);
assert.ok(context.invitationAddress('<test>').includes('&lt;test&gt;'));
const address={textContent:'معاينة'};
const invitation={cloneNode:()=>{const target={...address};return {querySelector:()=>target,target}}};
const agenda={type:'agenda'};
Object.assign(context,{
  $:id=>id==='docInvitation'?invitation:null,
  document:{querySelectorAll:()=>[invitation,agenda]},
  activeDocument:()=>invitation,
  inviteOutput:{dataset:{mode:'general'}},
  invitePreview:{options:recipients.map(p=>({textContent:p.name}))},
  extractPrintSections:doc=>doc.target?.textContent??doc
});
for(const mode of ['general','single']){
  context.inviteOutput.dataset.mode=mode;
  assert.equal(context.preparePrintDocuments('current')[0],invitation);
}
context.inviteOutput.dataset.mode='batch';
assert.deepEqual([...context.preparePrintDocuments('current')],['أول','ثان']);
assert.deepEqual([...context.preparePrintDocuments('all')],['أول','ثان',agenda]);
context.invitePreview.options.shift();
assert.deepEqual([...context.preparePrintDocuments('current')],['ثان']);
context.invitePreview.options=[];
assert.equal(context.preparePrintDocuments('current').length,0);
assert.equal(address.textContent,'معاينة');
console.log('Invitation recipients, print groups and combined agenda purpose passed.');
