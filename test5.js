const mysql = require('mysql2/promise');
const { drizzle } = require('drizzle-orm/mysql2');
const { mysqlTable, varchar, mysqlEnum, int, text } = require('drizzle-orm/mysql-core');
const { eq, and } = require('drizzle-orm');

const watchEntries = mysqlTable('watch_entries', {
  id: int('id').autoincrement().primaryKey(),
  userId: varchar('user_id', { length: 255 }),
  titleId: int('title_id').notNull(),
});

const titles = mysqlTable('titles', {
  id: int('id').autoincrement().primaryKey(),
  title: text('title').notNull(),
  type: mysqlEnum('type', ['movie', 'series', 'anime']).notNull(),
});

async function run() {
  const conn = await mysql.createConnection('mysql://2C62Mq36g48hiX1.root:ox1SOttBy2MztF1Y@gateway01.ap-southeast-1.prod.alicloud.tidbcloud.com:4000/DB_APP?ssl={"rejectUnauthorized":true}');
  const db = drizzle(conn);
  
  const userId = 'e5fe8b81-87ec-4e43-8539-9a73d0803d19';
  const entries = await db.select().from(watchEntries).where(eq(watchEntries.userId, userId));
  
  const titleIds = entries.map(e => e.titleId);
  console.log("TITLE IDs IN SHELF:", titleIds);

  if (titleIds.length > 0) {
    const [titleRows] = await conn.execute(`SELECT id, title, type FROM titles WHERE id IN (${titleIds.join(',')})`);
    console.log("TITLES:", titleRows);
  }

  conn.end();
}
run().catch(console.error);
