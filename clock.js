const start = Date.parse("2026-12-27T16:18:00+03:00");
const end = Date.parse("2026-12-27T16:00:00-08:00");
const initial = 82;
const secondsPerPoint = Math.round((end - start) / 1000 / initial);
const pad = value => String(value).padStart(2, "0");
const localDate = (ms, zone) => new Date(ms + (zone === "TVD" ? 5 : 3) * 3600000);
const local = (ms, zone) => localDate(ms, zone).toISOString().slice(11, 19);

function state(ms) {
  const left = Math.max(0, end - ms);
  const sec = Math.ceil(left / 1000);
  const clock = [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60].map(pad).join(":");
  const fraction = Math.min(1, left / (end - start));
  const target = initial * fraction;
  const percent = left === 0 ? "0" : target < 0.05 ? "<0.1" : target.toFixed(1);
  return {clock, fraction, target, percent};
}

const sweep = (end - start) / 120000;
const finishAngle = zone => zone === "TVD" ? 150 : 90;
const angleFor = (zone, target) => finishAngle(zone) - sweep * target / initial;

const codeTokens = 6473;
const fmt = value => value.toLocaleString("en-US");
function factSeconds(ms) {
  return Math.max(0, Math.floor((end - Math.max(ms, start)) / 1000));
}
const facts = [
  () => "5 hours at 50 tokens/s = *900,000 tokens*. That’s *" + Math.floor(900000 / codeTokens) + " copies* of this site’s code.",
  () => "With 1 million tokens, chat could spam *200,000 lines* of “LET HIM COOK!” Mods, slow mode.",
  ms => {
    const builds = Math.floor(factSeconds(ms) / 600);
    return "At 10 minutes per build, you’ve got *" + builds + (builds === 1 ? " build" : " builds") + " left*. Surely the next one works.";
  },
  () => "Run 8 agents for 5 hours and get *40 agent-hours*. All eight changed the same button.",
  ms => "At 50 tokens/s, chat could still type *" + fmt(Math.floor(50 * factSeconds(ms) / 4)) + "* lines of “xqcL” before time’s up.",
  () => "At this pace, the target drops *1 percentage point* about every *" + Math.floor(secondsPerPoint / 60) + " min " + secondsPerPoint % 60 + " sec*. No pressure, chat.",
  () => "Give 1,000 NPCs 1,000 tokens each. That’s *1 million tokens* and still no useful directions.",
  ms => {
    const copies = Math.floor(50 * factSeconds(ms) / codeTokens);
    return "At 50 tokens/s, there’s time for *" + copies + (copies === 1 ? " more copy" : " more copies") + "* of this clock. We only need one.";
  },
  () => "In 5 hours you could ship *60* five-minute “quick fixes”. The last one fixes the first one.",
  () => "At 50 tokens/s for 5 hours, chat can ask “CHAT, IS THIS REAL?” *150,000 times*."
];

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
  function arc(from, to) {
    const largeArc = to - from > 180 ? 1 : 0;
    return "M" + point(from, 246).join(" ") + "A246 246 0 " + largeArc + " 1 " + point(to, 246).join(" ");
  }
  function dial(zone) {
    const a = angleFor(zone, initial);
    const b = finishAngle(zone);
    $("#face").setAttribute("d", arc(a, b) + "L0 0Z");
    $("#rail").setAttribute("d", arc(a, b));
    for (const group of ["#ticks", "#numbers", "#scale"]) $(group).replaceChildren();
    // Align the dial to ten-minute marks even when the session starts between ticks.
    for (let angle = Math.ceil(a / 5) * 5; angle <= b; angle += 5) {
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
  let factIndex = 0;
  let lastFact;
  function showFact(ms) {
    const fact = facts[factIndex](ms);
    if (lastFact === fact) return;
    lastFact = fact;
    $("#fact").replaceChildren(...fact.split("*").map((part, i) => {
      if (i % 2 === 0) return document.createTextNode(part);
      const emphasis = document.createElement("b");
      emphasis.textContent = part;
      return emphasis;
    }));
  }
  $("#code-count").textContent = fmt(codeTokens);
  $("#roll").addEventListener("click", () => {
    factIndex = (factIndex + 1) % facts.length;
    showFact(Date.now());
  });
  function tick() {
    const ms = Date.now();
    showFact(ms);
    const {clock, fraction, target, percent} = state(ms);
    hand(target, percent);
    $("#left").textContent = clock;
    $("#now").textContent = local(ms, zone);
    $("#percent").textContent = percent;
    $("#fill").style.transform = "scaleX(" + target / 100 + ")";
    $(".track").setAttribute("aria-valuenow", target.toFixed(4));
    $(".track").setAttribute("aria-valuetext", percent + "% remaining");
    $("#target-name").textContent = ms < start ? "Start target" : "Token target";
    $("#timer-label").textContent = fraction ? "Time left" : "Time's up";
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
    const date = localDate(end, zone).toLocaleDateString("en-GB", {
      day: "numeric", month: "short", timeZone: "UTC"
    });
    $("#deadline").dateTime = new Date(end).toISOString();
    $("#deadline").textContent = date + " · " + $("#end").textContent + " " + zone;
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
