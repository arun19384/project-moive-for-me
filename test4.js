const mysql = require('mysql2/promise');
const { drizzle } = require('drizzle-orm/mysql2');
const { mysqlTable, varchar, mysqlEnum, int } = require('drizzle-orm/mysql-core');
const { eq, and } = require('drizzle-orm');

const userTop10 = mysqlTable('user_top10', {
  userId: varchar('user_id', { length: 255 }),
  listType: mysqlEnum('list_type', ['movie', 'series', 'anime']).default('movie').notNull(),
  position: int('position').notNull(),
  titleId: int('title_id').notNull(),
});

async function run() {
  const conn = await mysql.createConnection('mysql://2C62Mq36g48hiX1.root:ox1SOttBy2MztF1Y@gateway01.ap-southeast-1.prod.alicloud.tidbcloud.com:4000/DB_APP?ssl={"rejectUnauthorized":true}');
  const db = drizzle(conn);
  
  const result = await db.select().from(userTop10).where(eq(userTop10.userId, 'e5fe8b81-87ec-4e43-8539-9a73d0803d19'));
  console.log("FINAL DB:", result);

  conn.end();
}
run().catch(console.error);
