const {test} = require('node:test');
const assert = require('node:assert/strict');
const {initializeAuditChain,appendAuditEntry,verifyAuditChain,pruneAuditChain} = require('../auditIntegrity');
const {activityCutoff} = require('../activityRetention');

function fixture() {
  const key='test-only-audit-key-with-at-least-thirty-two-bytes';
  const entries=[
    {_id:'legacy-1',staffId:'staff-1',username:'staff',staffName:'Staff',action:'Added record',recordId:'PWD-1',detail:'',createdAt:new Date('2026-01-01T00:00:00.000Z')},
    {_id:'legacy-2',staffId:'staff-2',username:'staff2',staffName:'Staff Two',action:'Viewed record',recordId:'PWD-2',detail:'',createdAt:new Date('2026-01-02T00:00:00.000Z')},
  ];
  let state=null;
  const matches=(entry,filter)=>Object.entries(filter).every(([field,condition])=>{
    if(field==='$or')return condition.some(branch=>matches(entry,branch));
    if(condition && typeof condition==='object' && '$exists' in condition)return (field in entry)===condition.$exists;
    if(condition?.$lt)return entry[field]<condition.$lt;
    if(condition?.$lte)return entry[field]<=condition.$lte;
    if(condition?.$type==='date')return entry[field] instanceof Date;
    if(condition instanceof Date)return entry[field]?.getTime() === condition.getTime();
    return entry[field]===condition;
  });
  const ActivityLog={
    collection:{
      async bulkWrite(changes){
        for(const {updateOne} of changes) {
          Object.assign(entries.find(entry=>entry._id===updateOne.filter._id),updateOne.update.$set);
        }
      },
      countDocuments:async filter=>entries.filter(entry=>matches(entry,filter)).length,
      find(filter){return {sort(){return this},toArray:async()=>entries.filter(entry=>matches(entry,filter)).sort((a,b)=>{
        const first=a.chainSequence ?? a.createdAt.getTime();
        const second=b.chainSequence ?? b.createdAt.getTime();
        return first-second || String(a._id).localeCompare(String(b._id));
      })}},
    },
    db:{startSession:async()=>({withTransaction:async callback=>callback(),endSession:async()=>{}})},
    findOne(filter){
      let offset=0;
      return {sort(){return this},skip(value){offset=value;return this},select(){return this},session(){return this},
        lean:async()=>entries.filter(entry=>matches(entry,filter))
          .sort((a,b)=>b.createdAt-a.createdAt || String(b._id).localeCompare(String(a._id)))[offset] || null};
    },
    exists:async filter=>entries.some(entry=>entry.createdAt<filter.createdAt.$lt),
    async deleteMany(filter){
      for(let index=entries.length-1;index>=0;index--) {
        if(matches(entries[index],filter)) entries.splice(index,1);
      }
    },
    async create(docs){const saved=docs.map((entry,index)=>({_id:`new-${entries.length+index+1}`,...entry}));entries.push(...saved);return saved;},
  };
  const AuditChainState={
    findById(){
      const query={session(){return this},lean:async()=>state && {...state}};
      return query;
    },
    async create(value){state={...value};return state;},
    async updateOne(filter,update){
      if(!state || Object.entries(filter).some(([key,value])=>state[key]!==value))return {modifiedCount:0};
      Object.assign(state,update.$set);return {modifiedCount:1};
    },
  };
  return {key,entries,ActivityLog,AuditChainState};
}

