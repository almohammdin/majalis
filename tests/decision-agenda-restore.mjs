import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html=fs.readFileSync(new URL('../majalis-app-v1159.html',import.meta.url),'utf8');
const code=html.slice(html.indexOf('function applyMajalisSnapshot('),html.indexOf('function captureOrganizationSettings('));
const picker={options:[],value:''};
const context={
  autoSaveReady:false,
  $:id=>id==='decisionCardAgendaId'?picker:null,
  window:{dispatchEvent(){}},CustomEvent:class {},
  applyFormValues(fields){
    const wanted=String(fields.decisionCardAgendaId);
    picker.value=picker.options.some(o=>o.value===wanted)?wanted:'';
  },
  normalizeAgendaItem:x=>x,
  renderAgenda(){
    picker.options=context.agendaItems.map(x=>({value:String(x.id)}));
    picker.value=picker.options[0]?.value||'';
  },
  renderDocuments(){context.preview=picker.value}
};
for(const name of ['resetInvitationOutput','migrateEntityRegistrationPreference','syncMinutesApprovalMode',
  'syncOwnershipCapitalUI','renderLogoPreview','renderAttendees','renderAgendaAttachments','renderVoteTallyCommittee',
  'migrateDatePreferences','updateRule','syncDocumentOptionVisibility','renderAttendanceManager','showStep']){
  context[name]=()=>{};
}
vm.runInNewContext(code,context);
function reopen(ids,saved,expected){
  const payload={fields:{decisionCardAgendaId:saved},agendaItems:ids.map(id=>({id}))};
  const copy=structuredClone(payload);
  assert.equal(context.applyMajalisSnapshot(payload),true);
  assert.equal(context.preview,expected);
  assert.deepEqual(payload,copy);
}
reopen([11,12],'12','12');
reopen([32,31],31,'31');
reopen([42,41],31,'42');
reopen([51,52],undefined,'51');
reopen([],12,'');
console.log('Archived decision agenda selection and missing-item fallback passed.');
