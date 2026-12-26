const start = Date.parse("2026-12-26T21:30:00+03:00");
const end = Date.parse("2026-12-27T03:00:00+03:00");
const initial = 87;
const pad = value => String(value).padStart(2, "0");
const local = (ms, zone) => new Date(ms + (zone === "TVD" ? 5 : 3) * 3600000).toISOString().slice(11, 19);

function state(ms) {
  const left = Math.max(0, Math.min(end - ms, end - start));
  const sec = Math.ceil(left / 1000);
  const clock = [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60].map(pad).join(":");
  const fraction = left / (end - start);
  const target = initial * fraction;
  const percent = left === 0 ? "0" : target < 0.05 ? "<0.1" : target.toFixed(1);
  return {clock, fraction, target, percent};
}

const sweep = (end - start) / 120000;
const finishAngle = zone => zone === "TVD" ? 150 : 90;
const angleFor = (zone, target) => finishAngle(zone) - sweep * target / initial;

if (typeof document !== "undefined") {
  const $ = selector => document.querySelector(selector);
  const buttons = document.querySelectorAll("[data-zone]");
  const point = (deg, radius) => {
    const angle = deg * Math.PI / 180;
    return [radius * Math.sin(angle), -radius * Math.cos(angle)];
  };
  function draw(parent, tag, attrs, text = "") {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.textContent = text;
    $(parent).appendChild(el);
  }
  const arc = (from, to) => "M" + point(from, 246).join(" ") + "A246 246 0 0 1 " + point(to, 246).join(" ");
  function dial(zone) {
    const a = angleFor(zone, initial);
    const b = finishAngle(zone);
    $(".dial").setAttribute("viewBox", zone === "TVD" ? "-180 -314 490 605" : "-310 -317 620 360");
    $("#face").setAttribute("d", arc(a, b) + "L0 0Z");
    $("#rail").setAttribute("d", arc(a, b));
    for (const group of ["#ticks", "#numbers", "#scale"]) $(group).replaceChildren();
    for (let n = 0; n <= 33; n++) {
      const angle = a + 5 * n;
      const fullHour = angle % 30 === 0;
      draw("#ticks", "path", {
        d: fullHour ? "M0 -229v15" : "M0 -229v7",
        transform: "rotate(" + angle + ")",
        stroke: fullHour ? "#efefed" : "#939393",
        "stroke-width": fullHour ? 4 : 1.8, "stroke-linecap": "round"
      });
      if (fullHour) {
        const [x, y] = point(angle, 187);
        draw("#numbers", "text", {x, y: y + 12}, pad((24 + angle / 30) % 24));
      }
    }
    for (let value = 0; value <= initial; value++) {
      const angle = angleFor(zone, value);
      const major = value % 15 === 0 || value === initial;
      draw("#ticks", "path", {
        d: major ? "M0 -257v-9" : "M0 -257v-4",
        transform: "rotate(" + angle + ")",
        stroke: major ? "#ddd" : "#646464", "stroke-width": major ? 2 : 1.4
      });
      if (major) {
        const [x, y] = point(angle, 289);
        draw("#scale", "text", {x, y: y + 6}, value + "%");
      }
    }
  }
  function hand(target, percent) {
    const angle = angleFor(zone, target);
    $("#hour").setAttribute("transform", "rotate(" + angle + ")");
    $("#arc").setAttribute("d", target ? arc(angle, finishAngle(zone)) : "");
    $("#badge").setAttribute("transform", "translate(" + point(angle, 110).join(" ") + ")");
    $("#reading").textContent = percent + "%";
  }
  let zone = "MSK";
  let timeout;
  function tick() {
    const ms = Date.now();
    const {clock, fraction, target, percent} = state(ms);
    hand(target, percent);
    $("#left").textContent = clock;
    $("#now").textContent = local(ms, zone);
    $("#percent").textContent = percent;
    $("#fill").style.transform = "scaleX(" + target / 100 + ")";
    $(".track").setAttribute("aria-valuenow", target.toFixed(4));
    $(".track").setAttribute("aria-valuetext", percent + "% remaining");
    $("#timer-label").textContent = ms < start ? "Waiting to start" : fraction ? "Time left" : "Time's up";
    $("#meme").textContent = fraction ? "LET HIM COOK!" : "WE COOKED!";
    clearTimeout(timeout);
    timeout = setTimeout(tick, 1010 - Date.now() % 1000);
  }
  function display(next) {
    zone = next === "TVD" ? "TVD" : "MSK";
    dial(zone);
    buttons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.zone === zone)));
    $("#start").textContent = local(start, zone).slice(0, 5);
    $("#end").textContent = local(end, zone).slice(0, 5);
    tick();
  }
  buttons.forEach(button => button.addEventListener("click", () => {
    display(button.dataset.zone);
    try { localStorage.setItem("swarm-clock.zone", zone); } catch {}
  }));
  try { zone = localStorage.getItem("swarm-clock.zone"); } catch {}
  display(zone);
  document.addEventListener("visibilitychange", tick);
  window.addEventListener("pageshow", tick);
}
