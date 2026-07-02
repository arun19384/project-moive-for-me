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
  
  // mock user from DB
  const [users] = await conn.execute("SELECT id FROM users LIMIT 1");
  const userId = users[0]?.id;
  if (!userId) {
    console.log("No users found");
    return;
  }
  
  const [titles] = await conn.execute("SELECT id FROM titles LIMIT 1");
  const titleId = titles[0]?.id;
  if (!titleId) {
    console.log("No titles found");
    return;
  }

  const inserts = [
    { userId, listType: 'series', position: 0, titleId },
    { userId, listType: 'anime', position: 0, titleId },
  ];

  try {
    console.log("Inserting...");
    await db.insert(userTop10).values(inserts);
    console.log("Inserted successfully");
  } catch (err) {
    console.error("Insert error:", err.message);
  }

  const result = await db.select().from(userTop10);
  console.log("FINAL DB:", result);

  conn.end();
}
run().catch(console.error);
