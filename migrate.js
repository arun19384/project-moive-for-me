const fs = require('fs');
const env = fs.readFileSync('.env.local', 'utf-8');
const tmdbKey = env.split('\n').find(l => l.startsWith('TMDB_API_KEY=')).split('=')[1].trim();
const dbUrl = env.split('\n').find(l => l.startsWith('DATABASE_URL=')).split('DATABASE_URL=')[1].trim().replace(/['"]/g, '').split('?')[0];

const mysql = require('mysql2/promise');

(async () => {
  console.log('Connecting to DB...');
  const db = await mysql.createConnection({ uri: dbUrl, ssl: { rejectUnauthorized: true } });
  
  const [rows] = await db.query('SELECT id, title, type, release_year FROM titles');
  console.log('Total titles:', rows.length);
  
  let migrated = 0;
  for (const row of rows) {
    if (row.type !== 'movie') continue; // only check movies
    
    // Check TMDB
    const res = await fetch(`https://api.themoviedb.org/3/search/multi?api_key=${tmdbKey}&query=${encodeURIComponent(row.title)}&language=en-US&page=1`);
    const data = await res.json();
    if (data.results && data.results.length > 0) {
      // Find exact or closest match, preferably with matching year
      const item = data.results.find(i => {
        const dateStr = i.release_date || i.first_air_date;
        const year = dateStr ? parseInt(dateStr.split('-')[0]) : null;
        return (i.media_type === 'movie' || i.media_type === 'tv') && (!row.release_year || year === row.release_year);
      }) || data.results.find(i => i.media_type === 'movie' || i.media_type === 'tv');

      if (item) {
        let type = 'movie';
        if (item.media_type === 'tv') {
          const isAnime = item.original_language === 'ja' && item.genre_ids?.includes(16);
          type = isAnime ? 'anime' : 'series';
        } else if (item.media_type === 'movie') {
          const isAnime = item.original_language === 'ja' && item.genre_ids?.includes(16);
          if (isAnime) type = 'anime';
        }
        
        if (type !== row.type) {
          console.log(`Migrating "${row.title}" from ${row.type} to ${type}`);
          await db.query('UPDATE titles SET type = ? WHERE id = ?', [type, row.id]);
          migrated++;
        } else {
          console.log(`"${row.title}" is already correct (${type})`);
        }
      } else {
        console.log(`"${row.title}": No match found in TMDB`);
      }
    } else {
      console.log(`"${row.title}": TMDB returned no results`);
    }
    
    // rate limit protection
    await new Promise(r => setTimeout(r, 50));
  }
  
  console.log('Migration complete. Migrated:', migrated);
  process.exit(0);
})();
