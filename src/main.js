import { stops, chapters, forks, route } from "./story.js";
import { createWorld } from "./world.js";
import { finish, preview, prepare } from "./finale.js";

const $ = (id) => document.getElementById(id);

let a,
  b,
  ids = route(),
  pos = 0,
  target = 0,
  current = "",
  last = performance.now(),
  time = 0,
  reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

let draw,
  ending = false,
  arrival = 0,
  selected = -1;

try {
  draw = createWorld($("space"));
} catch (e) {
  console.error(e);
  $("space").style.background =
    "url(assets/moon_lroc_color_2k.jpg) center/cover";
  $("space").style.opacity = 0.25;
}

const dialog = $("index");

function motion() {
  $("motion").textContent = "Reduced motion " + (reduced ? "on" : "off");
}

motion();

$("motion").onclick = () => {
  reduced = !reduced;
  motion();
};

function showMenu() {
  const nav = dialog.querySelector("nav");
  const pics = [
    "earth_atmos_2048",
    "moon_lroc_color_2k",
    "mars",
    "saturn",
    "pluto",
    "galaxy",
  ];

  chapters.forEach((name, k) => {
    const btn = nav.children[k] || document.createElement("button"),
      j = ids.findIndex((key) => stops[key][0] === k + 1);

    const here = stops[current]?.[0] === k + 1;
    btn.setAttribute("aria-current", here);

    if (!btn.firstChild)
      btn.innerHTML =
        '<i style="background-image:url(assets/' +
        pics[k] +
        (k === 5 ? ".png" : ".jpg") +
        ')"></i><span><small>0' +
        (k + 1) +
        "  /  " +
        (here
          ? "HERE"
          : j < 0
            ? "CHOOSE A ROUTE FIRST"
            : k === 1 || k === 4
              ? "ROUTE CHOICE"
              : "EXPLORE") +
        "</small>" +
        name +
        "</span>";

    btn.querySelector("small").textContent =
      "0" +
      (k + 1) +
      " / " +
      (here
        ? "HERE"
        : j < 0
          ? "CHOOSE A ROUTE FIRST"
          : k === 1 || k === 4
            ? "ROUTE CHOICE"
            : "EXPLORE");

    btn.disabled = j < 0;

    btn.onclick = () => {
      dialog.close();
      go(j);
    };

    if (!btn.parentNode) nav.append(btn);
  });

  dialog.showModal();
}

$("menu").onclick = $("map").onclick = showMenu;

$("close").onclick = () => dialog.close();

dialog.onclick = (e) => {
  if (e.target === dialog && e.clientX < dialog.getBoundingClientRect().left)
    dialog.close();
};

function go(n) {
  if (extra || lead) {
    extra = lead = 0;
    preview(0);
  }

  target = Math.max(0, Math.min(n, ids.length - 1));

  if (reduced) pos = target;
}

function finale() {
  ending = true;

  finish(
    reduced,
    () => {
      draw?.reset();
      extra = 0;
      a = b = undefined;
      current = "";
      ids = route();
      pos = target = time = arrival = 0;
      ending = false;
      selected = -1;
      $("map").focus({ preventScroll: true });
    },
    lead,
  );

  lead = 0;
}

function step(dir) {
  if (ending) return;

  if (dir > 0 && current === "end" && pos === 11) return finale();

  go(
    dir > 0
      ? Math.floor(target + 0.00001) + 1
      : Math.ceil(target - 0.00001) - 1,
  );
}

$("next").onclick = () => step(1);
$("prev").onclick = () => step(-1);

$("scroll").onclick = () => {
  if (forks[current] && !$("choices").hidden) $("choices").firstChild?.focus();
  else step(1);
};

let previous = 0,
  lock = 0,
  extra = 0,
  lead = 0;

function scroll(delta, touch = false) {
  if (ending || dialog.open || !delta) return;

  let now = performance.now(),
    gap = now - previous;

  previous = now;

  if (pos === 11 && (delta > 0 || extra > 0)) {
    if (now - arrival > 220) {
      if (reduced) return finale();

      const elapsed = gap > 220 ? 60 : Math.min(160, gap);

      extra = Math.min(1000, Math.max(0, extra + Math.sign(delta) * elapsed));

      if (delta < 0 && extra < 65) extra = 0;
    }

    return;
  }

  extra = 0;

  if (reduced) {
    if (now > lock) {
      step(Math.sign(delta));
      lock = now + 450;
    }

    return;
  }

  // Wheel cadence caps high-resolution trackpads and bursty mouse wheels.
  const cap = Math.min(140, gap > 250 ? 86 : gap) / 3000;

  const amount = touch
    ? Math.abs(delta) / (innerHeight * 1.65)
    : Math.min(cap, Math.abs(delta) / 1900);

  const deltaStops =
    target < 2 ? 2 : target < 4 ? 1 : target < 6 ? 2 : target < 9 ? 2.6 : 1;

  let nextTarget = target + Math.sign(delta) * amount * deltaStops;

  if (delta < 0) {
    if (b && target > 9 && nextTarget < 9) nextTarget = 9;
    if (a && target > 2 && nextTarget < 2) nextTarget = 2;
  }

  go(nextTarget);
}

