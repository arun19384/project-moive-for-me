const mysql = require('mysql2/promise');

async function run() {
  const conn = await mysql.createConnection('mysql://2C62Mq36g48hiX1.root:ox1SOttBy2MztF1Y@gateway01.ap-southeast-1.prod.alicloud.tidbcloud.com:4000/DB_APP?ssl={"rejectUnauthorized":true}');
  
  try {
    console.log("Creating user_top10...");
    await conn.execute(`
      CREATE TABLE \`user_top10\` (
        \`user_id\` varchar(255) NOT NULL,
        \`list_type\` enum('movie','series','anime') NOT NULL DEFAULT 'movie',
        \`position\` int NOT NULL,
        \`title_id\` int NOT NULL,
        CONSTRAINT \`user_top10_user_id_list_type_position_pk\` PRIMARY KEY(\`user_id\`,\`list_type\`,\`position\`)
      )
    `);
    
    console.log("Adding FK user_id...");
    await conn.execute("ALTER TABLE `user_top10` ADD CONSTRAINT `user_top10_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action");
    
    console.log("Adding FK title_id...");
    await conn.execute("ALTER TABLE `user_top10` ADD CONSTRAINT `user_top10_title_id_titles_id_fk` FOREIGN KEY (`title_id`) REFERENCES `titles`(`id`) ON DELETE cascade ON UPDATE no action");
    
    console.log("user_top10 created successfully!");
  } catch (err) {
    console.log("Error:", err.message);
  }

  console.log("Done!");
  conn.end();
}

run().catch(console.error);
