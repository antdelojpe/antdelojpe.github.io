/* Mini shell simulado: sistema de arquivos virtual, pipes, redirecionamento,
   permissões e alguns comandos. Não é um Linux real: é um ambiente de estudo. */
(function (g) {
  "use strict";
  const USER = "ana", HOST = "lab", HOME = "/home/ana";

  const APP_LOG = [
    "2026-11-28 09:00:01 INFO  servidor iniciado na porta 8080",
    "2026-11-28 09:00:05 INFO  conectado ao banco de dados",
    "2026-11-28 09:01:12 WARN  resposta lenta: 1200ms em /api/pedidos",
    "2026-11-28 09:02:40 ERROR falha ao conectar no cache (timeout)",
    "2026-11-28 09:02:41 INFO  tentando reconectar (1/3)",
    "2026-11-28 09:02:44 INFO  reconectado ao cache",
    "2026-11-28 09:05:10 ERROR pagamento recusado: pedido 1042",
    "2026-11-28 09:07:33 INFO  pedido 1043 criado",
    "2026-11-28 09:09:58 WARN  uso de memória em 82%",
    "2026-11-28 09:12:21 ERROR timeout ao chamar servico-estoque",
    "2026-11-28 09:12:22 INFO  fallback ativado",
    "2026-11-28 09:15:00 INFO  healthcheck ok",
    "2026-11-28 09:18:47 ERROR certificado expira em 7 dias",
    "2026-11-28 09:20:03 INFO  pedido 1044 criado",
    "2026-11-28 09:21:30 INFO  healthcheck ok"
  ].join("\n") + "\n";

  const SYSLOG = [
    "Nov 28 09:00:00 lab systemd[1]: Started nginx.service.",
    "Nov 28 09:00:02 lab kernel: eth0: link up",
    "Nov 28 09:10:14 lab sshd[880]: Accepted publickey for ana",
    "Nov 28 09:25:41 lab CRON[1402]: (ana) CMD (backup.sh)"
  ].join("\n") + "\n";

  const DEPLOY = [
    "#!/usr/bin/env bash",
    "set -euo pipefail",
    'echo "Iniciando deploy do app..."',
    'echo "Build ok"',
    'echo "Deploy concluído com sucesso"'
  ].join("\n") + "\n";

  const D = (c, m, o) => ({ t: "d", c: c || {}, m: m || "rwxr-xr-x", o: o || USER });
  const F = (d, m, o) => ({ t: "f", d: d, m: m || "rw-r--r--", o: o || USER });
  const R = "root";

  function freshFS() {
    return D({
      bin: D({}, null, R),
      etc: D({
        "os-release": F('PRETTY_NAME="Ubuntu 24.04 LTS"\nNAME="Ubuntu"\nVERSION_ID="24.04"\nID=ubuntu\n', null, R),
        hostname: F("lab\n", null, R),
        passwd: F("root:x:0:0:root:/root:/bin/bash\nana:x:1000:1000:Ana:/home/ana:/bin/bash\n", null, R),
        shadow: F("(conteúdo protegido)\n", "rw-r-----", R)
      }, null, R),
      home: D({
        ana: D({
          ".bashrc": F("# ~/.bashrc\nexport PATH=$PATH:~/bin\n"),
          "app.log": F(APP_LOG),
          "deploy.sh": F(DEPLOY),
          "notas.txt": F("Lembrar: revisar o certificado e o uso de memória.\n"),
          projetos: D({
            "README.md": F("# Projeto exemplo\nUm serviço simples de pedidos.\n"),
            "app.py": F('print("olá, mundo")\n')
          })
        })
      }, null, R),
      tmp: D({}, "rwxrwxrwx", R),
      usr: D({ bin: D({}, null, R) }, null, R),
      var: D({ log: D({ syslog: F(SYSLOG, null, R) }, null, R) }, null, R)
    }, null, R);
  }

  const KNOWN_BINS = ["git", "python3", "bash", "ls", "cat", "grep", "nginx", "docker", "kubectl", "terraform"];

  function create() {
    const fs = freshFS();
    const sh = {
      fs, cwd: HOME, code: 0, depth: 0, history: [], transcript: [],
      last: { cmd: "", out: "", err: "", code: 0 },
      env: { HOME, USER, SHELL: "/bin/bash", PATH: "/usr/local/bin:/usr/bin:/bin", PWD: HOME },
      procs: [
        { user: "root", pid: 1, cpu: "0.0", mem: "0.1", cmd: "/sbin/init" },
        { user: "root", pid: 412, cpu: "0.0", mem: "0.3", cmd: "nginx: master process" },
        { user: "www-data", pid: 413, cpu: "0.0", mem: "0.2", cmd: "nginx: worker process" },
        { user: "ana", pid: 987, cpu: "0.0", mem: "0.1", cmd: "-bash" },
        { user: "ana", pid: 1234, cpu: "98.7", mem: "4.2", cmd: "python3 app.py" }
      ]
    };

    /* ---------- caminhos e permissões ---------- */
    const abs = (p) => {
      const base = p && p[0] === "/" ? [] : sh.cwd.split("/").filter(Boolean);
      for (const s of (p || ".").split("/")) {
        if (!s || s === ".") continue;
        if (s === "..") base.pop(); else base.push(s);
      }
      return "/" + base.join("/");
    };
    const node = (path) => {
      let n = fs;
      for (const s of path.split("/").filter(Boolean)) {
        if (!n || n.t !== "d" || !n.c[s]) return null;
        n = n.c[s];
      }
      return n;
    };
    const split = (path) => { const p = path.split("/").filter(Boolean); const name = p.pop(); return { dir: "/" + p.join("/"), name }; };
    const can = (n, bit) => n.m[(n.o === USER ? 0 : 6) + "rwx".indexOf(bit)] === bit;
    const lines = (t) => (t ? t.replace(/\n$/, "").split("\n") : []);
    const res = (out, err, code, note) => ({ out: out || "", err: err || "", code: code || 0, note: note || "" });

    function readFile(p, cmd) {
      const n = node(abs(p));
      if (!n) return { error: `${cmd}: ${p}: No such file or directory\n` };
      if (n.t === "d") return { error: `${cmd}: ${p}: Is a directory\n` };
      if (!can(n, "r")) return { error: `${cmd}: ${p}: Permission denied\n` };
      return { text: n.d };
    }

    function glob(pat) {
      const i = pat.lastIndexOf("/");
      const dpart = i >= 0 ? pat.slice(0, i + 1) : "", npart = pat.slice(i + 1);
      const dn = node(abs(dpart || "."));
      if (!dn || dn.t !== "d") return [pat];
      const re = new RegExp("^" + npart.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$");
      const m = Object.keys(dn.c).sort().filter((n) => re.test(n) && (npart[0] === "." || n[0] !== ".")).map((n) => dpart + n);
      return m.length ? m : [pat];
    }

    /* ---------- tokenizer ---------- */
    function readVar(s, i) {
      if (s[i + 1] === "{") {
        const e = s.indexOf("}", i);
        if (e > 0) return { v: sh.env[s.slice(i + 2, e)] || "", i: e + 1 };
      }
      if (s[i + 1] === "?") return { v: String(sh.code), i: i + 2 };
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(i + 1));
      if (!m) return { v: "$", i: i + 1 };
      return { v: sh.env[m[0]] || "", i: i + 1 + m[0].length };
    }
    function tokenize(s) {
      const toks = []; let cur = "", has = false, q = false, i = 0;
      const push = () => { if (has) { toks.push({ w: cur, q }); } cur = ""; has = false; q = false; };
      while (i < s.length) {
        const ch = s[i];
        if (ch === "'") { i++; while (i < s.length && s[i] !== "'") cur += s[i++]; i++; has = q = true; continue; }
        if (ch === '"') {
          i++; has = q = true;
          while (i < s.length && s[i] !== '"') {
            if (s[i] === "$") { const r = readVar(s, i); cur += r.v; i = r.i; }
            else if (s[i] === "\\" && '"$\\'.includes(s[i + 1])) { cur += s[i + 1]; i += 2; }
            else cur += s[i++];
          }
          i++; continue;
        }
        if (ch === "$") { const r = readVar(s, i); if (r.v !== "") { cur += r.v; has = true; } i = r.i; continue; }
        if (ch === "\\") { cur += s[i + 1] || ""; has = true; i += 2; continue; }
        if (ch === " " || ch === "\t") { push(); i++; continue; }
        if (ch === "|") { push(); if (s[i + 1] === "|") { toks.push({ op: "||" }); i += 2; } else { toks.push({ op: "|" }); i++; } continue; }
        if (ch === "&" && s[i + 1] === "&") { push(); toks.push({ op: "&&" }); i += 2; continue; }
        if (ch === ";") { push(); toks.push({ op: ";" }); i++; continue; }
        if (ch === ">") { push(); if (s[i + 1] === ">") { toks.push({ op: ">>" }); i += 2; } else { toks.push({ op: ">" }); i++; } continue; }
        if (ch === "~" && !has && (i + 1 >= s.length || " /".includes(s[i + 1]))) { cur += HOME; has = true; i++; continue; }
        if (ch === "#" && !has) break;
        cur += ch; has = true; i++;
      }
      push();
      return toks;
    }

    /* ---------- utilidades de comando ---------- */
    function flagsOf(args) {
      const flags = {}, rest = [];
      for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (a === "--") { rest.push(...args.slice(i + 1)); break; }
        if (/^-[A-Za-z]+$/.test(a)) for (const c of a.slice(1)) flags[c] = true; else rest.push(a);
      }
      return { flags, rest };
    }
    const sizeOf = (n) => (n.t === "d" ? 4096 : n.d.length);

    function applyMode(old, spec) {
      if (/^[0-7]{3}$/.test(spec)) {
        let s = "";
        for (const d of spec) { const v = +d; s += (v & 4 ? "r" : "-") + (v & 2 ? "w" : "-") + (v & 1 ? "x" : "-"); }
        return s;
      }
      const m = /^([ugoa]*)([+\-=])([rwx]+)$/.exec(spec);
      if (!m) return null;
      let who = m[1] || "a"; if (who.includes("a")) who = "ugo";
      const arr = old.split("");
      for (const w of who) {
        const base = "ugo".indexOf(w) * 3;
        if (m[2] === "=") for (let k = 0; k < 3; k++) arr[base + k] = m[3].includes("rwx"[k]) ? "rwx"[k] : "-";
        else for (const p of m[3]) arr[base + "rwx".indexOf(p)] = m[2] === "+" ? p : "-";
      }
      return arr.join("");
    }

    function ensureParent(path, cmd, what) {
      const { dir } = split(path);
      const pn = node(dir);
      if (!pn || pn.t !== "d") return `${cmd}: cannot ${what} '${path}': No such file or directory\n`;
      if (!can(pn, "w")) return `${cmd}: cannot ${what} '${path}': Permission denied\n`;
      return null;
    }

    function headtail(isTail) {
      const name = isTail ? "tail" : "head";
      return (args, stdin) => {
        let n = 10, follow = false; const files = [];
        for (let i = 0; i < args.length; i++) {
          const a = args[i];
          if (a === "-n") n = parseInt(args[++i], 10);
          else if (/^-n\d+$/.test(a)) n = parseInt(a.slice(2), 10);
          else if (/^-\d+$/.test(a)) n = parseInt(a.slice(1), 10);
          else if (a === "-f" || a === "-F") follow = true;
          else files.push(a);
        }
        if (isNaN(n)) return res("", `${name}: invalid number of lines\n`, 1);
        const take = (t) => { const l = lines(t); return (isTail ? l.slice(Math.max(l.length - n, 0)) : l.slice(0, n)).join("\n") + "\n"; };
        const note = follow ? "[simulação] No Linux real, o tail -f ficaria acompanhando o arquivo. Aqui mostramos as últimas linhas.\n" : "";
        if (!files.length) return res(take(stdin || ""), "", 0, note);
        let out = "", err = "", code = 0;
        files.forEach((f, k) => {
          const r = readFile(f, name);
          if (r.error) { err += r.error; code = 1; return; }
          if (files.length > 1) out += (k ? "\n" : "") + `==> ${f} <==\n`;
          out += take(r.text);
        });
        return res(out, err, code, note);
      };
    }

    function ps(args) {
      const { flags, rest } = flagsOf(args);
      const all = flags.a || flags.u || flags.x || rest.includes("aux") || rest.includes("-ef");
      if (!all) return res("    PID TTY          TIME CMD\n    987 pts/0    00:00:00 bash\n   1500 pts/0    00:00:00 ps\n");
      let out = "USER         PID %CPU %MEM COMMAND\n";
      sh.procs.forEach((p) => { out += `${p.user.padEnd(10)} ${String(p.pid).padStart(5)} ${p.cpu.padStart(4)} ${p.mem.padStart(4)} ${p.cmd}\n`; });
      return res(out);
    }

    /* ---------- comandos ---------- */
    const CMDS = {
      pwd: () => res(sh.cwd + "\n"),
      whoami: () => res(USER + "\n"),
      hostname: () => res(HOST + "\n"),
      date: () => res("Sat Nov 28 09:30:00 -03 2026\n"),
      uname: (a) => res(a.includes("-a") ? "Linux lab 6.8.0 #1 SMP x86_64 GNU/Linux\n" : "Linux\n"),
      clear: () => ({ out: "", err: "", code: 0, clear: true }),
      history: () => res(sh.history.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`).join("\n") + "\n"),
      set: () => res(""),
      echo(args) {
        let a = args, nl = "\n";
        if (a[0] === "-n") { a = a.slice(1); nl = ""; }
        return res(a.join(" ") + nl);
      },
      env: () => res(Object.keys(sh.env).map((k) => `${k}=${sh.env[k]}`).join("\n") + "\n"),
      export(args) {
        args.forEach((a) => { const i = a.indexOf("="); if (i > 0) sh.env[a.slice(0, i)] = a.slice(i + 1); });
        return res("");
      },
      which(args) {
        let out = "", code = 0;
        args.forEach((a) => {
          if (CMDS[a] || KNOWN_BINS.includes(a)) out += "/usr/bin/" + a + "\n"; else code = 1;
        });
        return res(out, "", code);
      },
      cd(args) {
        const t = args[0] === undefined ? HOME : args[0];
        const p = abs(t), n = node(p);
        if (!n) return res("", `bash: cd: ${t}: No such file or directory\n`, 1);
        if (n.t !== "d") return res("", `bash: cd: ${t}: Not a directory\n`, 1);
        if (!can(n, "x")) return res("", `bash: cd: ${t}: Permission denied\n`, 1);
        sh.cwd = p; sh.env.PWD = p;
        return res("");
      },
      ls(args) {
        const { flags, rest } = flagsOf(args);
        const targets = rest.length ? rest : ["."];
        let out = "", err = "", code = 0;
        const fmt = (name, n) => flags.l
          ? `${n.t === "d" ? "d" : "-"}${n.m} 1 ${n.o} ${n.o} ${String(sizeOf(n)).padStart(5)} nov 28 09:00 ${name}`
          : name;
        const join = (arr) => (flags.l ? arr.join("\n") : arr.join("  ")) + "\n";
        const fileRows = [], dirs = [];
        targets.forEach((t) => {
          const n = node(abs(t));
          if (!n) { err += `ls: cannot access '${t}': No such file or directory\n`; code = 2; return; }
          if (n.t === "f") fileRows.push(fmt(t, n)); else dirs.push({ t, n });
        });
        if (fileRows.length) out += join(fileRows);
        dirs.forEach(({ t, n }, k) => {
          if (targets.length > 1) out += (out ? "\n" : "") + t + ":\n";
          if (!can(n, "r")) { err += `ls: cannot open directory '${t}': Permission denied\n`; code = 2; return; }
          let names = Object.keys(n.c).sort((a, b) => a.localeCompare(b));
          if (!flags.a) names = names.filter((x) => x[0] !== ".");
          const rows = names.map((x) => fmt(x, n.c[x]));
          if (flags.a) rows.unshift(fmt(".", n), fmt("..", n));
          if (flags.l) out += `total ${rows.length * 4}\n`;
          if (rows.length) out += join(rows);
        });
        return res(out, err, code);
      },
      cat(args, stdin) {
        if (!args.length) return res(stdin || "");
        let out = "", err = "", code = 0;
        args.forEach((f) => { const r = readFile(f, "cat"); if (r.error) { err += r.error; code = 1; } else out += r.text; });
        return res(out, err, code);
      },
      head: headtail(false),
      tail: headtail(true),
      grep(args, stdin) {
        const { flags, rest } = flagsOf(args);
        const pat = rest.shift();
        if (pat === undefined) return res("", "grep: padrão ausente. Uso: grep [-i -v -c -n] padrão [arquivo]\n", 2);
        let re;
        try { re = new RegExp(pat, flags.i ? "i" : ""); } catch (e) { re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), flags.i ? "i" : ""); }
        const srcs = rest.length ? rest.map((f) => ({ f, r: readFile(f, "grep") })) : [{ f: null, r: { text: stdin || "" } }];
        let out = "", err = "", any = false;
        srcs.forEach((s) => {
          if (s.r.error) { err += s.r.error; return; }
          const hit = [];
          lines(s.r.text).forEach((l, i) => { if (re.test(l) !== !!flags.v) hit.push({ l, i }); });
          if (hit.length) any = true;
          const pre = srcs.length > 1 ? s.f + ":" : "";
          if (flags.c) out += pre + hit.length + "\n";
          else hit.forEach((h) => { out += pre + (flags.n ? (h.i + 1) + ":" : "") + h.l + "\n"; });
        });
        return res(out, err, any || flags.c ? 0 : 1);
      },
      wc(args, stdin) {
        const { flags, rest } = flagsOf(args);
        const none = !flags.l && !flags.w && !flags.c;
        const count = (t) => {
          const parts = [];
          if (flags.l || none) parts.push(t.split("\n").length - 1);
          if (flags.w || none) parts.push(t.split(/\s+/).filter(Boolean).length);
          if (flags.c || none) parts.push(t.length);
          return parts.join(" ");
        };
        if (!rest.length) return res(count(stdin || "") + "\n");
        let out = "", err = "", code = 0;
        rest.forEach((f) => { const r = readFile(f, "wc"); if (r.error) { err += r.error; code = 1; } else out += count(r.text) + " " + f + "\n"; });
        return res(out, err, code);
      },
      mkdir(args) {
        const { flags, rest } = flagsOf(args);
        let err = "", code = 0;
        rest.forEach((p) => {
          const ap = abs(p);
          if (node(ap)) { if (!flags.p) { err += `mkdir: cannot create directory '${p}': File exists\n`; code = 1; } return; }
          if (flags.p) {
            let n = fs;
            for (const s of ap.split("/").filter(Boolean)) { if (!n.c[s]) n.c[s] = D({}); n = n.c[s]; }
            return;
          }
          const e = ensureParent(ap, "mkdir", "create directory");
          if (e) { err += e.replace(ap, p); code = 1; return; }
          const { dir, name } = split(ap); node(dir).c[name] = D({});
        });
        return res("", err, code);
      },
      touch(args) {
        let err = "", code = 0;
        args.forEach((p) => {
          const ap = abs(p);
          if (node(ap)) return;
          const e = ensureParent(ap, "touch", "touch");
          if (e) { err += e.replace(ap, p); code = 1; return; }
          const { dir, name } = split(ap); node(dir).c[name] = F("");
        });
        return res("", err, code);
      },
      rm(args) {
        const { flags, rest } = flagsOf(args);
        let err = "", code = 0;
        rest.forEach((p) => {
          const ap = abs(p), n = node(ap);
          if (!n) { if (!flags.f) { err += `rm: cannot remove '${p}': No such file or directory\n`; code = 1; } return; }
          if (n.t === "d" && !flags.r) { err += `rm: cannot remove '${p}': Is a directory\n`; code = 1; return; }
          const { dir, name } = split(ap), pn = node(dir);
          if (!can(pn, "w")) { err += `rm: cannot remove '${p}': Permission denied\n`; code = 1; return; }
          delete pn.c[name];
        });
        return res("", err, code);
      },
      cp(args) {
        const { flags, rest } = flagsOf(args);
        if (rest.length < 2) return res("", "cp: faltou o destino. Uso: cp origem destino\n", 1);
        const src = node(abs(rest[0]));
        if (!src) return res("", `cp: cannot stat '${rest[0]}': No such file or directory\n`, 1);
        if (src.t === "d" && !flags.r) return res("", `cp: -r not specified; omitting directory '${rest[0]}'\n`, 1);
        let dst = abs(rest[1]); const dn = node(dst);
        if (dn && dn.t === "d") dst = dst + "/" + split(abs(rest[0])).name;
        const e = ensureParent(dst, "cp", "create regular file");
        if (e) return res("", e, 1);
        const { dir, name } = split(dst);
        const copy = JSON.parse(JSON.stringify(src)); copy.o = USER;
        node(dir).c[name] = copy;
        return res("");
      },
      mv(args) {
        if (args.length < 2) return res("", "mv: faltou o destino. Uso: mv origem destino\n", 1);
        const sp = abs(args[0]), src = node(sp);
        if (!src) return res("", `mv: cannot stat '${args[0]}': No such file or directory\n`, 1);
        let dst = abs(args[1]); const dn = node(dst);
        if (dn && dn.t === "d") dst = dst + "/" + split(sp).name;
        const e = ensureParent(dst, "mv", "move");
        if (e) return res("", e, 1);
        const a = split(sp), b = split(dst);
        node(b.dir).c[b.name] = src; delete node(a.dir).c[a.name];
        return res("");
      },
      chmod(args) {
        const { rest } = flagsOf(args.filter((a) => !/^[ugoa]*[+\-=][rwx]+$/.test(a)));
        const spec = args.find((a) => /^[0-7]{3}$/.test(a) || /^[ugoa]*[+\-=][rwx]+$/.test(a));
        if (!spec) return res("", "chmod: modo inválido. Exemplos: chmod +x arquivo, chmod 644 arquivo\n", 1);
        const files = rest.filter((a) => a !== spec);
        if (!files.length) return res("", "chmod: faltou o arquivo. Uso: chmod modo arquivo\n", 1);
        let err = "", code = 0;
        files.forEach((f) => {
          const n = node(abs(f));
          if (!n) { err += `chmod: cannot access '${f}': No such file or directory\n`; code = 1; return; }
          if (n.o !== USER) { err += `chmod: changing permissions of '${f}': Operation not permitted\n`; code = 1; return; }
          n.m = applyMode(n.m, spec);
        });
        return res("", err, code);
      },
      ps,
      kill(args) {
        const ids = args.filter((a) => /^\d+$/.test(a));
        if (!ids.length) return res("", "kill: uso: kill [-9] PID\n", 1);
        let err = "", code = 0;
        ids.forEach((id) => {
          const i = sh.procs.findIndex((p) => p.pid === +id);
          if (i < 0) { err += `bash: kill: (${id}) - No such process\n`; code = 1; }
          else if (sh.procs[i].user !== USER) { err += `bash: kill: (${id}) - Operation not permitted\n`; code = 1; }
          else sh.procs.splice(i, 1);
        });
        return res("", err, code);
      },
      top: () => res("", "", 0, "[simulação] O top mostra CPU e memória ao vivo no Linux real (q para sair). Aqui, use ps aux.\n"),
      systemctl(args) {
        if (args[0] === "status" && args[1] === "nginx") {
          return res("● nginx.service - A high performance web server\n     Loaded: loaded (/lib/systemd/system/nginx.service; enabled)\n     Active: active (running) since Sat 2026-11-28 09:00:00 -03\n   Main PID: 412 (nginx)\n");
        }
        return res("", "", 0, "[simulação] Aqui só funciona: systemctl status nginx\n");
      },
      bash(args) { return runScript(args[0], "bash", true); },
      sh(args) { return runScript(args[0], "sh", true); },
      help: () => res("Comandos disponíveis neste terminal simulado:\n  pwd  ls  cd  cat  head  tail  grep  wc  echo  mkdir  touch  rm  cp  mv\n  chmod  ps  kill  export  env  which  whoami  date  uname  history  clear\n  systemctl status nginx  ·  ./script.sh  ·  bash script.sh\nRecursos: pipes (|), redirecionamento (> e >>), && e ;, variáveis ($VAR), Tab e setas.\n")
    };

    function runScript(p, label, viaBash) {
      if (!p) return res("", `${label}: faltou o arquivo do script\n`, 2);
      const n = node(abs(p));
      if (!n) return res("", `${label}: ${p}: No such file or directory\n`, 127);
      if (n.t === "d") return res("", `${label}: ${p}: Is a directory\n`, 126);
      if (!viaBash && !can(n, "x")) return res("", `${label}: ${p}: Permission denied\n`, 126);
      if (viaBash && !can(n, "r")) return res("", `${label}: ${p}: Permission denied\n`, 126);
      if (sh.depth > 4) return res("", "erro: profundidade máxima de scripts\n", 1);
      sh.depth++;
      let out = "", err = "", code = 0;
      lines(n.d).forEach((l) => {
        const t = l.trim();
        if (!t || t[0] === "#") return;
        runLine(t).forEach((c) => { if (c.t === "err") err += c.s; else if (c.t === "out") out += c.s; });
        code = sh.code;
      });
      sh.depth--;
      return res(out, err, code);
    }

    function execCmd(args, stdin) {
      const name = args[0];
      if (!name) return res("");
      if (name.includes("/")) return runScript(name, "bash", false);
      const fn = CMDS[name];
      if (!fn) return res("", `bash: ${name}: command not found\n`, 127);
      return fn(args.slice(1), stdin);
    }

    function writeRedirect(rd, text) {
      const ap = abs(rd.file), n = node(ap);
      if (n) {
        if (n.t === "d") return `bash: ${rd.file}: Is a directory\n`;
        if (!can(n, "w")) return `bash: ${rd.file}: Permission denied\n`;
        n.d = rd.op === ">>" ? n.d + text : text;
        return null;
      }
      const { dir, name } = split(ap), pn = node(dir);
      if (!pn || pn.t !== "d") return `bash: ${rd.file}: No such file or directory\n`;
      if (!can(pn, "w")) return `bash: ${rd.file}: Permission denied\n`;
      pn.c[name] = F(text);
      return null;
    }

    function runPipeline(toks, chunks) {
      const cmds = [[]];
      toks.forEach((t) => { if (t.op === "|") cmds.push([]); else cmds[cmds.length - 1].push(t); });
      let stdin = null, code = 0;
      cmds.forEach((ct, i) => {
        const args = []; let redir = null;
        for (let k = 0; k < ct.length; k++) {
          const t = ct[k];
          if (t.op === ">" || t.op === ">>") { const f = ct[++k]; if (f && f.w !== undefined) redir = { op: t.op, file: f.w }; }
          else if (t.w !== undefined) { if (!t.q && /[*?]/.test(t.w)) args.push(...glob(t.w)); else args.push(t.w); }
        }
        const r = execCmd(args, stdin);
        if (r.clear) chunks.push({ t: "clear" });
        if (r.err) chunks.push({ t: "err", s: r.err });
        if (r.note) chunks.push({ t: "note", s: r.note });
        code = r.code || 0;
        const out = r.out || "";
        if (i < cmds.length - 1) { stdin = out; return; }
        if (redir) { const e = writeRedirect(redir, out); if (e) { chunks.push({ t: "err", s: e }); code = 1; } }
        else if (out) chunks.push({ t: "out", s: out });
      });
      return code;
    }

    function runLine(line) {
      const chunks = [], toks = tokenize(line), segs = [];
      let cur = [], op = ";";
      toks.forEach((t) => {
        if (t.op === ";" || t.op === "&&" || t.op === "||") { segs.push({ op, toks: cur }); cur = []; op = t.op; }
        else cur.push(t);
      });
      segs.push({ op, toks: cur });
      let code = sh.code;
      segs.forEach((sg) => {
        if (!sg.toks.length) return;
        if (sg.op === "&&" && code !== 0) return;
        if (sg.op === "||" && code === 0) return;
        code = runPipeline(sg.toks, chunks);
        sh.code = code;
      });
      return chunks;
    }

    /* ---------- API pública ---------- */
    sh.prompt = () => `${USER}@${HOST}:${sh.cwd === HOME ? "~" : sh.cwd.startsWith(HOME + "/") ? "~" + sh.cwd.slice(HOME.length) : sh.cwd}$ `;
    sh.read = (p) => { const n = node(abs(p)); return n && n.t === "f" ? n.d : null; };
    sh.stat = (p) => node(abs(p));
    sh.commands = () => Object.keys(CMDS);

    sh.run = (line) => {
      line = line.trim();
      sh.transcript.push({ t: "cmd", s: sh.prompt() + line });
      if (!line) return [];
      sh.history.push(line);
      const chunks = runLine(line);
      let out = "", err = "";
      chunks.forEach((c) => { if (c.t === "out") out += c.s; if (c.t === "err") err += c.s; });
      sh.last = { cmd: line, out, err, code: sh.code };
      if (chunks.some((c) => c.t === "clear")) sh.transcript.length = 0;
      chunks.filter((c) => c.t !== "clear").forEach((c) => sh.transcript.push(c));
      return chunks;
    };

    sh.complete = (buf) => {
      const m = /([^\s]*)$/.exec(buf), word = m[1], head = buf.slice(0, buf.length - word.length);
      let cands = [];
      if (head.trim() === "" && !word.includes("/")) cands = Object.keys(CMDS).filter((c) => c.startsWith(word));
      else {
        const i = word.lastIndexOf("/"), dpart = word.slice(0, i + 1), npart = word.slice(i + 1);
        const dn = node(abs(dpart || "."));
        if (dn && dn.t === "d") {
          cands = Object.keys(dn.c).sort().filter((n) => n.startsWith(npart) && (npart[0] === "." || n[0] !== "."))
            .map((n) => dpart + n + (dn.c[n].t === "d" ? "/" : ""));
        }
      }
      if (!cands.length) return null;
      if (cands.length === 1) return { value: head + cands[0] + (cands[0].endsWith("/") ? "" : " ") };
      let pre = cands[0];
      cands.forEach((c) => { while (!c.startsWith(pre)) pre = pre.slice(0, -1); });
      return { value: head + pre, list: cands };
    };

    return sh;
  }

  g.Shell = { create };
})(window);
