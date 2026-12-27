#!/usr/bin/env node
// Dice se l'editor SQL di Supabase mostrerebbe l'avviso "Potential issue detected" eseguendo un file .sql.
// Le regole sono copiate dal sorgente di Supabase Studio (apps/studio/components/interfaces/SQLEditor,
// SQLEditor.constants.ts e SQLEditor.utils.ts, letti il 27/12/2026): istruzioni distruttive (drop, delete,
// truncate, alter table … drop column, anche dentro execute), update senza where, alter database che blocca
// le connessioni. La regola sulle tabelle nuove senza RLS qui è rifatta in piccolo: ogni create table deve
// avere nello stesso file il suo "alter table … enable row level security".
// Uso: node strumenti/avviso-supabase.js supabase/schema.sql
const fs = require('fs');
const sql = fs.readFileSync(process.argv[2] || 'supabase/schema.sql', 'utf8');
const pulito = sql.replace(/\/\*[\s\S]*?\*\//g, '').replace(/--.*$/gm, '');
const distruttive = [
  /^(.*;)?\s*(drop|delete|truncate|alter\s+table\s+.*\s+drop\s+column)\s/is,
  /execute\s+(?:format\s*\([^)]*\)\s*\|\||[^;]*['"])\s*(?:(drop|delete|truncate)\b|alter\s+table[^;]*\bdrop\s+column\b)/is,
  /execute\s+format\s*\([^)]*['"]\s*(?:(drop|delete|truncate)\b|alter\s+table[^;]*\bdrop\s+column\b)/is,
  /execute\s+immediate\s+['"]\s*(?:(drop|delete|truncate)\b|alter\s+table[^;]*\bdrop\s+column\b)/is,
  /open\s+\w+\s+for\s+execute\s+(?:format\s*\([^)]*\)\s*\|\||[^;]*['"])\s*(?:(drop|delete|truncate)\b|alter\s+table[^;]*\bdrop\s+column\b)/is,
  /open\s+\w+\s+for\s+execute\s+format\s*\([^)]*['"]\s*(?:(drop|delete|truncate)\b|alter\s+table[^;]*\bdrop\s+column\b)/is,
];
const updateSenzaWhere = /(?:^|;)\s*update\s+(?:"(?:[^"]|"")+"|[\w]+)(?:\.(?:"(?:[^"]|"")+"|[\w]+))?\s+set\s+[\w\W]+?(?!\s*where\s)/is;
const senzaVirgolette = s => s.replace(/'(?:''|[^'])*'/g, "''").replace(/"(?:""|[^"])*"/g, '""');
const guai = [];
distruttive.forEach((r, i) => { const m = (i ? sql : pulito).match(r), m2 = pulito.match(r); if (m2 || (i && m)) guai.push('istruzione distruttiva (regola ' + (i + 1) + '): …' + (m2 || m)[0].slice(-90).replace(/\s+/g, ' ')); });
sql.split(';').filter(s => s.trim().toLowerCase().startsWith('update')).forEach(s => { if (updateSenzaWhere.test(s) && !/where\s/i.test(senzaVirgolette(s))) guai.push('update senza where: ' + s.trim().slice(0, 80)); });
pulito.split(';').filter(s => s.trim().toLowerCase().startsWith('alter database')).forEach(s => { if (/connection limit 0|allow_connections false/i.test(s)) guai.push('alter database che blocca le connessioni'); });
const nome = s => s.replace(/"/g, '').replace(/^public\./, '');
const create = [...pulito.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?([\w."]+)/gi)].map(m => nome(m[1]));
const rls = new Set([...pulito.matchAll(/alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?([\w."]+)\s+enable\s+row\s+level\s+security/gi)].map(m => nome(m[1])));
create.filter(t => !rls.has(t)).forEach(t => guai.push('tabella nuova senza RLS nello stesso file: ' + t));
if (guai.length) { console.log('AVVISO: l\'editor di Supabase mostrerebbe "Potential issue detected":\n- ' + guai.join('\n- ')); process.exit(1); }
console.log('Nessun avviso previsto: ' + create.length + ' create table tutte con RLS, nessuna istruzione distruttiva, nessun update senza where.');
