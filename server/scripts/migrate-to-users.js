// One-off: moves sign-in details from old business records onto new user records,
// so existing accounts keep working after the multi-company update.
//
//   node scripts/migrate-to-users.js --dry-run    shows what would change
//   node scripts/migrate-to-users.js              does it
//
// Safe to run twice: businesses that already have an owner are skipped.
import 'dotenv/config';
import mongoose from 'mongoose';

const dry = process.argv.includes('--dry-run');
const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/receipt_app';

await mongoose.connect(uri);
const db = mongoose.connection.db;
const businesses = db.collection('businesses');
const users = db.collection('users');

const old = await businesses.find({ owner: { $exists: false }, password: { $exists: true } }).toArray();
console.log(`${old.length} old account(s) to move${dry ? ' (dry run, nothing will change)' : ''}`);

let moved = 0;
for (const b of old) {
  const email = String(b.email || '').toLowerCase().trim();
  if (!email) {
    console.log(`  skip ${b._id}: no email`);
    continue;
  }
  let user = await users.findOne({ email });
  if (!user && !dry) {
    const doc = {
      name: b.ownerName || b.businessName,
      email,
      password: b.password, // already a bcrypt hash, so the same password still works
      createdAt: b.createdAt || new Date(),
      updatedAt: new Date(),
    };
    if (b.resetTokenHash) doc.resetTokenHash = b.resetTokenHash;
    if (b.resetExpires) doc.resetExpires = b.resetExpires;
    user = { _id: (await users.insertOne(doc)).insertedId };
  }
  console.log(`  ${dry ? 'would move' : 'moved'} ${email} -> company "${b.businessName}"`);
  if (!dry) {
    await businesses.updateOne(
      { _id: b._id },
      { $set: { owner: user._id }, $unset: { password: '', resetTokenHash: '', resetExpires: '' } },
    );
    moved += 1;
  }
}
// the old unique index on business email would block a second company with the same or no email
const index = (await businesses.indexes()).find((i) => i.name === 'email_1');
if (index) {
  console.log(`${dry ? 'would drop' : 'dropping'} the old unique index businesses.email_1`);
  if (!dry) await businesses.dropIndex('email_1');
}
console.log(dry ? 'Dry run done.' : `Done. ${moved} moved.`);
await mongoose.disconnect();
