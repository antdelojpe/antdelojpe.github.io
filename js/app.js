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

  function cmdBlock(cmd) {
    const raw = cmd.lines.map((l) => l.c).join("\n");
    const body = cmd.lines.map((l) =>
      `<span class="p">$ </span>${esc(l.c)}${l.o ? `\n<span class="c">${esc(l.o)}</span>` : ""}`).join("\n");
    return `<div class="cmd"><div class="cmd-bar"><span>terminal</span>
      <button class="copy" data-copy="${esc(raw)}">Copiar</button></div><pre>${body}</pre></div>`;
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
    main.innerHTML = `
      <div class="step-head"><span>PASSO ${i} / ${total}</span><span class="kind">${esc(s.kind)}</span></div>
      <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${i}"><i style="width:${(i / total) * 100}%"></i></div>
      <h1>${esc(s.title)}</h1>
      <div class="body">${s.body}</div>
      ${s.svg ? `<div class="diagram">${s.svg}</div>` : ""}
      ${s.key ? `<div class="key"><b>IDEIA-CHAVE</b>${esc(s.key)}</div>` : ""}
      ${s.cmd ? cmdBlock(s.cmd) : ""}
      <div class="nav">
        <a class="btn" href="${base}${i - 1}" aria-disabled="${i === 1}">← Anterior</a>
        ${i < total
          ? `<a class="btn primary" href="${base}${i + 1}">Próximo →</a>`
          : `<a class="btn primary" href="#${trackId}">Concluir ✓</a>`}
      </div>
      <div class="dots">${tp.steps.map((_, k) => `<a href="${base}${k + 1}" aria-label="Ir ao passo ${k + 1}" class="${k + 1 === i ? "on" : seen.includes(k + 1) ? "seen" : ""}"></a>`).join("")}</div>`;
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
    const b = e.target.closest(".copy");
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
