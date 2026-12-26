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
  for (let n = 0; n < 60; n++) {
    const major = n % 5 === 0;
    draw("#ticks", "path", {
      d: major ? "M0 -227v15" : "M0 -227v7",
      transform: "rotate(" + n * 6 + ")",
      stroke: major ? "#efefed" : "#939393",
      "stroke-width": major ? 4 : 1.8, "stroke-linecap": "round"
    });
    if (major) {
      const [x, y] = point(n * 6, 182);
      draw("#numbers", "text", {x, y: y + 13}, n / 5 || 12);
    }
  }
  const hourAngle = (ms, zone) => (ms / 120000 + (zone === "TVD" ? 150 : 90)) % 360;
  function hands(ms, fraction) {
    const seconds = Math.floor(ms / 1000);
    $("#hour").setAttribute("transform", "rotate(" + hourAngle(ms, zone) + ")");
    $("#minute").setAttribute("transform", "rotate(" + (seconds % 3600) / 10 + ")");
    $("#second").setAttribute("transform", "rotate(" + seconds % 60 * 6 + ")");
    const endAngle = hourAngle(end, zone);
    const [x, y] = point(endAngle - fraction * (end - start) / 120000, 246);
    $("#arc").setAttribute("d", fraction ? "M" + x + " " + y + "A246 246 0 0 1 " + point(endAngle, 246).join(" ") : "");
    $("#cursor").setAttribute("cx", x);
    $("#cursor").setAttribute("cy", y);
    $("#cursor").style.display = fraction ? "" : "none";
  }
  let zone = "MSK";
  let timeout;
  function tick() {
    const ms = Date.now();
    const {clock, fraction, target, percent} = state(ms);
    hands(ms, fraction);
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
