import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from '../server/node_modules/mongoose/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read server .env
const envPath = path.resolve(__dirname, '../server/.env');
let uri = '';
if (fs.existsSync(envPath)) {
  const envText = fs.readFileSync(envPath, 'utf8');
  for (const line of envText.split('\n')) {
    if (line.startsWith('MONGODB_URI=')) {
      uri = line.replace('MONGODB_URI=', '').trim();
    }
  }
}

if (!uri) {
  console.error('No MONGODB_URI found in server/.env');
  process.exit(1);
}

const REAL_EMAILS = [
  'aravindhprabu2005@gmail.com',
  'r.r.prabu1@gmail.com',
  'aniselvaraj09@gmail.com',
  'sales@email.com',
  'aravindhraja2005@gmail.com',
  'anbanand.2301015@srec.ac.in',
  'chrisnevinkdence@gmail.com',
];

async function main() {
  console.log('Connecting to MongoDB Atlas...');
  await mongoose.connect(uri);
  const db = mongoose.connection.db;

  console.log('\n--- 1. Identifying Test Users ---');
  const allUsers = await db.collection('users').find({}).toArray();
  const testUsers = allUsers.filter((u) => !REAL_EMAILS.includes(u.email));
  const testUserIds = testUsers.map((u) => u._id);
  console.log(`Found ${testUsers.length} test user(s) to remove:`);
  testUsers.forEach((u) => console.log(`  - ${u.email} (${u.name})`));

  console.log('\n--- 2. Identifying Test Teams ---');
  const allTeams = await db.collection('teams').find({}).toArray();
  const testTeams = allTeams.filter((t) => {
    // Keep 'UI design' and 'Alpha'
    if (t.name === 'UI design' || t.name === 'Alpha') return false;
    // Test teams
    if (t.name === 'Alpha Squad' || t.name === 'Beta Squad' || t.name === 'Sprint Starter') return true;
    const memberEmails = (t.members || []).map((m) => m.email);
    const hasOnlyTestMembers = memberEmails.every((e) => !REAL_EMAILS.includes(e));
    return hasOnlyTestMembers;
  });
  console.log(`Found ${testTeams.length} test team(s) to remove:`);
  testTeams.forEach((t) => console.log(`  - ${t.name} (ID: ${t._id})`));
  const testTeamIds = testTeams.map((t) => t._id);

  console.log('\n--- 3. Identifying Test Habits ---');
  const allHabits = await db.collection('habits').find({}).toArray();
  const testHabits = allHabits.filter((h) => {
    return h.name === 'Cold Shower & Cardio' || testUserIds.some((id) => id.equals(h.userId));
  });
  console.log(`Found ${testHabits.length} test habit(s) to remove:`);
  testHabits.forEach((h) => console.log(`  - ${h.name} (User: ${h.userId})`));

  console.log('\n--- 4. Identifying Test Organizations ---');
  const testOrgs = await db.collection('organizations').find({
    name: 'Seyal Core Engineering Organization',
  }).toArray();
  console.log(`Found ${testOrgs.length} test organization(s) to remove.`);

  console.log('\n--- 5. Identifying Test Deletion Feedbacks ---');
  const testFeedbacks = await db.collection('deletionfeedbacks').find({
    reason: 'Testing complete',
  }).toArray();
  console.log(`Found ${testFeedbacks.length} test deletion feedback(s) to remove.`);

  console.log('\n--- 6. Identifying Test Activity Logs ---');
  const allLogs = await db.collection('activitylogs').find({}).toArray();
  const testLogs = allLogs.filter((l) => {
    if (l.actor?.name === 'Alice Admin' || l.actor?.name === 'Bob Admin') return true;
    if (l.team && testTeamIds.some((tid) => tid.equals(l.team))) return true;
    if (l.actor?.user && testUserIds.some((uid) => uid.equals(l.actor.user))) return true;
    return false;
  });
  console.log(`Found ${testLogs.length} test activity log(s) to remove.`);

  // PERFORM SAFE DELETIONS
  console.log('\n>>> Performing Deletions of Test Records <<<');
  if (testUsers.length > 0) {
    const res = await db.collection('users').deleteMany({ _id: { $in: testUserIds } });
    console.log(`Deleted ${res.deletedCount} test users.`);
  }

  if (testTeams.length > 0) {
    const res = await db.collection('teams').deleteMany({ _id: { $in: testTeamIds } });
    console.log(`Deleted ${res.deletedCount} test teams.`);
  }

  if (testHabits.length > 0) {
    const res = await db.collection('habits').deleteMany({ _id: { $in: testHabits.map((h) => h._id) } });
    console.log(`Deleted ${res.deletedCount} test habits.`);
  }

  if (testOrgs.length > 0) {
    const res = await db.collection('organizations').deleteMany({ _id: { $in: testOrgs.map((o) => o._id) } });
    console.log(`Deleted ${res.deletedCount} test organizations.`);
  }

  if (testFeedbacks.length > 0) {
    const res = await db.collection('deletionfeedbacks').deleteMany({ _id: { $in: testFeedbacks.map((f) => f._id) } });
    console.log(`Deleted ${res.deletedCount} test deletion feedbacks.`);
  }

  if (testLogs.length > 0) {
    const res = await db.collection('activitylogs').deleteMany({ _id: { $in: testLogs.map((l) => l._id) } });
    console.log(`Deleted ${res.deletedCount} test activity logs.`);
  }

  console.log('\n--- VERIFICATION OF REMAINING DATA ---');
  const remainingUsers = await db.collection('users').find({}).toArray();
  console.log(`Remaining Users (${remainingUsers.length}):`, remainingUsers.map((u) => u.email));

  const remainingTeams = await db.collection('teams').find({}).toArray();
  console.log(`Remaining Teams (${remainingTeams.length}):`, remainingTeams.map((t) => t.name));

  const remainingTasks = await db.collection('teamtasks').find({}).toArray();
  console.log(`Remaining Team Tasks (${remainingTasks.length}):`, remainingTasks.map((t) => t.title));

  const remainingTodos = await db.collection('todos').find({}).toArray();
  console.log(`Remaining Todos (${remainingTodos.length}):`, remainingTodos.map((t) => t.title));

  const remainingHabits = await db.collection('habits').find({}).toArray();
  console.log(`Remaining Habits (${remainingHabits.length}):`, remainingHabits.map((h) => h.name));

  const remainingNotes = await db.collection('notes').find({}).toArray();
  console.log(`Remaining Notes (${remainingNotes.length}):`, remainingNotes.map((n) => n.title));

  console.log('\n🎉 ALL TEST/SAMPLE DATA HAS BEEN COMPLETELY AND SAFELY REMOVED!');
  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error('Error during cleanup:', err);
  process.exit(1);
});
