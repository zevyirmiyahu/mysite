"use strict";
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const menu = $(".menu"),
  links = $("#links");
const dialog = $("dialog"),
  panel = $("#panel");
const icon = (id) => '<svg aria-hidden="true" class="ico"><use href="#' + id + '"/></svg>';
function toggleNav(open) {
  links.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
}
menu.addEventListener("click", () => toggleNav(!links.classList.contains("open")));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && links.classList.contains("open")) {
    toggleNav(false);
    menu.focus();
  }
});
document.addEventListener("click", (e) => {
  if (!e.target.closest(".menu")) toggleNav(false);
  const opener = e.target.closest("[data-popup]");
  if (opener) openPanel(opener.dataset.popup);
});
document.addEventListener("focusin", (e) => {
  if (!e.target.closest(".bar")) toggleNav(false);
});
dialog.addEventListener("click", (event) => {
  if (event.target !== dialog) return;
  const b = dialog.getBoundingClientRect();
  if (
    event.clientX < b.left ||
    event.clientX > b.right ||
    event.clientY < b.top ||
    event.clientY > b.bottom
  )
    dialog.close();
});
const heading = (topic, title) =>
  '<div class="small">' + topic + '</div><h2 id="panel-title">' + title + "</h2>";
function openPanel(id) {
  panel.replaceChildren();
  if (id === "connect") {
    panel.innerHTML =
      heading("Get in touch", "Let’s talk.") +
      "<p>For work, teaching, or questions about my books, send me a message on LinkedIn.</p>" +
      '<div class="contact-grid"><a href="https://www.linkedin.com/in/zevyirmiyahu/">' +
      icon("linkedin") +
      "LinkedIn<small>Send a message</small></a>" +
      '<a href="https://github.com/zevyirmiyahu">' +
      icon("github") +
      "GitHub<small>Browse my code</small></a>" +
      '<a href="https://www.instagram.com/electricspacebox/">' +
      icon("instagram") +
      "Instagram<small>@electricspacebox</small></a></div>";
  } else if (id === "brew") openCoffee();
  else if (id === "game") openGame();
  else if (id === "surface") openGraph();
  else openBook(id);
  if (!dialog.open) dialog.showModal();
  else $(".exit").focus({ preventScroll: true });
  dialog.scrollTop = 0;
}
function range(id, name, min, max, step, value) {
  return (
    '<label for="' +
    id +
    '"><span class="row"><span>' +
    name +
    '</span><output for="' +
    id +
    '"></output></span><input type="range" id="' +
    id +
    '" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" value="' +
    value +
    '"></label>'
  );
}
function openCoffee() {
  panel.innerHTML =
    heading("Off the clock", "Coffee calculator") +
    '<p>Choose your dose of ground coffee and how many grams of water you want for each gram of coffee.</p><div class="controls">' +
    range("grounds", "Coffee", 10, 60, 1, 20) +
    range("ratio", "Coffee to water", 12, 20, 0.5, 16) +
    '</div><output for="grounds ratio" class="big-result"></output><p class="brew-explain">Weigh the water before brewing. The grounds will hold on to some of it.</p>';
  const update = () => {
    const coffee = Number($("#grounds").value),
      ratio = Number($("#ratio").value);
    $('output[for="grounds"]').value = coffee + " g";
    $('output[for="ratio"]').value = "1 ∶ " + ratio;
    $(".big-result").value = coffee * ratio + " g of water";
  };
  $$(".controls input").forEach((el) => el.addEventListener("input", update));
  update();
}

