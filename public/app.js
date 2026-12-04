const main = document.querySelector("#main");
const notice = document.querySelector("#notice");
const endpoint = "/api/game";
let game, password = "", generation = 0;
const page = () => location.hash.slice(1) || "home";
const esc = value => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const days = date => Number(date.slice(-2)) - 1;
const start = () => game.year + "-12-01";
const end = () => game.year + "-12-24";
const latest = () => game.today < end() ? game.today : end();
function gameDay() {
  if (game.today < start()) return "Starts December 1";
  if (game.today > end()) return "Season complete";
  return "Day " + (days(game.today) + 1) + " of 24";
}
async function request(data) {
  const options = { cache: "no-store" };
  if (data) {
    options.method = "POST";
    options.headers = { "Content-Type": "application/json" };
    if (password && page() === "admin") options.headers.Authorization = "Bearer " + password;
    options.body = JSON.stringify({ ...data, game: game.id });
  }
  const response = await fetch(endpoint, options);
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "Couldn't load the game.");
  return result;
}
const dateField = () => `<label class="date-field">Date Whammed<input name="date" type="date" min="${start()}" max="${latest()}" value="${latest()}"></label>`;
const errorLine = '<div class="error" role="alert"></div>';
const back = '<a class="back" href="#home">← Clubhouse</a>';
const heading = title => `${back}<div class="label">Wham Club / ${game.year}</div><h1>${title}</h1>`;
function card(p) {
  const portrait = p.photo ? `<img alt="" class="portrait" loading="lazy" src="/api/game?photo=${esc(p.photo)}">` : `<span aria-hidden="true" class="portrait">${esc(Array.from(p.name)[0].toUpperCase())}</span>`;
  const count = p.date ? days(p.date) : 0;
  return `<article class="player ${p.date ? "tomb" : ""}">${portrait}<div><h2>${esc(p.name)}</h2>${p.date ? `<div class="label">Dec ${count + 1} · lasted ${count} ${count === 1 ? "day" : "days"}</div>` : ""}${p.words ? `<blockquote>“${esc(p.words)}”</blockquote>` : ""}${p.cause ? `<p>${esc(p.cause)}</p>` : ""}</div></article>`;
}
function render() {
  if (!game) return;
  const route = page(), alive = game.players.filter(p => !p.date), out = game.players.filter(p => p.date);
  main.className = route === "home" ? "" : "page";
  if (route === "home") {
    const flakes = Array.from({length:28}, (_,i) => `<i style="left:${(i*37)%100}%;animation-duration:${6+i%5}s;animation-delay:-${i%9}s"></i>`).join("");
    main.innerHTML = `<section class="poster"><div class="snow" aria-hidden="true">${flakes}</div><small>December 01 — 24</small><h1>Whamageddon</h1><div class="year">${game.year}</div></section><div class="summary"><span class="label">${gameDay()}</span><a href="#survivors"><strong>${alive.length}</strong> surviving</a><a href="#graveyard"><strong>${out.length}</strong> Whammed</a></div><p class="intro">Make it to Christmas Eve without hearing Wham!’s original “Last Christmas.”</p><div class="actions"><a class="ticket red" href="#report">Got Whammed <span>↗</span></a><a class="ticket" href="#join">Join the game <span>+</span></a></div>`;
  } else if (route === "join") {
    main.innerHTML = heading("Join the game") + `<form class="panel" data-action="join"><label>Your name<input name="name" required maxlength="40" autocomplete="nickname"></label><label>Your silly picture (optional)<input type="file" name="picture" accept="image/*"></label><label>Current status<select name="status"><option value="alive">Surviving</option><option value="out">Got Whammed</option></select></label>${dateField()}${errorLine}<button class="btn">Join the game</button></form>`;
    const form = main.querySelector("form");
    const toggleDate = () => { const out = form.elements.status.value === "out"; form.querySelector(".date-field").hidden = !out; form.elements.date.disabled = !out; form.elements.date.required = out; };
    form.elements.status.onchange = toggleDate;
    toggleDate();
  } else if (route === "report") {
    main.innerHTML = heading("Got Whammed") + (alive.length ? `<form class="panel" data-action="report"><label>Who are you?<select required name="id"><option value="">Select your name</option>${alive.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("")}</select></label>${dateField()}<label>Famous last words<textarea name="words" maxlength="160" placeholder="I trusted that playlist."></textarea></label><label>Cause of death<textarea name="cause" maxlength="200" placeholder="Where did the song find you?"></textarea></label>${errorLine}<button class="btn">Send me to the graveyard</button></form>` : '<p class="empty">There are no survivors to report. <a href="#join">Join the game</a> to add your name.</p>');
  } else if (route === "survivors" || route === "graveyard") {
    const live = route === "survivors";
    const list = live ? alive : out.sort((a,b) => b.date.localeCompare(a.date));
    main.innerHTML = heading(live ? "Survivors" : "Graveyard") + `<p class="label">${gameDay()} · ${list.length} ${live ? "alive" : "Whammed"}</p>` + (list.length ? list.map(card).join("") : `<p class="empty">${live ? 'No survivors on the roster yet. <a href="#join">Join the game</a>.' : "No tombstones yet. Enjoy the silence."}</p>`) + `<div class="links"><a href="#${live ? "graveyard" : "survivors"}">View ${live ? "graveyard" : "survivors"} →</a></div>`;
  } else if (route === "admin") {
    main.innerHTML = heading("Game host") + (!password ? `<form class="panel" data-action="login"><label>Admin password<input required type="password" name="password" autocomplete="current-password"></label>${errorLine}<button class="btn">Sign in</button></form>` : `<button id="logout">Sign out</button><h2>Manage players</h2>${game.players.map(p => `<form class="panel manage" data-action="manage"><input type="hidden" name="id" value="${esc(p.id)}"><strong>${esc(p.name)}</strong>${p.date ? '<button value="restore">Restore to survivors</button>' : ""}<button value="remove">Remove</button>${errorLine}</form>`).join("") || "<p>No players yet.</p>"}<h2>New game</h2><form class="panel" data-action="season"><label>Season year<input name="year" type="number" min="${game.year+1}" max="2100" value="${game.year+1}" required></label><p>This archives the current season and opens an empty roster.</p>${errorLine}<button class="btn">Start new game</button></form>`);
    if (password) document.querySelector("#logout").onclick = () => { password = ""; render(); };
  } else { location.hash = "home"; }
}
async function jpeg(file) {
  if (!file?.size) return "";
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 240;
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    canvas.getContext("2d").drawImage(img, (img.naturalWidth-side)/2, (img.naturalHeight-side)/2, side, side, 0, 0, 240, 240);
    return canvas.toDataURL("image/jpeg", .78);
  } catch { throw Error("That picture couldn't be opened. Try a JPEG or PNG."); }
  finally { URL.revokeObjectURL(url); }
}
main.addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.target, button = event.submitter, data = Object.fromEntries(new FormData(form));
  let action = form.dataset.action;
  if (action === "manage") action = button.value;
  if (action === "remove" && !confirm("Remove this player from the season?")) return;
  if (action === "season" && !confirm("Archive this game and start the new season?")) return;
  const message = form.querySelector(".error");
  button.disabled = true; message.textContent = "";
  try {
    if (action === "join") { data.photo = await jpeg(data.picture); delete data.picture; }
    if (action === "season") data.year = Number(data.year);
    if (action === "login") { password = data.password; delete data.password; }
    const result = await request({ ...data, action });
    generation++;
    if (action !== "login") game = result;
    if (action === "join") location.hash = "survivors";
    else if (action === "report") location.hash = "graveyard";
    else render();
  } catch (e) { if (action === "login") password = ""; message.textContent = e.message; }
  finally { button.disabled = false; }
});
async function refresh(force = false) {
  if (!force && !["home","survivors","graveyard"].includes(page())) return;
  const token = ++generation;
  try {
    const updated = await request();
    if (token !== generation) return;
    const changed = JSON.stringify(updated) !== JSON.stringify(game);
    game = updated; notice.textContent = "";
    if (force || changed) render();
  } catch {
    if (token !== generation) return;
    if (!game) main.innerHTML = '<p>The club roster could not be loaded.</p><button class="btn" id="retry">Try again</button>';
    notice.textContent = "Connection lost. Check your connection and try again.";
    const retry = document.querySelector("#retry"); if (retry) retry.onclick = () => refresh(true);
  }
}
window.addEventListener("hashchange", () => { generation++; render(); window.scrollTo(0,0); if (!game || ["survivors","graveyard","home"].includes(page())) refresh(true); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
setInterval(() => { if (!document.hidden) refresh(); }, 15000);
refresh(true);
