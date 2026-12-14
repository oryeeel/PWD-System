const templates = [
  {
    id:'default-draft-announcement-v1',
    title:'Announcement draft',
    type:'Announcement',
    message:'MSWDO Villanueva reminds PWD constituents to keep their registry details updated. Visit or contact our office during regular office hours for assistance. Thank you.',
  },
  {
    id:'default-draft-schedule-v1',
    title:'Schedule draft',
    type:'Schedule',
    message:'MSWDO Villanueva: Your [service/appointment] is scheduled for [date] at [time] at [venue]. Contact our office if you need assistance or to reschedule.',
  },
  {
    id:'default-draft-interview-v1',
    title:'Interview draft',
    type:'Interview',
    message:'MSWDO Villanueva: Your PWD registration interview is on [date] at [time]. Please arrive 15 minutes early and bring the required documents. Contact us for assistance.',
  },
  {
    id:'default-draft-reminder-v1',
    title:'Reminder draft',
    type:'Reminder',
    message:'Reminder from MSWDO Villanueva: Your [appointment/requirement] is due on [date]. Please bring the required documents. Contact our office for assistance.',
  },
]

const previousTemplateMessages = new Map([
  ['default-draft-announcement-v1','MSWDO Villanueva announcement: [Add announcement details]. For assistance, contact our office.'],
  ['default-draft-schedule-v1','MSWDO Villanueva: [Service or event] is scheduled on [date] at [time] at [venue]. Please contact our office if you need assistance.'],
  ['default-draft-interview-v1','MSWDO Villanueva: Your interview is scheduled on [date] at [time]. Please arrive 15 minutes early and bring the required documents.'],
  ['default-draft-reminder-v1','Reminder from MSWDO Villanueva: [Add reminder details]. Please contact our office if you need assistance.'],
])

const bisayaTranslations = {
  Announcement:'Gipahinumdoman sa MSWDO Villanueva ang mga PWD nga i-update ang ilang impormasyon sa rehistro. Bisitaha o kontaka ang among opisina sa oras sa trabaho kung kinahanglan og tabang. Salamat.',
  Schedule:'MSWDO Villanueva: Ang inyong [serbisyo/appointment] gitakda sa [petsa] sa [oras] sa [lugar]. Kontaka ang among opisina kung kinahanglan og tabang o gusto ninyong usbon ang iskedyul.',
  Interview:'MSWDO Villanueva: Ang inyong interbyu para sa pagparehistro isip PWD kay sa [petsa] sa [oras]. Palihog pag-abot og 15 minutos nga mas sayo ug dad-a ang gikinahanglang mga dokumento. Kontaka kami kung kinahanglan og tabang.',
  Reminder:'Pahinumdom gikan sa MSWDO Villanueva: Ang inyong [appointment/kinahanglanon] kutob sa [petsa]. Palihog dad-a ang gikinahanglang mga dokumento. Kontaka ang among opisina kung kinahanglan og tabang.',
}

const previousBilingualTemplates = Object.fromEntries(
  templates.map(({type,message}) => [type,`${message}\n\n${bisayaTranslations[type]}`]),
)
const previousUnbrandedTemplates = Object.fromEntries(
  Object.entries(previousBilingualTemplates).map(([type,message]) => [type,message
    .replace('MSWDO Villanueva reminds PWD constituents to keep their registry details updated.', 'Please keep your PWD registry details updated.')
    .replace('Gipahinumdoman sa MSWDO Villanueva ang mga PWD nga i-update ang ilang impormasyon sa rehistro.', 'Palihog i-update ang inyong impormasyon sa rehistro sa PWD.')
    .replace('Reminder from MSWDO Villanueva: ', 'Reminder: ')
    .replace('Pahinumdom gikan sa MSWDO Villanueva: ', 'Pahinumdom: ')
    .replace(/^MSWDO Villanueva: /gm,''),
  ]),
)
export const messageTemplates = {
  Announcement:'Hello, {{recipientName}}! Please keep your PWD registry details updated. Visit or contact our office during office hours for help.\n\nMaayong adlaw, {{recipientName}}! Palihog i-update ang inyong datos sa rehistro sa PWD. Bisitaha o kontaka ang among opisina sa oras sa trabaho kung kinahanglan og tabang.',
  Schedule:'Hello, {{recipientName}}! Your [service/appointment] is on [date] at [time] at [venue]. Contact our office if you need to reschedule.\n\nMaayong adlaw, {{recipientName}}! Ang inyong [serbisyo/appointment] gitakda sa [petsa], alas [oras], sa [lugar]. Kontaka ang among opisina kung kinahanglan usbon ang iskedyul.',
  Interview:'Hello, {{recipientName}}! Your PWD registration interview is on [date] at [time]. Please arrive 15 minutes early and bring the required documents.\n\nMaayong adlaw, {{recipientName}}! Ang inyong interbyu sa pagparehistro isip PWD kay sa [petsa], alas [oras]. Palihog abot og 15 minutos nga mas sayo ug dad-a ang gikinahanglang dokumento.',
  Reminder:'Hello, {{recipientName}}! Your [appointment/requirement] is due on [date]. Please bring the required documents.\n\nMaayong adlaw, {{recipientName}}! Ang inyong [appointment/kinahanglanon] kutob sa [petsa]. Palihog dad-a ang gikinahanglang dokumento.',
}
const templatePlaceholders = new Set(
  [...Object.values(messageTemplates),...previousTemplateMessages.values()]
    .flatMap(message => message.match(/\[[^\]]+\]/g) || []),
)

export function hasMessageTemplatePlaceholders(message) {
  return (message.match(/\[[^\]]+\]/g) || []).some(placeholder => templatePlaceholders.has(placeholder))
}

export function seedDefaultMessageDrafts(messages,seeded,atIso=new Date().toISOString()) {
  const templatesById = new Map(templates.map(item => [item.id,item]))
  let updated = false
  const updatedMessages = messages.map(item => {
    const template = templatesById.get(item.id)
    if (!template || item.status !== 'Draft' || item.type !== template.type || item.recipientIds?.length) return item
    if (item.message !== template.message && item.message !== previousTemplateMessages.get(item.id) &&
        item.message !== previousBilingualTemplates[template.type] &&
        item.message !== previousUnbrandedTemplates[template.type]) return item
    updated = true
    return {...item,message:messageTemplates[template.type]}
  })
  if (seeded) return {messages:updated ? updatedMessages : messages,seeded:false,updated}
  const existingIds = new Set(messages.map(item => String(item.id)))
  const drafts = templates.filter(item => !existingIds.has(item.id)).map(item => ({
    ...item,message:messageTemplates[item.type],recipientIds:[],recipientCount:0,status:'Draft',atIso,
  }))
  return {messages:[...drafts,...updatedMessages],seeded:true,updated}
}
