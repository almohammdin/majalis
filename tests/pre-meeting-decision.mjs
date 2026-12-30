import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const app = read('majalis-app-v1159.html');
const cards = read('majalis-decision-card-base.js');
function section(src, start, end) {
  const i = src.indexOf(start), j = src.indexOf(end, i + start.length);
  assert.ok(i >= 0 && j > i, start);
  return src.slice(i, j);
}

const attendees = [
  {id:1, name:'ألف <نموذج>', role:'شريك & مدير', attendance:'pending', ownedUnits:'10', proxyUnits:'999'},
  {id:2, name:'باء', attendance:'absent', ownedUnits:'20', countsQuorum:false},
  {id:3, name:'جيم', attendance:'remote', ownedUnits:'30', idNumber:'PRIVATE_ID'},
  {id:4, name:'دال', attendance:'inperson', ownedUnits:'40'},
  {id:5, name:'  ', ownedUnits:'5'},
  {id:6, name:'وكيل', ownedUnits:'0', proxyUnits:'50', countsQuorum:false}
];
const item = {id:7, title:'بند <تجريبي>', decision:'نص & اقتراح', participantVotes:{1:'موافق', 4:'ممتنع'},
  decisionCardOutcome:{status:'approved'}};
const before = structuredClone({attendees, item});
const fields = {
  entityType:{value:'llc'}, meetingType:{value:'partners'}, enableOwnershipRegister:{checked:true},
  decisionCardMode:{value:'preMeeting'}, decisionCardAgendaId:{value:'7'}, docDecisionCard:{}
};
const ctx = vm.createContext({
  window:{}, document:{getElementById:id => fields[id]}, $:id => fields[id],
  attendees, agendaItems:[item], commonHeader:()=>'', footer:()=>''
});
// Exercise the actual renderer and ownership helpers without starting the app or its storage hooks.
vm.runInContext([
  section(app, 'const esc=value', 'const iconUp='),
  section(app, 'const ownershipEntityTypes=', 'function syncOwnershipCapitalUI'),
  section(app, 'function normalizeParticipantVoteChoice', 'function participantVoteRows'),
  section(cards, "'use strict';", 'const oldSum=')
].join('\n'), ctx);
ctx.decisionMeta = () => ''; // Leave the unrelated meeting header out of the recorded card.
const recipients = () => Array.from(ctx.preMeetingRecipients(), p => p.name);
assert.deepEqual(recipients(), ['ألف <نموذج>', 'باء', 'جيم', 'دال']);
for (const person of ctx.preMeetingRecipients()) {
  assert.deepEqual(Object.keys(person).sort(), ['name', 'ownedUnits', 'ownedVotes', 'role']);
}
ctx.documentRender();
const markup = fields.docDecisionCard.innerHTML;
const pages = markup.split('class="individual-document-page"').slice(1);
assert.equal(pages.length, 4);
for (const page of pages) {
  assert.match(page, /بند &lt;تجريبي&gt;/);
  assert.match(page, /نص &amp; اقتراح/);
  assert.equal(page.match(/class="decision-box"><\/span>/g)?.length, 3);
  for (const label of ['اسم الممثل إن وجد', 'التوقيع', 'التاريخ']) {
    assert.ok(page.includes(label + '<span class="decision-line"></span>'));
  }
}
assert.match(pages[0], /ألف &lt;نموذج&gt;/);
assert.match(pages[0], /شريك &amp; مدير/);
assert.match(pages[0], /<strong>10<\/strong>/);
assert.doesNotMatch(markup, /✓|decision-result|PRIVATE_ID|999|وكيل|<نموذج>/);
assert.deepEqual({attendees, item}, before);

fields.enableOwnershipRegister.checked = false;
assert.deepEqual(recipients(), ['ألف <نموذج>', 'جيم', 'دال']);
assert.doesNotMatch(ctx.preMeetingMarkup(item), /الحصص المملوكة بالأصالة/);
fields.decisionCardMode.value = 'individual';
ctx.documentRender();
assert.match(fields.docDecisionCard.innerHTML, /✓/, 'Existing individual cards retain recorded choices');
assert.deepEqual({attendees, item}, before);
ctx.attendees = [];
assert.match(ctx.preMeetingMarkup(item), /document-empty-note/);
console.log('Pre-meeting decision drafts and recorded individual cards passed.');
