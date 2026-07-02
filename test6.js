
const { connect } = require('@tidbcloud/serverless');
const { drizzle } = require('drizzle-orm/tidb-serverless');
const { mysqlTable, varchar, mysqlEnum, int } = require('drizzle-orm/mysql-core');
const { eq } = require('drizzle-orm');

const userTop10 = mysqlTable('user_top10', {
  userId: varchar('user_id', { length: 255 }),
  listType: mysqlEnum('list_type', ['movie', 'series', 'anime']).default('movie').notNull(),
  position: int('position').notNull(),
  titleId: int('title_id').notNull(),
});

async function run() {
  const client = connect({ url: process.env.DATABASE_URL });
  const db = drizzle(client);
  
  const result = await db.select().from(userTop10).where(eq(userTop10.userId, 'e5fe8b81-87ec-4e43-8539-9a73d0803d19'));
  console.log("FINAL DB:", JSON.stringify(result, null, 2));
}

run().catch(console.error);
