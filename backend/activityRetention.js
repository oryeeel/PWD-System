const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
const MAX_ACTIVITY_LOGS = 1000;

function activityCutoff(now = new Date()) {
  const cutoff = new Date(now);
  const day = cutoff.getUTCDate();
  cutoff.setUTCDate(1);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - 3);
  const lastDay = new Date(Date.UTC(cutoff.getUTCFullYear(),cutoff.getUTCMonth()+1,0)).getUTCDate();
  cutoff.setUTCDate(Math.min(day,lastDay));
  return cutoff;
}

async function startActivityCleanup(cleanup) {
  const run = async () => {
    try {
      await cleanup(activityCutoff());
    } catch {
      console.error('Could not delete expired activity logs.');
    }
  };
  await run();
  if (!process.env.VERCEL) setInterval(run,CLEANUP_INTERVAL_MS).unref();
}

async function findRetentionBoundary(model, session = null) {
  return model.findOne({createdAt:{$type:'date'}})
    .sort({createdAt:-1,_id:-1}).skip(MAX_ACTIVITY_LOGS)
    .select('_id createdAt').session(session).lean();
}

function activityPurgeFilter(cutoff, boundary) {
  if (!boundary || boundary.createdAt < cutoff) return {createdAt:{$lt:cutoff}};
  return {$or:[
    {createdAt:{$lt:boundary.createdAt}},
    {createdAt:boundary.createdAt,_id:{$lte:boundary._id}},
  ]};
}

function isRetainedActivity(entry, cutoff, boundary) {
  if (!(entry.createdAt instanceof Date)) return true;
  if (!boundary || boundary.createdAt < cutoff) return !(entry.createdAt < cutoff);
  if (entry.createdAt.getTime() === boundary.createdAt.getTime()) {
    return String(entry._id) > String(boundary._id);
  }
  return entry.createdAt > boundary.createdAt;
}

module.exports = {activityCutoff,startActivityCleanup,findRetentionBoundary,activityPurgeFilter,isRetainedActivity};
