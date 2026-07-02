
const fs = require('fs');
let c = fs.readFileSync('app/stats/StatsClient.tsx', 'utf8');

c = c.replace(/const \[picking, setPicking\] = useState<number \| null>\(null\)/g, '');
c = c.replace(/onPick=\{\(\) => setPicking\(0\)\}/g, 'onPick={() => router.push(\/stats/pick?slot=0&type=\\)}');
c = c.replace(/onPick=\{\(\) => setPicking\(i\)\}/g, 'onPick={() => router.push(\/stats/pick?slot=\&type=\\)}');
c = c.replace(/onClick=\{\(\) => setPicking\(i\)\}/g, 'onClick={() => router.push(\/stats/pick?slot=\&type=\\)}');
c = c.replace(/\{picking != null && \([\s\S]*?filterType=\{activeTab\}\s*\/>\s*\)\}/g, '');
c = c.replace(/function TitlePickerModal\([\s\S]*?\}\s*\n+(const BACKGROUND_THEMES)/g, '\');

fs.writeFileSync('app/stats/StatsClient.tsx', c);

