import mongoose from 'mongoose';

const uri = 'mongodb://seyalDB:seyalDB@ac-aofn92g-shard-00-00.mmkdxsf.mongodb.net:27017,ac-aofn92g-shard-00-01.mmkdxsf.mongodb.net:27017,ac-aofn92g-shard-00-02.mmkdxsf.mongodb.net:27017/seyal?ssl=true&replicaSet=atlas-o9lu99-shard-0&authSource=admin';

async function main() {
  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  const users = await db.collection('users').find({}).toArray();
  for (const u of users) {
    const oId = u._id;
    const strId = u._id.toString();
    const query = { $or: [{ userId: oId }, { userId: strId }] };
    const notes = await db.collection('notes').find(query).toArray();
    const todos = await db.collection('todos').find(query).toArray();
    const habits = await db.collection('habits').find(query).toArray();
    const events = await db.collection('calendarevents').find(query).toArray();
    
    let bytes = 0;
    notes.forEach(n => {
      bytes += Buffer.byteLength(n.content || '', 'utf8');
      bytes += Buffer.byteLength(n.title || '', 'utf8');
      if (n.cover && n.cover.startsWith('data:')) {
        bytes += Buffer.byteLength(n.cover, 'utf8');
      }
    });
    todos.forEach(t => bytes += Buffer.byteLength(JSON.stringify(t), 'utf8'));
    habits.forEach(h => bytes += Buffer.byteLength(JSON.stringify(h), 'utf8'));
    events.forEach(e => bytes += Buffer.byteLength(JSON.stringify(e), 'utf8'));
    
    console.log(u.email, '-> Notes:', notes.length, 'Todos:', todos.length, 'Habits:', habits.length, 'Events:', events.length, 'Exact Bytes:', bytes, '(', (bytes / 1024).toFixed(2), 'KB)');
  }
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