test('baseline preserves existing audit entries and the HMAC chain detects later edits',async()=>{
  const {key,entries,ActivityLog,AuditChainState}=fixture();
  await initializeAuditChain(ActivityLog,AuditChainState,key,new Date('2026-01-03T00:00:00.000Z'));
  assert.equal(entries.length,2);
  assert.deepEqual(await verifyAuditChain(ActivityLog,AuditChainState,key),{
    valid:true,legacyEntries:2,chainedEntries:0,latestSequence:0,
  });

  await appendAuditEntry(ActivityLog,AuditChainState,key,{
    staffId:'staff-1',username:'staff',staffName:'Staff',actorRole:'Staff',
    action:'Signed in',
  });
  assert.deepEqual(await verifyAuditChain(ActivityLog,AuditChainState,key),{
    valid:true,legacyEntries:2,chainedEntries:1,latestSequence:1,
  });
  entries[2].action='Deleted record';
  const result=await verifyAuditChain(ActivityLog,AuditChainState,key);
  assert.equal(result.valid,false);assert.equal(result.reason,'chain_mismatch');
});

test('the legacy baseline detects modifications without rewriting existing records',async()=>{
  const {key,entries,ActivityLog,AuditChainState}=fixture();
  await initializeAuditChain(ActivityLog,AuditChainState,key);
  entries[0].action='Updated record';
  const result=await verifyAuditChain(ActivityLog,AuditChainState,key);
  assert.equal(result.valid,false);assert.equal(result.reason,'baseline_mismatch');
});

test('initialization refuses to replace a deleted chain state or accept a different key',async()=>{
  const {key,entries,ActivityLog,AuditChainState}=fixture();
  await initializeAuditChain(ActivityLog,AuditChainState,key);
  await assert.rejects(initializeAuditChain(ActivityLog,AuditChainState,'a-different-audit-key-with-at-least-thirty-two-bytes'),/does not match/i);

  const missingState=fixture();
  missingState.entries[2]={_id:'chained-1',chainSequence:1,previousHash:'hash',entryHash:'hash',createdAt:new Date()};
  await assert.rejects(initializeAuditChain(missingState.ActivityLog,missingState.AuditChainState,key),/state is missing/i);
});

test('three-month retention preserves the boundary and verifies the remaining audit entries',async()=>{
  const {key,entries,ActivityLog,AuditChainState}=fixture();
  const cutoff=activityCutoff(new Date('2026-05-31T12:00:00Z'));
  assert.equal(cutoff.toISOString(),'2026-02-28T12:00:00.000Z');
  entries[1].createdAt=cutoff;
  await initializeAuditChain(ActivityLog,AuditChainState,key);
  for(const createdAt of [cutoff,new Date(cutoff.getTime()-1)]) {
    await appendAuditEntry(ActivityLog,AuditChainState,key,{staffId:'staff-1',username:'staff',staffName:'Staff',
      action:'Signed in',createdAt});
  }
  await pruneAuditChain(ActivityLog,AuditChainState,key,cutoff);
  assert.equal(entries.length,2);
  assert.equal((await verifyAuditChain(ActivityLog,AuditChainState,key)).valid,true);
  entries[1].action='Altered';
  await assert.rejects(pruneAuditChain(ActivityLog,AuditChainState,key,new Date(cutoff.getTime()+1)),/integrity verification failed/);
  assert.equal(entries.length,2);
});

test('retention keeps only the newest 1,000 activity logs and breaks date ties by ID',async()=>{
  const {key,entries,ActivityLog,AuditChainState}=fixture();
  const createdAt=new Date('2026-01-02T00:00:00Z');
  for(let index=0;index<1000;index++) {
    entries.push({...entries[1],_id:`log-${String(index).padStart(4,'0')}`,createdAt});
  }
  await initializeAuditChain(ActivityLog,AuditChainState,key);
  await appendAuditEntry(ActivityLog,AuditChainState,key,{staffId:'staff-1',username:'staff',staffName:'Staff',
    action:'Signed in',createdAt:new Date('2026-01-03T00:00:00Z')});
  await pruneAuditChain(ActivityLog,AuditChainState,key,new Date('2025-12-31T00:00:00Z'));
  assert.equal(entries.length,1000);
  assert.equal(entries.some(entry=>entry._id==='log-0000'),false);
  assert.equal(entries.some(entry=>entry._id==='log-0001'),true);
  assert.equal((await verifyAuditChain(ActivityLog,AuditChainState,key)).valid,true);
});
