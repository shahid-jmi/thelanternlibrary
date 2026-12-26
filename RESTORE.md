# Restoring the database

How to bring back the shop's data from a backup **without touching the live
database**: restore into a separate test database, check it there, and only
then decide what to do. Do this drill once before launch and then every few
months, so it's known to work before it's needed.

> A restore replaces what is in the database it goes into. Never pick the
> production cluster as the target during a drill.

## Where the backups come from

Production stays on the **free Atlas plan (M0)**, which takes no backups of its
own. The backups are the shop's own: `mongodump` archives of the production
database, kept outside Atlas. Setting that up, and storing the archives
somewhere safe and private, is on [LAUNCH_CHECKLIST.md](LAUNCH_CHECKLIST.md).
An archive holds every customer's details: keep it private, and delete local
copies when you're done.

A backup taken by hand, read-only on production (it needs the
[MongoDB Database Tools](https://www.mongodb.com/docs/database-tools/)):

```bash
mongodump --uri "<production connection string>" --archive=lantern-$(date +%Y-%m-%d).archive --gzip
```

## 1. Make a test database

Either of these; never the production cluster:

- **A free cluster in a separate Atlas project** named `restore-test` (M0,
  Mumbai). Under **Database Access** add a user just for it, and under
  **Network Access** allow only your own IP for the drill. A free cluster
  holds up to 512 MB, plenty for this shop for now.
- **MongoDB on your own computer** (`mongod`), if you have it installed.

## 2. Load the backup into it

```bash
mongorestore --uri "<test database connection string>" --archive=<backup file>.archive --gzip
```

The archive keeps the production database's name; add
`--nsFrom='lanternlibrary-prod.*' --nsTo='restore.*'` to load it under another
name.

## 3. Check the restored data

Connect to the **test** cluster with `mongosh "<restore-test connection string>"`,
switch to the shop's database (`use <database name from MONGO_URI>`), and run
the checks below. Run the same counts on production, read-only, and compare.
Anything created after the backup was taken explains small differences.

### Orders

```js
db.orders.countDocuments()
db.orders.aggregate([{ $group: { _id: { status: '$status', payment: '$paymentStatus' }, n: { $sum: 1 } } }, { $sort: { n: -1 } }])
// The newest order should be from just before the backup was taken.
db.orders.find({}, { orderNumber: 1, createdAt: 1 }).sort({ createdAt: -1 }).limit(3)
// Every order paid online must still have its Razorpay payment.
db.orders.countDocuments({ paymentStatus: 'paid', paymentMethod: 'online', 'gateway.paymentId': null })   // expect 0
// Order numbers must be unique.
db.orders.aggregate([{ $group: { _id: '$orderNumber', n: { $sum: 1 } } }, { $match: { n: { $gt: 1 } } }])   // expect none
```

Pick three recent paid orders and look them up in the Razorpay dashboard: the
amount and payment id should match.

### Customers

```js
db.customers.countDocuments()
db.customers.countDocuments({ emailVerifiedAt: { $ne: null } })
// Emails must be unique.
db.customers.aggregate([{ $group: { _id: '$email', n: { $sum: 1 } } }, { $match: { n: { $gt: 1 } } }])   // expect none
```

### Gift cards

```js
db.giftcards.countDocuments()
// Total value issued and still on the cards: compare with production.
db.giftcards.aggregate([{ $group: { _id: '$isActive', cards: { $sum: 1 }, value: { $sum: '$initialValue' }, balance: { $sum: '$balance' } } }])
// No card may hold more than it was issued for, or less than nothing.
db.giftcards.countDocuments({ $expr: { $or: [{ $gt: ['$balance', '$initialValue'] }, { $lt: ['$balance', 0] }] } })   // expect 0
// Every paid online purchase has its card.
db.giftcardpurchases.countDocuments({ status: 'paid', giftCard: null })   // expect 0, or the ones already alerted
```

### Indexes

```js
db.orders.getIndexes().length
db.customers.getIndexes().length
```

They should match production. The jobs function rebuilds missing ones within
minutes of connecting, so a mismatch isn't fatal, but note it.

### Try it with the app

Optionally point a **local** backend at the test cluster (put its connection
string in `backend/.env` as `MONGO_URI`, and leave Razorpay and SMTP unset so
nothing is charged or emailed). Then sign in to the admin, open a few orders,
and download a receipt.


## 4. Afterwards

1. Write down the date, which backup was used, how long the restore took, and
   the results of the checks.
2. **Delete** the `restore-test` cluster (or local database), its user and its
   network access entry, and the downloaded archive.
3. Put `MONGO_URI` in `backend/.env` back to the dev cluster.

## If production really has to be restored

Restoring loses everything written after the backup was taken (orders,
payments, sign-ups). Before restoring over production:

1. Turn on maintenance (the "coming soon" page) so no new orders arrive.
2. `mongodump` production as it is now, so nothing is lost for good.
3. Restore, then compare the Razorpay dashboard with the restored orders for
   the hours in between. The payment check job records payments Razorpay
   captured in the last 3 days that the restored database is missing; any it
   can't match is alerted to the shop email.

## R2 photos

Replaced or removed photos aren't deleted from R2 straight away: they wait
30 days (the `pendingimagedeletions` collection lists them, with the date
each goes). To bring one back within that time, delete its row from that
collection and put its key back on the book, product, category or gallery
photo. After 30 days it's gone: R2 keeps no other copy.

## Outdated: restoring from an Atlas Flex snapshot

> **Outdated.** Production is staying on the free plan with its own backups, so
> nothing below applies. Kept only in case the shop moves to Atlas Flex later.

### What Atlas Flex keeps

- One snapshot a day, taken automatically, starting 24 hours after the cluster
  was created. Atlas keeps the most recent ones (the docs say 8) and deletes
  older ones. Flex has no on-demand snapshots.
- A Flex restore is always the **whole cluster**. You can't restore just one
  database or collection.
- Restoring a Flex snapshot into another **Flex** cluster: Atlas's pages
  disagree on whether this works. The safe choice is a **dedicated (M10)**
  test cluster, deleted again as soon as the check is done (it's billed by the
  hour). Or use the download route (B) below, which works into any cluster.

Sources: [Flex cluster backups](https://www.mongodb.com/docs/atlas/backup/cloud-backup/flex-cluster-backup/),
[Restore from a snapshot](https://www.mongodb.com/docs/atlas/backup/cloud-backup/restore-from-snapshot/).

### Restoring a Flex snapshot

In Atlas (into a dedicated M10 test cluster, deleted after the drill):

1. Open the **production** Flex cluster → **Backup** → **Snapshots**.
2. Choose the snapshot (note its date and time: it's the moment you're
   checking against) → **Restore**.
3. Target: **`restore-test`**. Read the target name twice; then confirm.
4. Wait for the restore job to finish (cluster → **Backup** → **Restores**).

The CLI equivalent (fill in the ids; `--targetClusterName` must be the test
cluster):

```bash
atlas backups restores start automated --clusterName <prod-cluster> --snapshotId <snapshot-id> --targetClusterName restore-test --targetProjectId <project-id>
```
