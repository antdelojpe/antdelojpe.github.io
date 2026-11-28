(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const main = $("#main"), side = $("#side");
  const KEY = "trilhas:v1";

  /* Progresso salvo no navegador (opcional: funciona sem) */
  const store = {
    read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } },
    write(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* ignora */ } }
  };
  function markSeen(track, topic, i) {
    const s = store.read(); const k = track + "/" + topic;
    s[k] = Array.from(new Set([...(s[k] || []), i])); store.write(s);
  }
  const seenOf = (track, topic) => store.read()[track + "/" + topic] || [];

  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const topicsOf = (t) => TOPICS[t] || [];

  /* Barra lateral */
  function renderSide(route) {
    let h = "<h2>Trilhas</h2>";
    TRACKS.forEach((t) => {
      const cls = "trk" + (t.ready ? "" : " soon") + (route.track === t.id ? " active" : "");
      h += t.ready
        ? `<a class="${cls}" href="#${t.id}">${t.n}. ${esc(t.title)}<small>${esc(t.desc)}</small></a>`
        : `<span class="${cls}">${t.n}. ${esc(t.title)}<small>em breve</small></span>`;
    });
    if (route.track && topicsOf(route.track).length) {
      h += "<h2>Tópicos</h2>";
      topicsOf(route.track).forEach((tp) => {
        const done = tp.ready && seenOf(route.track, tp.id).length >= tp.steps.length;
        const cls = "topic" + (tp.ready ? " ready" : "") + (route.topic === tp.id ? " current" : "") + (done ? " done" : "");
        const tag = done ? "✓" : tp.ready ? "" : "em breve";
        h += tp.ready
          ? `<a class="${cls}" href="#${route.track}/${tp.id}/1">${esc(tp.title)}<span class="tag">${tag}</span></a>`
          : `<span class="${cls}">${esc(tp.title)}<span class="tag">${tag}</span></span>`;
      });
    }
    side.innerHTML = h;
  }

  /* Telas */
  function home() {
    main.innerHTML = `
      <div class="eyebrow">Estudo em público</div>
      <h1>Trilhas de engenharia de plataforma, confiabilidade e IA</h1>
      <p class="lead">Lições curtas, uma ideia por passo, com diagramas e comandos para copiar. A ordem das trilhas segue uma sequência lógica: da infraestrutura até a IA. O conteúdo cresce aos poucos.</p>
      <div class="cards">${TRACKS.map((t) => t.ready
        ? `<a class="card ready" href="#${t.id}"><div class="n">TRILHA ${t.n}</div><h3>${esc(t.title)}</h3><p>${esc(t.desc)}</p><span class="badge ok">disponível</span></a>`
        : `<div class="card soon"><div class="n">TRILHA ${t.n}</div><h3>${esc(t.title)}</h3><p>${esc(t.desc)}</p><span class="badge">em breve</span></div>`).join("")}</div>`;
  }

  function track(id) {
    const t = TRACKS.find((x) => x.id === id);
    if (!t || !t.ready) return home();
    const list = topicsOf(id);
    main.innerHTML = `
      <div class="eyebrow">Trilha ${t.n}</div>
      <h1>${esc(t.title)}</h1>
      <p class="lead">${esc(t.desc)}. Cada tópico é uma lição em passos. Os próximos entram aos poucos.</p>
      <div class="cards">${list.map((tp) => tp.ready
        ? `<a class="card ready" href="#${id}/${tp.id}/1"><h3>${esc(tp.title)}</h3><p>${tp.steps.length} passos</p><span class="badge ok">disponível</span></a>`
        : `<div class="card soon"><h3>${esc(tp.title)}</h3><span class="badge">em breve</span></div>`).join("")}</div>`;
  }

  function cmdBlock(cmd, canRun) {
    const raw = cmd.lines.map((l) => l.c).join("\n");
    const body = cmd.lines.map((l) =>
      `<span class="p">$ </span>${esc(l.c)}${l.o ? `\n<span class="c">${esc(l.o)}</span>` : ""}`).join("\n");
    const run = canRun && !cmd.norun ? `<button class="copy run" data-run="${esc(raw)}">Executar ▶</button>` : "";
    return `<div class="cmd"><div class="cmd-bar"><span>exemplo</span><span class="acts">${run}
      <button class="copy" data-copy="${esc(raw)}">Copiar</button></span></div><pre>${body}</pre></div>`;
  }

  /* ---------- Terminal simulado e desafios ---------- */
  let SH = window.Shell.create();
  const chKey = (t, tp) => t + "/" + tp;
  const chDone = (t, tp) => store.read()[chKey(t, tp) + "#c"] || [];

  function termHTML() {
    return `<section class="term" aria-label="Terminal simulado">
      <div class="term-bar"><span>● terminal simulado · Linux</span><button class="copy" id="termReset">Reiniciar</button></div>
      <div class="term-out" id="termOut" role="log" aria-live="polite"></div>
      <form class="term-in" id="termForm" autocomplete="off"><label class="p" id="termPrompt" for="termIn"></label>
        <input id="termIn" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Digite um comando"></form>
      <p class="term-note">Simulação para estudo, não é um Linux real. Digite <code>help</code> para ver os comandos. Setas repetem comandos e Tab completa.</p>
    </section>`;
  }
  function challengeHTML(ch, done) {
    return `<div class="challenge${done ? " ok" : ""}" id="chal">
      <div class="ch-head"><b>DESAFIO</b><span id="chStatus">${done ? "✓ concluído" : "tente no terminal abaixo"}</span></div>
      <p>${esc(ch.prompt)}</p>
      <button class="copy" id="chHint" type="button">Ver dica</button>
      <p class="hint" id="chHintText" hidden>${esc(ch.hint)}</p></div>`;
  }

  function bindTerm(trackId, topicId, ch) {
    const out = $("#termOut"), input = $("#termIn"), prompt = $("#termPrompt");
    if (!out || !input) return;
    const setPrompt = () => { prompt.textContent = SH.prompt(); };
    const addLine = (c) => {
      const d = document.createElement("div");
      d.className = "l t-" + c.t; d.textContent = c.s.replace(/\n$/, "");
      out.appendChild(d);
    };
    const redraw = () => { out.textContent = ""; SH.transcript.forEach(addLine); out.scrollTop = out.scrollHeight; setPrompt(); };
    const history = { i: 0 };

    function evaluate() {
      if (!ch) return;
      let ok = false;
      try { ok = !!ch.check(SH); } catch (e) { ok = false; }
      if (!ok) return;
      const s = store.read(), k = chKey(trackId, topicId) + "#c", step = Number($("#chal").dataset.step);
      s[k] = Array.from(new Set([...(s[k] || []), step])); store.write(s);
      $("#chal").classList.add("ok"); $("#chStatus").textContent = "✓ concluído";
    }
    function exec(line) {
      const before = SH.transcript.length;
      SH.run(line);
      if (SH.transcript.length <= before) redraw();
      else SH.transcript.slice(before).forEach(addLine);
      out.scrollTop = out.scrollHeight; setPrompt(); history.i = SH.history.length;
      evaluate();
    }
    redraw(); history.i = SH.history.length;

    $("#termForm").addEventListener("submit", (e) => { e.preventDefault(); const v = input.value; input.value = ""; exec(v); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp") { e.preventDefault(); if (history.i > 0) input.value = SH.history[--history.i] || ""; }
      else if (e.key === "ArrowDown") { e.preventDefault(); history.i = Math.min(history.i + 1, SH.history.length); input.value = SH.history[history.i] || ""; }
      else if (e.key === "Tab") {
        e.preventDefault();
        const r = SH.complete(input.value);
        if (!r) return;
        input.value = r.value;
        if (r.list) addLine({ t: "note", s: r.list.join("  ") });
      } else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); SH.transcript.length = 0; redraw(); }
      else if (e.key === "c" && e.ctrlKey) { e.preventDefault(); SH.transcript.push({ t: "cmd", s: SH.prompt() + input.value + "^C" }); input.value = ""; redraw(); }
    });
    out.addEventListener("click", () => { if (!getSelection().toString()) input.focus(); });
    $("#termReset").addEventListener("click", () => { SH = window.Shell.create(); redraw(); history.i = 0; input.focus(); });
    const hb = $("#chHint");
    if (hb) hb.addEventListener("click", () => { const h = $("#chHintText"); h.hidden = !h.hidden; hb.textContent = h.hidden ? "Ver dica" : "Esconder dica"; });

    window.__runInTerm = (lines) => lines.forEach((l) => { if (l.trim()) exec(l); });
  }

  function lesson(trackId, topicId, n) {
    const tp = topicsOf(trackId).find((x) => x.id === topicId);
    if (!tp || !tp.ready) return track(trackId);
    const total = tp.steps.length;
    const i = Math.min(Math.max(parseInt(n, 10) || 1, 1), total);
    const s = tp.steps[i - 1];
    markSeen(trackId, topicId, i);
    const seen = seenOf(trackId, topicId);
    const base = `#${trackId}/${topicId}/`;
    const chal = (typeof CHALLENGES !== "undefined" && CHALLENGES[trackId + "/" + topicId] || [])[i - 1];
    main.innerHTML = `
      <div class="step-head"><span>PASSO ${i} / ${total}</span><span class="kind">${esc(s.kind)}</span></div>
      <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${i}"><i style="width:${(i / total) * 100}%"></i></div>
      <h1>${esc(s.title)}</h1>
      <div class="body">${s.body}</div>
      ${s.svg ? `<div class="diagram">${s.svg}</div>` : ""}
      ${s.key ? `<div class="key"><b>IDEIA-CHAVE</b>${esc(s.key)}</div>` : ""}
      ${s.cmd ? cmdBlock(s.cmd, !!tp.terminal) : ""}
      ${tp.terminal ? (chal ? challengeHTML(chal, chDone(trackId, topicId).includes(i)) : "") + termHTML() : ""}
      <div class="nav">
        <a class="btn" href="${base}${i - 1}" aria-disabled="${i === 1}">← Anterior</a>
        ${i < total
          ? `<a class="btn primary" href="${base}${i + 1}">Próximo →</a>`
          : `<a class="btn primary" href="#${trackId}">Concluir ✓</a>`}
      </div>
      <div class="dots">${tp.steps.map((_, k) => `<a href="${base}${k + 1}" aria-label="Ir ao passo ${k + 1}" class="${k + 1 === i ? "on" : seen.includes(k + 1) ? "seen" : ""}"></a>`).join("")}</div>`;
    if (tp.terminal) {
      const c = $("#chal"); if (c) c.dataset.step = String(i);
      bindTerm(trackId, topicId, chal);
    }
  }

  /* Rotas: #  |  #trilha  |  #trilha/topico/passo */
  function route() {
    const [t, tp, n] = location.hash.replace(/^#/, "").split("/");
    renderSide({ track: t, topic: tp });
    if (t && tp) lesson(t, tp, n); else if (t) track(t); else home();
    side.classList.remove("open"); $("#menuBtn").setAttribute("aria-expanded", "false");
    window.scrollTo(0, 0); main.focus({ preventScroll: true });
    document.title = (t && TRACKS.find((x) => x.id === t) ? TRACKS.find((x) => x.id === t).title + " · " : "") + "Trilhas · antdelojpe";
  }

  /* Eventos */
  document.addEventListener("click", (e) => {
    const r = e.target.closest("[data-run]");
    if (r && window.__runInTerm) {
      window.__runInTerm(r.getAttribute("data-run").split("\n"));
      const t = $("#termIn"); if (t) { t.scrollIntoView({ block: "center" }); t.focus({ preventScroll: true }); }
      return;
    }
    const b = e.target.closest(".copy[data-copy]");
    if (!b) return;
    const done = () => { b.textContent = "Copiado ✓"; setTimeout(() => (b.textContent = "Copiar"), 1500); };
    const text = b.getAttribute("data-copy");
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => (b.textContent = "Selecione e copie"));
    else b.textContent = "Selecione e copie";
  });
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input,textarea,button") || e.metaKey || e.ctrlKey || e.altKey) return;
    const nav = [...document.querySelectorAll(".nav .btn")];
    if (e.key === "ArrowRight" && nav[1]) nav[1].click();
    if (e.key === "ArrowLeft" && nav[0] && nav[0].getAttribute("aria-disabled") !== "true") nav[0].click();
  });
  $("#menuBtn").addEventListener("click", () => {
    const open = side.classList.toggle("open");
    $("#menuBtn").setAttribute("aria-expanded", String(open));
  });
  window.addEventListener("hashchange", route);
  route();
})();
