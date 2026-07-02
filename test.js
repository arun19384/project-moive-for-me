const mysql = require('mysql2/promise');
async function run() {
  const conn = await mysql.createConnection('mysql://2C62Mq36g48hiX1.root:ox1SOttBy2MztF1Y@gateway01.ap-southeast-1.prod.alicloud.tidbcloud.com:4000/DB_APP?ssl={"rejectUnauthorized":true}');
  const [rows] = await conn.execute('SELECT * FROM user_top10');
  console.log(rows);
  conn.end();
}
run().catch(console.error);
