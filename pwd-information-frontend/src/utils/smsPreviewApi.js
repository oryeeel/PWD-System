import {normalizeSmsPhone,recipientName} from './sms.js'

const records = [
  {pwdId:'PREVIEW-001',firstName:'Avery',lastName:'Demo',contact:'09000000001',gender:'Female',disabilityType:'Physical Disability'},
  {pwdId:'PREVIEW-002',firstName:'Robin',lastName:'Sample',contact:'09000000002',gender:'Male',disabilityType:'Visual Disability'},
].map(record => ({...record,barangay:'Balacanas',status:'Active',createdAt:new Date().toISOString()}))

const receipts = new Map()
const attempted = new Set()
const reply = (body,status = 200) => Response.json(body,{status})

export function smsPreviewFetch(url,options = {}) {
  const {pathname} = new URL(url,'http://localhost')
  const method = options.method || 'GET'
  if (method === 'GET' && pathname === '/api/records') return reply(records)
  if (method === 'GET' && pathname === '/api/recycle-bin') return reply([])
  if (method === 'GET' && pathname === '/api/activity-logs') return reply({logs:[],total:0})
  if (method === 'POST' && pathname === '/api/activity-events') return reply({ok:true})
  if (method !== 'POST' || pathname !== '/api/messages/send') {
    return reply({message:'This action is unavailable in the SMS preview.'},404)
  }

  const {recipientIds,message,requestId} = JSON.parse(options.body)
  if (receipts.has(requestId)) return reply({...receipts.get(requestId),replayed:true})
  const ids = [...new Set(recipientIds)]
  const recipients = ids.map(id => records.find(record => record.pwdId === id))
  if (!ids.length || !message?.trim() || recipients.some(record => !record)) {
    return reply({message:'Select sample recipients and enter a message.'},400)
  }

  const results = recipients.map(record => {
    const failed = record.pwdId === 'PREVIEW-002' && !attempted.has(record.pwdId)
    attempted.add(record.pwdId)
    const result = {recipientIds:[record.pwdId],phoneNumber:normalizeSmsPhone(record.contact)}
    if (failed) return {...result,status:'Failed',message:'Simulated first-attempt failure. Open Failed Messages to test Resend.'}
    const rendered = message.replaceAll('{{recipientName}}',() => recipientName(record))
    return {...result,status:'Queued',providerMessageId:`preview-${record.pwdId}`,message:`Simulated SMS: ${rendered}`}
  })
  const failed = results.filter(result => result.status === 'Failed').length
  const submitted = ids.length - failed
  const receipt = {
    requestId,status:failed ? (submitted ? 'Partial' : 'Failed') : 'Queued',results,
    counts:{selected:ids.length,unique:ids.length,duplicates:0,submitted,failed,unknown:0,notSent:0},
  }
  receipts.set(requestId,receipt)
  return reply(receipt)
}
