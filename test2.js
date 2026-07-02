const mysql = require('mysql2/promise');
const { drizzle } = require('drizzle-orm/mysql2');
const { mysqlTable, varchar, mysqlEnum, int } = require('drizzle-orm/mysql-core');
const { eq, and } = require('drizzle-orm');

const users = mysqlTable('users', {
  id: varchar('id', { length: 255 }).primaryKey(),
});

const titles = mysqlTable('titles', {
  id: int('id').autoincrement().primaryKey(),
});

const userTop10 = mysqlTable('user_top10', {
  userId: varchar('user_id', { length: 255 }),
  listType: mysqlEnum('list_type', ['movie', 'series', 'anime']).default('movie').notNull(),
  position: int('position').notNull(),
  titleId: int('title_id').notNull(),
});

async function run() {
  const conn = await mysql.createConnection('mysql://2C62Mq36g48hiX1.root:ox1SOttBy2MztF1Y@gateway01.ap-southeast-1.prod.alicloud.tidbcloud.com:4000/DB_APP?ssl={"rejectUnauthorized":true}');
  const db = drizzle(conn);
  
  const userId = '123';
  const listType = 'movie';
  const list = [4, null, null, null, null, null, null, null, null, null];
  
  // mock user & title
  await db.insert(users).ignore().values({ id: userId });
  await db.insert(titles).ignore().values({ id: 4 });

  const inserts = list
    .map((titleId, position) => {
      if (titleId == null) return null
      return {
        userId,
        listType,
        position,
        titleId,
      }
    })
    .filter((item) => item !== null);
    
  console.log("INSERTS:", inserts);

  if (inserts.length > 0) {
    try {
      await db.insert(userTop10).values(inserts);
      console.log("Inserted successfully");
    } catch (err) {
      console.error("Insert error:", err.message);
    }
  }

  const result = await db.select().from(userTop10);
  console.log("FINAL DB:", result);

  conn.end();
}
run().catch(console.error);
