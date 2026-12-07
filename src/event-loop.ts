import { readFile } from "node:fs/promises";

console.log("1. début");
setTimeout(() => console.log("2. setTimeout"), 0);
setImmediate(() => console.log("3. setImmediate"));
Promise.resolve().then(() => console.log("4. promise"));
process.nextTick(() => console.log("5. nextTick"));
readFile(import.meta.filename).then(() => console.log("6. fichier lu"));
console.log("7. fin");