addEventListener(
  "wheel",
  (e) => {
    if (!dialog.open && !e.ctrlKey) {
      e.preventDefault();
      scroll(e.deltaY * (e.deltaMode ? 32 : 1));
    }
  },
  { passive: false },
);

let y;

addEventListener("touchstart", (e) => (y = e.touches[0].clientY));

addEventListener("touchmove", (e) => {
  let n = e.touches[0].clientY;
  scroll(y - n, true);
  y = n;
});

addEventListener("keydown", (e) => {
  if (dialog.open || ending || e.altKey || e.ctrlKey || e.metaKey) return;

  if (["ArrowDown", "ArrowRight", "PageDown"].includes(e.key)) step(1);
  if (["ArrowUp", "ArrowLeft", "PageUp"].includes(e.key)) step(-1);
  if (e.key === "Home") go(0);
  if (e.key === "End") go(ids.length - 1);
});

function show(key) {
  current = key; if(key==="end" && draw) prepare();

  let [chapter, year, title, copy, label] = stops[key],
    options = forks[key];

  $("count").textContent = "0" + chapter;

  $("bars").innerHTML = chapters
    .map((_, i) => '<i class="' + (i < chapter ? "lit" : "") + '"></i>')
    .join("");

  $("chapter").textContent = "Stage 0" + chapter;
  $("year").textContent = year;
  $("title").textContent = title;
  $("copy").textContent = copy;
  $("object").textContent = label || "";
  $("tag").style.visibility = label ? "visible" : "hidden";
  $("position").textContent = chapters[chapter - 1];

  $("hint").textContent = options
    ? "Choose a path"
    : key === "end"
      ? "Enter wormhole"
      : "Scroll to explore";

  document.body.classList.toggle("fork", !!options);

  const choices = $("choices");
  choices.replaceChildren();

  options?.forEach(([title, id], j) => {
    let button = document.createElement("button"),
      [craft, mission] = title.split(" • ");

    button.innerHTML =
      "<b>0" +
      (j + 1) +
      "</b><span>" +
      craft +
      "<small>" +
      mission +
      "</small></span>";

    button.dataset.route=id;button.onclick = () => {
      if (key === "moon") {
        a = id;
        b = null;
      } else b = id;

      selected = j;
      ids = route(a, b);
      choices.hidden = true;

      $("copy").textContent = craft + " selected. Scroll to continue.";

      go(ids.indexOf(key) + (reduced ? 1 : 0.075));
    };

    choices.append(button);
  });
}

function frame(now) {
  const dt = Math.min(0.12, (now - last) / 1000);

  last = now;

  requestAnimationFrame(frame);

  if (ending || dialog.open) return;

  if (extra || lead) {
    lead += (extra / 1000 - lead) * (1 - Math.exp(-dt * 16));

    if (!extra && lead < 0.001) lead = 0;
    if (extra === 1000 && lead > 0.966) return finale();

    preview(lead);
  }

  if (!reduced) time += dt;

  const before = pos;

  pos += (target - pos) * (1 - Math.exp(-dt * 10));

  if (Math.abs(target - pos) < 0.00015) pos = target;

  if (pos === 11 && before !== 11) arrival = now;

  if ((a && target <= 2 && pos <= 2) || (b && target <= 9 && pos <= 9)) {
    if (pos <= 2) {
      a = null;
      b = null;
    } else b = null;

    ids = route(a, b);
    selected = -1;
    current = "";
  }

  let i = Math.round(pos),
    key = ids[i];

  if (current !== key) show(key);

  let gate = !!forks[key] && i === ids.length - 1;

  if (!gate && forks[key] && $("copy").dataset.pick !== ids[i + 1])
    $("copy").textContent =
      stops[ids[i + 1]][4] +
      " selected. Scroll forward to continue or back to change route.";

  $("copy").dataset.pick = !gate && forks[key] ? ids[i + 1] : "";

  $("choices").hidden = !gate || pos < i - 0.25;
  $("choices").inert = false;

  $("prev").disabled = target === 0;
  $("next").disabled = gate && target === i;

  const opacity =
    1 - Math.min(1, Math.max(0, (Math.abs(pos - i) - 0.06) / 0.27)) ** 1.5;

  if (key === "bennu")
    $("object").textContent = pos >= 10.35 ? "Hayabusa2" : "OSIRIS-REx";

  for (let el of ["info", "tag", "choices"]) $(el).style.opacity = opacity;

  $("info").style.transform = "translateY(" + (i - pos) * 44 + "px)";

  $("hint").textContent =
    gate && pos === i
      ? "Choose a path"
      : pos === 11
        ? "Enter wormhole"
        : "Scroll to explore";

  const dest = $("destination"),
    next = ids[Math.floor(pos) + 1];

  if (!draw) dest.hidden = true;

  draw?.(ids, pos, time, reduced, $("tag"), dest, $("choices"), selected, lead);
}

requestAnimationFrame(frame);
if(location.hash==="#epilogue")finale();
