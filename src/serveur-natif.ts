import type { IncomingMessage, ServerResponse } from "node:http";
import { createServer } from "node:http";
import { setTimeout as attendre } from "node:timers/promises";

// ---------- Types ----------

type Seance = {
  id: number;
  activite: "kite" | "wing" | "surf";
  placesMax: number;
  placesPrises: number;
};

type Reservation = {
  id: number;
  seanceId: number;
  eleve: string;
};

// ---------- Données en mémoire ----------

const seances: Seance[] = [
  { id: 1, activite: "kite", placesMax: 4, placesPrises: 2 },
  { id: 2, activite: "wing", placesMax: 3, placesPrises: 3 },
  { id: 3, activite: "surf", placesMax: 10, placesPrises: 0 },
];

const reservations: Reservation[] = [];
let prochainId = 1; // ne fait qu'augmenter : jamais deux fois le même id

// ---------- Helpers ----------

function envoyerJson(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

async function lireBody(req: IncomingMessage): Promise<unknown> {
  const morceaux: Buffer[] = [];
  for await (const morceau of req) morceaux.push(morceau);
  return JSON.parse(Buffer.concat(morceaux).toString("utf8"));
}

function estDemandeValide(
  body: unknown,
): body is { seanceId: number; eleve: string } {
  return (
    typeof body === "object" &&
    body !== null &&
    "seanceId" in body &&
    typeof body.seanceId === "number" &&
    "eleve" in body &&
    typeof body.eleve === "string" &&
    body.eleve.trim() !== ""
  );
}

function lireId(url: string): number | null {
  const segment = url.split("/")[2];
  if (!segment || !/^\d+$/.test(segment)) return null; // uniquement des chiffres
  const id = Number(segment);
  return id > 0 ? id : null;
}

async function attendreSansBloquer(res: ServerResponse) {
  await attendre(5000); // attend 5 s sans occuper le thread
  envoyerJson(res, 200, { status: "fini (sans bloquer)" });
}

// ---------- POST /reservations ----------

async function creerReservation(req: IncomingMessage, res: ServerResponse) {
  let body: unknown;
  try {
    body = await lireBody(req);
  } catch {
    return envoyerJson(res, 400, { error: "JSON invalide" });
  }

  if (!estDemandeValide(body)) {
    return envoyerJson(res, 400, {
      error: "seanceId (nombre) et eleve (texte) sont requis",
    });
  }

  const { seanceId, eleve } = body;

  const seance = seances.find((s) => s.id === seanceId);
  if (!seance) {
    return envoyerJson(res, 404, { error: "Séance non trouvée" });
  }

  if (seance.placesPrises >= seance.placesMax) {
    return envoyerJson(res, 409, { error: "Séance complète" });
  }

  seance.placesPrises++;
  const reservation: Reservation = { id: prochainId++, seanceId, eleve };
  reservations.push(reservation);
  return envoyerJson(res, 201, reservation);
}

// ---------- DELETE /reservations/:id ----------

function supprimerReservation(url: string, res: ServerResponse) {
  const reservationId = lireId(url);
  if (reservationId === null) {
    return envoyerJson(res, 400, { error: "ID de réservation invalide" });
  }

  const reservationIndex = reservations.findIndex(
    (r) => r.id === reservationId,
  );
  if (reservationIndex === -1) {
    return envoyerJson(res, 404, { error: "Réservation non trouvée" });
  }

  // Rendre la place AVANT de retirer la réservation du tableau
  const reservation = reservations[reservationIndex];
  const seance = seances.find((s) => s.id === reservation.seanceId);
  if (seance) seance.placesPrises--;

  reservations.splice(reservationIndex, 1);
  res.writeHead(204).end(); // 204 = fait, pas de corps de réponse
}

// ---------- Serveur et routing ----------

const server = createServer((req, res) => {
  const { method, url } = req;
  console.log(method, url);

  if (method === "GET" && url === "/health") {
    return envoyerJson(res, 200, { status: "ok" });
  }

  if (method === "GET" && url === "/seances") {
    return envoyerJson(res, 200, seances);
  }

  if (method === "GET" && url && url.startsWith("/seances/")) {
    const seanceId = lireId(url);
    if (seanceId === null) {
      return envoyerJson(res, 400, { error: "ID de séance invalide" });
    }
    const seance = seances.find((s) => s.id === seanceId);
    if (!seance) {
      return envoyerJson(res, 404, { error: "Séance non trouvée" });
    }
    return envoyerJson(res, 200, seance);
  }

  if (method === "GET" && url === "/reservations") {
    return envoyerJson(res, 200, reservations);
  }

  if (method === "POST" && url === "/reservations") {
    return creerReservation(req, res);
  }

  if (method === "DELETE" && url && url.startsWith("/reservations/")) {
    return supprimerReservation(url, res);
  }

  if (method === "GET" && url === "/bloquer") {
    const fin = Date.now() + 5000;
    while (Date.now() < fin) {} // occupe le thread pendant 5 s
    return envoyerJson(res, 200, { status: "fini (en bloquant)" });
  }

  if (method === "GET" && url === "/attendre") {
    return attendreSansBloquer(res);
  }

  return envoyerJson(res, 404, { error: "Route non trouvée" });
});

server.listen(3000, () => console.log("API sur http://localhost:3000"));