// Orthographic projection of the graph z = x² − y², for x,y in [−1,1].
function drawGraph(svg, degrees, tilt) {
  const a = (degrees * Math.PI) / 180,
    t = (tilt * Math.PI) / 180;
  const c = Math.cos(a),
    s = Math.sin(a),
    u = Math.sin(t),
    v = Math.cos(t);
  function project(x, y) {
    const z = x * x - y * y;
    return [
      (240 + (x * c - y * s) * 143).toFixed(2),
      (150 + (y * c + x * s) * u * 132 - z * v * 82).toFixed(2),
    ];
  }
  let mesh = "",
    accent = "",
    boundary = "";
  const count = 24;
  const steps = 52;
  for (let axis = 0; axis < 2; axis++) {
    for (let i = 0; i <= count; i++) {
      const constant = (2 * i) / count - 1;
      let path = "";
      for (let j = 0; j <= steps; j++) {
        const q = (2 * j) / steps - 1;
        const p = axis ? project(constant, q) : project(q, constant);
        path += (j ? "L" : "M") + p[0] + " " + p[1];
      }
      if (i === 0 || i === count) boundary += path;
      else if (i === count / 2) accent += path;
      else mesh += path;
    }
  }
  const marker = project(0, 0);
  svg.innerHTML =
    '<g fill="none" stroke-linejoin="round" stroke="currentColor">' +
    '<path opacity=".82" stroke-width="1.15" d="' +
    mesh +
    '"/><path stroke-width="2" d="' +
    boundary +
    '"/>' +
    '<path stroke="var(--hot)" stroke-width="2.8" d="' +
    accent +
    '"/></g>' +
    '<circle cx="' +
    marker[0] +
    '" cy="' +
    marker[1] +
    '" r="6" fill="var(--hot)" stroke="var(--paper)" stroke-width="2"/>';
}
function openGraph() {
  panel.innerHTML =
    heading("Interactive math", "Surface Explorer") +
    '<span class="formula">z = x² − y²</span>' +
    '<svg role="img" aria-label="Rotatable saddle with two vertical cross sections through the origin highlighted in yellow" id="graph" viewBox="0 0 480 300"></svg>' +
    '<div class="controls">' +
    range("rotation", "Rotation", -180, 180, 1, -26) +
    range("elevation", "Viewing angle", 0, 32, 1, 24) +
    "</div>" +
    "<p>Follow the yellow curves through the center. Along the x-axis, z = x² rises in both directions. Along the y-axis, z = −y² falls. That makes the origin a <strong>saddle point</strong>.</p>" +
    '<button class="text-link" id="reset">Reset view</button>';
  const graph = $("#graph"),
    angle = $("#rotation"),
    elevation = $("#elevation");
  function paint() {
    $('output[for="rotation"]').value = angle.value + "°";
    $('output[for="elevation"]').value = elevation.value + "°";
    drawGraph(graph, +angle.value, +elevation.value);
  }
  let dragging = null;
  graph.addEventListener("pointerdown", (e) => {
    dragging = { id: e.pointerId, x: e.clientX, value: +angle.value };
    graph.setPointerCapture(e.pointerId);
  });
  graph.addEventListener("pointermove", (e) => {
    if (!dragging || dragging.id !== e.pointerId) return;
    const next = dragging.value + (e.clientX - dragging.x) * 0.85;
    angle.value = ((((Math.round(next) + 180) % 360) + 360) % 360) - 180;
    paint();
  });
  graph.addEventListener("lostpointercapture", () => (dragging = null));
  angle.oninput = paint;
  elevation.oninput = paint;
  $("#reset").onclick = () => {
    angle.value = -26;
    elevation.value = 24;
    paint();
  };
  paint();
}

