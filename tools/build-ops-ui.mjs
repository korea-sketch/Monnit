/* ui/ops-app.html → server/functions/_ops_ui.mjs 의 APP 문자열로 다시 묶는다. LOGIN 은 그대로 둔다.
   사용: node tools/build-ops-ui.mjs   (저장소 루트에서) */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root = process.argv[2] || process.cwd();
const out = path.join(root, 'server/functions/_ops_ui.mjs');
const { LOGIN } = await import(pathToFileURL(out).href + '?t=' + Date.now());
const APP = fs.readFileSync(path.join(root, 'ui/ops-app.html'), 'utf8');
fs.writeFileSync(out, 'export const LOGIN = ' + JSON.stringify(LOGIN) + ';\n\nexport const APP = ' + JSON.stringify(APP) + ';\n');
console.log('_ops_ui.mjs 갱신 — APP ' + APP.length + '자');

/* ui/ops-revenue.html → server/functions/_revenue_ui.mjs 의 PAGE (2026-12-28 매출 추적) */
const REV = fs.readFileSync(path.join(root, 'ui/ops-revenue.html'), 'utf8');
fs.writeFileSync(path.join(root, 'server/functions/_revenue_ui.mjs'), '/* 직접 고치지 마세요 — ui/ops-revenue.html 을 고친 뒤 node tools/build-ops-ui.mjs */\nexport const PAGE = ' + JSON.stringify(REV) + ';\n');
console.log('_revenue_ui.mjs 갱신 — ' + REV.length + '자');
