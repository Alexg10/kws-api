import Fastify from "fastify";
import { z } from "zod";

type Seance = {
  id: number;
  activite: "kite" | "surf" | "wing";
  placesMax: number;
  placesPrises: number;
};

type Reservation = {
  id: number;
  seanceId: number;
  eleve: string;
};

const seances: Seance[] = [
  { id: 1, activite: "kite", placesMax: 4, placesPrises: 2 },
  { id: 2, activite: "surf", placesMax: 3, placesPrises: 3 },
  { id: 3, activite: "wing", placesMax: 10, placesPrises: 0 },
];

const reservations: Reservation[] = [];
let prochainId = 1;

// SCHEMA ZOD
const idParams = z.object({
  id: z.coerce.number().int().positive(),
});

const CreerReservationBody = z.object({
  seanceId: z.number().int().positive(),
  eleve: z.string().trim().min(1),
});

const SeancesQuery = z.object({
  activite: z.enum(["kite", "wing", "surf"]).optional(),
});

type CreerReservation = z.infer<typeof CreerReservationBody>;

// APP
const app = Fastify({ logger: true });

app.get("/health", async () => {
  return { status: "ok" };
});

app.get("/seances", async (req, reply) => {
  const query = SeancesQuery.safeParse(req.query);
  if (!query.success) {
    return reply
      .code(400)
      .send({ error: "Activité invalide", details: query.error.issues });
  }
  const { activite } = query.data;

  if (activite === undefined) {
    return seances;
  }
  return seances.filter((s) => s.activite === activite);
});

app.get("/seances/:id", async (req, reply) => {
  const params = idParams.safeParse(req.params);
  if (!params.success) {
    return reply.code(400).send({ error: "ID de séance invalide" });
  }
  const seance = seances.find((s) => s.id === params.data.id);
  if (!seance) {
    return reply.code(404).send({ error: "Séance non trouvé" });
  }
  return seance;
});

app.get("/reservations", async () => reservations);

app.post("/reservations", async (req, reply) => {
  const body = CreerReservationBody.safeParse(req.body);
  if (!body.success) {
    return reply
      .code(400)
      .send({ error: "Données invalides", details: body.error.issues });
  }
  const { seanceId, eleve }: CreerReservation = body.data;
  const seance = seances.find((s) => s.id === seanceId);
  if (!seance) {
    return reply.code(404).send({ error: "Séance non trouvée" });
  }
  if (seance.placesPrises >= seance.placesMax) {
    return reply.code(409).send({ error: "Seance complète" });
  }

  seance.placesPrises++;
  const reservation: Reservation = { id: prochainId++, seanceId, eleve };
  reservations.push(reservation);
  return reply.code(201).send(reservation);
});

app.delete("/reservations/:id", async (req, reply) => {
  const params = idParams.safeParse(req.params);
  if (!params.success) {
    return reply.code(400).send({ eroor: "Id de réservation invalide" });
  }
  const index = reservations.findIndex((r) => r.id === params.data.id);
  if (index === -1) {
    return reply.code(404).send({ error: "Réservation non trouvée" });
  }

  const reservation = reservations[index];
  const seance = seances.find((s) => s.id === reservation.seanceId);
  if (seance) seance.placesPrises--;

  reservations.splice(index, 1);
  return reply.code(204).send();
});

// Run App
try {
  await app.listen({ port: 3000 });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