// The card art is sampled from the original Komorebi Spring contact sheet.
const words = [
  ["しだれ桜", "weeping cherry tree", "しだれざくら"],
  ["屋台", "festival stall", "やたい"],
  ["太鼓", "drum", "たいこ"],
  ["風鈴", "wind chime", "ふうりん"],
  ["石灯籠", "stone lantern", "いしどうろう"],
  ["黒板", "blackboard", "こくばん"],
  ["ランドセル", "school backpack", "ランドセル"],
  ["地球儀", "globe", "ちきゅうぎ"],
  ["ロッカー", "locker", "ロッカー"],
  ["教室", "classroom", "きょうしつ"],
  ["さくらんぼ", "cherries", "さくらんぼ"],
  ["かぼちゃ", "pumpkin", "かぼちゃ"],
  ["みそ汁", "miso soup", "みそしる"],
  ["たこ焼き", "takoyaki", "たこやき"],
  ["かき氷", "shaved ice", "かきごおり"],
];
function shuffle(values) {
  const copy = values.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function choices(target, list, correct, after) {
  const nodes = list.map((value, i) => {
    const b = document.createElement("button");
    b.innerHTML = value;
    b.addEventListener("click", () => {
      nodes.forEach((el, k) => {
        el.disabled = true;
        if (k === correct) el.classList.add("correct");
        if (i === k && k !== correct) el.classList.add("incorrect");
      });
      after(i === correct);
    });
    target.append(b);
    return b;
  });
}
function openGame() {
  const all = words.map((_, i) => i);
  const round = shuffle(all).slice(0, 5);
  let step = 0,
    score = 0;
  function question() {
    const index = round[step];
    const [jp, en, kana] = words[index];
    const options = shuffle([index, ...shuffle(all.filter((i) => i !== index)).slice(0, 2)]);
    const left = ((47 + 272 * (index % 5)) / (1440 - 252)) * 100,
      top = ((197 + 349 * Math.floor(index / 5)) / (1260 - 236)) * 100;
    panel.innerHTML =
      heading("Vocabulary · " + (step + 1) + " of 5", "Japan Town") +
      '<div class="vocab"><div role="img" aria-label="' +
      en +
      '" class="jp-pic" style="background-position:' +
      left +
      "% " +
      top +
      '%"></div>' +
      '<p class="question">Which word means “' +
      en +
      '”?</p><div class="choices"></div></div>' +
      '<p class="feedback" role="status"></p><button class="primary next" hidden></button>';
    const next = $(".next");
    choices(
      $(".choices"),
      options.map((k) => '<span lang="ja">' + words[k][0] + "</span>"),
      options.indexOf(index),
      (won) => {
        if (won) score++;
        $(".feedback").innerHTML =
          (won ? "Correct! " : "The answer is ") +
          '<strong lang="ja">' +
          jp +
          "</strong>" +
          (kana !== jp ? ' <span lang="ja">(' + kana + ")</span>" : "") +
          " · " +
          en +
          ".";
        step++;
        next.textContent = step === 5 ? "See results" : "Next word";
        next.hidden = false;
        next.focus({ preventScroll: true });
        if (next.getBoundingClientRect().bottom > dialog.getBoundingClientRect().bottom)
          next.scrollIntoView({ block: "nearest" });
      },
    );
    next.onclick = () => {
      if (step < 5) {
        question();
        $(".choices button").focus({ preventScroll: true });
      } else {
        panel.innerHTML =
          heading("Japan Town · Vocabulary", score + " out of 5") +
          "<p>" +
          [
            "Keep practicing.",
            "One word down.",
            "You’re getting there.",
            "Three new connections.",
            "Almost a perfect round!",
            "Perfect round!",
          ][score] +
          " Here are the five words from this round.</p>" +
          "<dl>" +
          round
            .map((i) => '<dt lang="ja">' + words[i][0] + "</dt><dd>" + words[i][1] + "</dd>")
            .join("") +
          '</dl><button class="primary replay">Play again</button>';
        $(".replay").onclick = () => {
          openGame();
          $(".choices button").focus({ preventScroll: true });
        };
        $(".replay").focus({ preventScroll: true });
      }
      dialog.scrollTop = 0;
    };
  }
  question();
}
const books = {
  math: {
    title: "Mathematics for Theoretical Physics",
    activity: { id: "surface", icon: "rotate", label: "Open Surface Explorer" },
    subtitle:
      "Volume I builds the mathematics behind physics, from algebra and trigonometry to calculus, vectors, and linear algebra.",
    question: "For f(x, y) = x² − y², what is the gradient at (2, 1)?",
    options: ["(4, 2)", "(4, −2)", "(2, −1)"],
    answer: 1,
    explanation:
      "Take each partial derivative in turn. The gradient is (2x, −2y), which gives (4, −2).",
  },
  japanese: {
    title: "Modern Japanese with Kanji",
    activity: { id: "game", icon: "controller", label: "Play Japan Town" },
    subtitle:
      "JLPT N5 and N4 practice in one volume, with 2,200 questions and eight timed mock exams.",
    question:
      'Which particle marks the destination in “I’m going to school”?<br><span lang="ja">学校（　）行きます。</span>',
    options: ["を", "で", "に"].map((s) => '<span lang="ja">' + s + "</span>"),
    answer: 2,
    explanation:
      '<span lang="ja">学校に行きます。</span> The particle <span lang="ja">に</span> marks the destination of <span lang="ja">行きます</span> (to go).',
  },
  german: {
    title: "Modernes Deutsch",
    subtitle:
      "Band IV focuses on B2 German. One of my favorite things to practice is how a single conjunction changes the order of a sentence.",
    question: "Which sentence has the correct word order in standard written German?",
    options: [
      "Obwohl es regnet, gehen wir spazieren.",
      "Obwohl regnet es, gehen wir spazieren.",
      "Obwohl es regnet, wir gehen spazieren.",
    ].map((s) => '<span lang="de">' + s + "</span>"),
    answer: 0,
    explanation:
      "<em>Obwohl</em> sends <em>regnet</em> to the end of its clause. That whole clause comes first, so the main verb <em>gehen</em> follows the comma.",
  },
};
function openBook(id) {
  const b = books[id];
  panel.innerHTML =
    heading("Global Collection", b.title) +
    '<div class="book-lede"><img alt="" src="art/' +
    id +
    '.png"><p>' +
    b.subtitle +
    "</p></div>" +
    '<div class="quiz"><div class="small">Quick practice</div><p class="question">' +
    b.question +
    "</p>" +
    '<div class="choices"></div><p role="status" class="feedback"></p></div>';
  if (b.activity) {
    const activity = document.createElement("button");
    activity.className = "inline";
    activity.dataset.popup = b.activity.id;
    activity.innerHTML = icon(b.activity.icon) + b.activity.label;
    panel.append(activity);
  }
  choices($(".choices"), b.options, b.answer, (won) => {
    $(".feedback").innerHTML =
      "<strong>" + (won ? "Correct. " : "Take another look. ") + "</strong>" + b.explanation;
    $(".feedback").scrollIntoView({ block: "nearest" });
  });
}

const tech = $(".tech"),
  cup = $(".mocha"),
  study = $(".study");
const examples = {
  postgres:
    "I use PostgreSQL for relational data and SQL queries, including work on applications that moved from MySQL to PostgreSQL.",
  elastic:
    "I use Elasticsearch to index records and build search features backed by data in PostgreSQL.",
  mysql:
    "I’ve used MySQL with Java and Spring Data JPA to store and retrieve records in enterprise applications.",
  redux:
    "I use Redux to manage state shared across React components, including filters and the data they control.",
  jest: "I use Jest and React Testing Library to check what people see and do in an interface, from filling out a form to handling errors.",
  linux: "I use Linux to run services, automate builds, and track down issues in production logs.",
  react:
    "I build web interfaces with React, using hooks and shared state to keep search results, filters, and forms in sync.",
  java: "I use Java for the services behind web applications, with JUnit and Mockito to test how those services behave.",
  git: "I use Git to review small changes with teammates, trace bugs through a project’s history, and manage releases.",
  spring:
    "I build REST APIs with Spring Boot, secure them with Spring Security, and connect them to databases with JPA.",
  docker:
    "I package applications and databases in containers so other developers can reproduce the same environment locally.",
  aws: "I connect Lambda functions to API Gateway and use S3, CloudFront, and CloudWatch to deliver and monitor web applications.",
  javascript:
    "I use JavaScript for interactive tools, including the graph you can rotate and the language quiz on this page.",
  typescript:
    "I use TypeScript to catch mismatches between what a React component expects and what an API returns.",
  node: "I use Node.js to build web services and automate development tasks with scripts.",
};
const technologies = $(".technologies");
const example = $("#examples");
tech.addEventListener("activate", ({ detail: { key } }) => {
  if (!examples[key]) return;
  technologies.querySelector(`input[value="${key}"]`).checked = true;
  example.textContent = examples[key];
});
function focusTechnology() {
  const key = technologies.querySelector("input:checked").value;
  if (tech.classList.contains("ready")) {
    tech.dispatchEvent(new CustomEvent("focus-model", { detail: key }));
  } else {
    example.textContent = examples[key];
  }
}
// Clicking the current choice also brings its logo back after a manual turn.
technologies.addEventListener("click", (event) => {
  if (event.target.matches("input")) focusTechnology();
});
tech.addEventListener("model-ready", focusTechnology, { once: true });
function jump(id) {
  document.getElementById(id).scrollIntoView({
    block: "center",
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
}
study.addEventListener("activate", (e) => {
  const k = e.detail.key;
  if (k === "plant") location.hash = "about";
  else if (k === "lamp") {
    const hint = $(".study figcaption span");
    hint.textContent = e.detail.lamp ? "Lamp on" : "Lamp off";
    clearTimeout(study.timer);
    study.timer = setTimeout(() => (hint.textContent = "Click to explore"), 1700);
  } else if (k) jump({ screen: "work", keyboard: "stack", books: "books", coffee: "coffee" }[k]);
});
$$(".home").forEach(
  (b) => (b.onclick = () => b.closest("figure").dispatchEvent(new Event("orient"))),
);
let sips = 0;
function drink(reset = false) {
  sips = reset || sips === 5 ? 0 : sips + 1;
  const fill = (5 - sips) / 5;
  cup.dispatchEvent(new CustomEvent("drink", { detail: fill }));
  $("#level").textContent = [
    "Full cup",
    "4 sips left",
    "3 sips left",
    "2 sips left",
    "Last sip",
    "Empty cup",
  ][sips];
  $(".meter i").style.transform = "scaleX(" + fill + ")";
  $("#sip").innerHTML =
    icon(sips === 5 ? "repeat" : "cup") + (sips === 5 ? "Refill cup" : "Take a sip");
  $("#refill").disabled = sips === 0;
  $(".mocha figcaption span").textContent = sips === 5 ? "Click to refill" : "Click to sip";
}
cup.addEventListener("activate", () => drink());
cup.addEventListener("model-ready", () =>
  cup.dispatchEvent(new CustomEvent("drink", { detail: 1 - sips / 5 })),
);
$("#sip").onclick = () => drink();
$("#refill").onclick = () => drink(true);
