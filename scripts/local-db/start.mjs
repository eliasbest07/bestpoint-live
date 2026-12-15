// Postgres local para desarrollo: sin sudo ni Docker, datos en scripts/local-db/data.
// Toma usuario, clave, puerto y nombre de la base del DATABASE_URL de .env.local.
// Uso: npm run db:local   (queda corriendo; Ctrl+C para apagar)
import EmbeddedPostgres from "embedded-postgres";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const aqui = dirname(fileURLToPath(import.meta.url));
const envLocal = join(aqui, "..", "..", ".env.local");
const datos = join(aqui, "data");

if (!existsSync(envLocal)) {
  console.error("Falta .env.local con DATABASE_URL (ver README, sección Base local).");
  process.exit(1);
}
const linea = readFileSync(envLocal, "utf8").match(/^\s*DATABASE_URL\s*=\s*"?([^"\n]+)"?/m);
if (!linea) {
  console.error("No encontré DATABASE_URL en .env.local.");
  process.exit(1);
}
const url = new URL(linea[1]);
if (!["127.0.0.1", "localhost"].includes(url.hostname)) {
  console.error(`DATABASE_URL apunta a ${url.hostname}: este script solo levanta una base en 127.0.0.1.`);
  process.exit(1);
}
const base = url.pathname.replace(/^\//, "") || "bestpoint";
const puerto = Number(url.port || 5432);

const pg = new EmbeddedPostgres({
  databaseDir: datos,
  user: decodeURIComponent(url.username || "postgres"),
  password: decodeURIComponent(url.password),
  port: puerto,
  persistent: true,
  postgresFlags: ["-c", "listen_addresses=127.0.0.1"],
  onLog: () => {},
});

if (!existsSync(join(datos, "PG_VERSION"))) {
  console.log("Primera vez: creando el clúster en scripts/local-db/data…");
  await pg.initialise();
}
await pg.start();
try {
  await pg.createDatabase(base);
  console.log(`Base "${base}" creada.`);
} catch (e) {
  if (!/already exists/i.test(String(e?.message ?? e))) throw e;
}
console.log(`Postgres local listo en 127.0.0.1:${puerto} · base "${base}". Ctrl+C para apagar.`);

let apagando = false;
async function apagar() {
  if (apagando) return;
  apagando = true;
  await pg.stop();
  process.exit(0);
}
process.on("SIGINT", apagar);
process.on("SIGTERM", apagar);
setInterval(() => {}, 1 << 30);
