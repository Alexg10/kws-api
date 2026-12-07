import { platform } from "node:os";

type Activite = "kite" | "wing" | "surf";
const Niveau = {
  Decouverte: "decouverte",
  Intermediaire: "intermediaire",
  Avance: "avance",
} as const;
type Niveau = (typeof Niveau)[keyof typeof Niveau];

function annoncerSeance(activite: Activite, places: number): string {
  return `Séance de ${activite} : ${places} places disponibles`;
}

console.log(`Hello backend — Node ${process.version} sur ${platform()}`);
console.log(annoncerSeance("kite", 4));
