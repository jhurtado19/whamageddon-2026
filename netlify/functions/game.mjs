import { getStore } from "@netlify/blobs";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";

export const config = { path: "/api/game" };
const firstGame = () => ({ id: "dec-2026", year: 2026, players: [] });
const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" }).format(new Date());
const digest = value => createHash("sha256").update(value).digest();
function fail(status, message) { throw Object.assign(new Error(message), { status }); }
function field(value, max, required = false) {
  if (typeof value !== "string" || value.trim().length > max || (required && !value.trim())) {
    fail(400, "Check the form fields and try again.");
  }
  return value.trim();
}
function lossDate(value, year) {
  if (typeof value !== "string" || !/^\d{4}-12-(0[1-9]|1\d|2[0-4])$/.test(value) ||
      Number(value.slice(0, 4)) !== year || value > today()) {
    fail(400, "Choose a game date between December 1 and 24, up to today.");
  }
  return value;
}
function json(value, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
}
function verifyAdmin(req) {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) fail(503, "The host needs to set the admin password.");
  if (!timingSafeEqual(digest(req.headers.get("Authorization") || ""), digest("Bearer " + pw))) {
    fail(403, "The admin password was incorrect.");
  }
}
function publicGame(game) {
  return { ...game, today: today() };
}
export default async function handle(req) {
  try {
    const store = getStore({ name: "wham-club", consistency: "strong" });
    if (req.method === "GET") {
      const photo = new URL(req.url).searchParams.get("photo");
      if (photo !== null) {
        if (!/^[a-f0-9]{64}$/.test(photo)) fail(404, "Photo unavailable.");
        const bytes = await store.get("portraits/" + photo, { type: "arrayBuffer" });
        if (!bytes) fail(404, "Photo unavailable.");
        return new Response(bytes, { headers: { "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=86400" } });
      }
      const state = await store.get("club", { type: "json" });
      return json(publicGame(state?.active ?? firstGame()));
    }
    if (req.method !== "POST") fail(405, "Use GET or POST.");
    if (!req.headers.get("content-type")?.startsWith("application/json")) fail(415, "Send JSON.");
    const raw = await req.text();
    if (raw.length > 150000) fail(413, "Choose a smaller photo.");
    let input;
    try { input = JSON.parse(raw); } catch { fail(400, "Invalid form."); }
    if (!input || typeof input !== "object") fail(400, "Invalid form.");
    const { action } = input;
    if (["login", "restore", "remove", "season"].includes(action)) verifyAdmin(req);
    if (action === "login") return json({ ok: true });
    let photo = "";
    let bytes;
    if (action === "join" && input.photo) {
      if (typeof input.photo !== "string" || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(input.photo)) fail(400, "Choose a JPEG-compatible photo.");
      bytes = Buffer.from(input.photo.split(",")[1], "base64");
      if (bytes.length > 100000 || bytes.at(-2) !== 255 || bytes.at(-1) !== 217) fail(400, "Invalid photo.");
      photo = digest(bytes).toString("hex");
    }
    for (let attempt = 0; attempt < 6; attempt++) {
      const previous = await store.getWithMetadata("club", { type: "json" });
      const state = previous?.data ?? { active: firstGame(), archive: [] };
      const game = state.active;
      if (input.game !== game.id) fail(409, "A new season started. Reload this page.");
      const player = game.players.find(p => p.id === input.id);
      if (action === "join") {
        const name = field(input.name, 40, true);
        if (game.players.some(p => p.name.toLowerCase() === name.toLowerCase())) fail(409, "That name is taken. Try a nickname.");
        if (!["alive", "out"].includes(input.status)) fail(400, "Choose your status.");
        const date = input.status === "out" ? lossDate(input.date, game.year) : null;
        if (bytes) {
          await store.set("portraits/" + photo, bytes, { onlyIfNew: true });
          bytes = null;
        }
        game.players.push({ id: randomUUID(), name, photo, date, words: "", cause: "" });
      } else if (action === "report" || action === "restore" || action === "remove") {
        if (!player) fail(404, "That player is no longer on the roster.");
        if (action === "remove") game.players = game.players.filter(p => p.id !== player.id);
        else if (action === "restore") Object.assign(player, { date: null, words: "", cause: "" });
        else {
          if (player.date) fail(409, "This player is already in the graveyard.");
          Object.assign(player, { date: lossDate(input.date, game.year), words: field(input.words, 160), cause: field(input.cause, 200) });
        }
      } else if (action === "season") {
        if (!Number.isInteger(input.year) || input.year <= game.year || input.year > 2100) fail(400, "Choose a later season year, up to 2100.");
        state.archive.push(game);
        state.active = { id: randomUUID(), year: input.year, players: [] };
      } else fail(400, "Unknown action.");
      const condition = previous ? { onlyIfMatch: previous.etag } : { onlyIfNew: true };
      if ((await store.setJSON("club", state, condition)).modified) return json(publicGame(state.active));
    }
    fail(409, "Several players updated at once. Try again.");
  } catch (error) {
    if (!error.status) console.error("Roster storage request failed", error.name);
    return json({ error: error.status ? error.message : "The roster is unavailable. Try again shortly." }, error.status || 503);
  }
}
