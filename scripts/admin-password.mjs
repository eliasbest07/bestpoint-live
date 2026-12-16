// Genera el valor de ADMIN_PASSWORD_HASH para la entrada de administrador de bestpoint.
// Uso:  node scripts/admin-password.mjs
// Pide la contraseña dos veces sin mostrarla en pantalla e imprime solo el hash.
// Pega ese hash en Vercel → Settings → Environment Variables (Production) como ADMIN_PASSWORD_HASH.
import { pbkdf2Sync, randomBytes } from "node:crypto";

const ITERACIONES = 310_000;

function preguntar(texto) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    process.stdout.write(texto);
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let valor = "";
    const alTeclear = (c) => {
      if (c === "\u0003") process.exit(1); // Ctrl+C
      if (c === "\r" || c === "\n" || c === "\u0004") {
        stdin.setRawMode?.(false);
        stdin.pause();
        stdin.off("data", alTeclear);
        process.stdout.write("\n");
        resolve(valor);
      } else if (c === "\u007f" || c === "\b") valor = valor.slice(0, -1);
      else valor += c;
    };
    stdin.on("data", alTeclear);
  });
}

const a = await preguntar("Contraseña nueva (mínimo 10 caracteres): ");
if (a.length < 10) {
  console.error("Muy corta: usa al menos 10 caracteres (una frase de 2 o 3 palabras sirve).");
  process.exit(1);
}
const b = await preguntar("Repítela: ");
if (a !== b) {
  console.error("No coinciden.");
  process.exit(1);
}
const sal = randomBytes(16);
const hash = pbkdf2Sync(a, sal, ITERACIONES, 32, "sha256");
console.log("\nADMIN_PASSWORD_HASH =");
console.log(`pbkdf2-sha256$${ITERACIONES}$${sal.toString("base64")}$${hash.toString("base64")}`);
