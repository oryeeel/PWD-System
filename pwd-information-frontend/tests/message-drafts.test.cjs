const {test} = require('node:test')
const assert = require('node:assert/strict')

test('default drafts cover each message type with no recipients selected',async()=>{
  const {seedDefaultMessageDrafts,messageTemplates} = await import('../src/utils/messageDrafts.js')
  const result=seedDefaultMessageDrafts([],false,'2026-11-20T00:00:00.000Z')
  assert.deepEqual(result.messages.map(item=>item.type),['Announcement','Schedule','Interview','Reminder'])
  assert.ok(result.messages.every(item=>item.status==='Draft'&&item.recipientIds.length===0&&item.recipientCount===0))
  assert.ok(result.messages.every(item=>item.atIso==='2026-11-20T00:00:00.000Z'))
  assert.ok(result.messages.every(item=>item.message===messageTemplates[item.type] && item.message.includes('\n\n')))
})

test('draft seeding preserves saved messages and does not add templates twice',async()=>{
  const {seedDefaultMessageDrafts} = await import('../src/utils/messageDrafts.js')
  const saved={id:'existing-draft',type:'Reminder',status:'Draft',recipientIds:[],message:'Existing draft'}
  const first=seedDefaultMessageDrafts([saved],false,'2026-11-20T00:00:00.000Z')
  assert.equal(first.messages.at(-1),saved)
  const second=seedDefaultMessageDrafts(first.messages,true,'2026-11-21T00:00:00.000Z')
  assert.equal(second.messages.length,first.messages.length)
  assert.equal(second.messages.filter(item=>item.type==='Reminder').length,2)
})

test('updated defaults replace only untouched drafts from the previous template version',async()=>{
  const {seedDefaultMessageDrafts} = await import('../src/utils/messageDrafts.js')
  const oldDraft={id:'default-draft-announcement-v1',title:'Announcement draft',type:'Announcement',message:'MSWDO Villanueva announcement: [Add announcement details]. For assistance, contact our office.',recipientIds:[],recipientCount:0,status:'Draft',atIso:'2026-11-20T00:00:00.000Z'}
  const editedDraft={...oldDraft,id:'default-draft-reminder-v1',type:'Reminder',message:'My edited reminder'}
  const result=seedDefaultMessageDrafts([oldDraft,editedDraft],false,'2026-11-20T00:00:00.000Z')
  assert.notEqual(result.messages.find(item=>item.id===oldDraft.id).message,oldDraft.message)
  assert.equal(result.messages.find(item=>item.id===editedDraft.id).message,'My edited reminder')
})

test('an already-seeded browser upgrades existing English drafts without recreating missing templates',async()=>{
  const {seedDefaultMessageDrafts,messageTemplates} = await import('../src/utils/messageDrafts.js')
  const announcement={id:'default-draft-announcement-v1',type:'Announcement',status:'Draft',recipientIds:[],
    message:'MSWDO Villanueva reminds PWD constituents to keep their registry details updated. Visit or contact our office during regular office hours for assistance. Thank you.'}
  const deleted={...announcement,id:'default-draft-reminder-v1',type:'Reminder',status:'Deleted',message:messageTemplates.Reminder.split('\n\n')[0]}
  const result=seedDefaultMessageDrafts([announcement,deleted],true)
  assert.equal(result.updated,true)
  assert.deepEqual(result.messages,[{...announcement,message:messageTemplates.Announcement},deleted])
  assert.equal(seedDefaultMessageDrafts(result.messages,true).updated,false)
})

test('unchanged bilingual drafts drop the office name and edited drafts keep their text',async()=>{
  const {seedDefaultMessageDrafts,messageTemplates} = await import('../src/utils/messageDrafts.js')
  const oldSchedule = 'Your [service/appointment] is scheduled for [date] at [time] at [venue]. Contact our office if you need assistance or to reschedule.\n\nAng inyong [serbisyo/appointment] gitakda sa [petsa] sa [oras] sa [lugar]. Kontaka ang among opisina kung kinahanglan og tabang o gusto ninyong usbon ang iskedyul.'
  const schedule={id:'default-draft-schedule-v1',type:'Schedule',status:'Draft',recipientIds:[],message:oldSchedule}
  assert.equal(seedDefaultMessageDrafts([schedule],true).messages[0].message,messageTemplates.Schedule)
  const edited={...schedule,message:`${oldSchedule}\nBring a valid ID.`}
  assert.equal(seedDefaultMessageDrafts([edited],true).messages[0],edited)
  assert.ok(Object.values(messageTemplates).every(message=>!message.includes('MSWDO Villanueva')))
})
