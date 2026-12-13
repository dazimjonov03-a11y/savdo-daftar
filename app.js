/* Savdo Daftar — 1-qism: kirish, do'konlar, mahsulotlar.
   Ikki bo'lim: y = Yong'oq, z = Ziravor. Pullar va qarzlar bo'limlar bo'yicha alohida. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const cfg = window.FIREBASE_CONFIG;
  const SEC = { y: "Yong'oq", z: "Ziravor" };
  const PERMS = [
    ["all", "To'liq huquq"],
    ["dokon", "Do'konlarni qo'shish/o'zgartirish"],
    ["mahsulot", "Mahsulot va narxlar"],
    ["yongoq", "Yong'oq bo'limi"],
    ["ziravor", "Ziravor bo'limi"]
  ];
  const S = { me: null, uid: "", tab: "bosh", sec: "all", shops: {}, products: {}, q: "", ready: { shops: false, products: false } };

  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = n => (Math.round(+n || 0)).toLocaleString("ru-RU").replace(/,/g, " ");
  const can = p => !!S.me && (S.me.perms || []).some(x => x === "all" || x === p);
  const full = () => can("all");
  const toast = t => { const d = document.createElement("div"); d.className = "toast"; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2600); };
  const today = () => { const d = new Date(); const m = ["yanvar","fevral","mart","aprel","may","iyun","iyul","avgust","sentabr","oktabr","noyabr","dekabr"]; const w = ["Yakshanba","Dushanba","Seshanba","Chorshanba","Payshanba","Juma","Shanba"]; return `${w[d.getDay()]}, ${d.getDate()}-${m[d.getMonth()]}`; };

  /* ---------- Firebase ---------- */
  if (typeof firebase === "undefined") { $("gateMsg").textContent = "Internet yo'q. Ulanib, sahifani qayta oching."; return; }
  firebase.initializeApp(cfg);
  const auth = firebase.auth(), db = firebase.firestore();
  db.enablePersistence({ synchronizeTabs: true }).catch(() => {});
  const staffMail = login => login + "@" + window.STAFF_DOMAIN;
  const stamp = () => ({ ts: firebase.firestore.FieldValue.serverTimestamp(), by: S.uid });
  const saveErr = e => toast(e && e.code === "permission-denied" ? "Bunga ruxsatingiz yo'q." : "Saqlanmadi. Internetni tekshiring.");

  $("gateForm").addEventListener("submit", ev => {
    ev.preventDefault();
    const id = $("g-login").value.trim().toLowerCase(), pin = $("g-pin").value;
    $("g-btn").disabled = true; $("gateMsg").textContent = "Tekshirilmoqda…";
    auth.signInWithEmailAndPassword(id.includes("@") ? id : staffMail(id), pin)
      .catch(e => { $("gateMsg").textContent = e && e.code === "auth/network-request-failed" ? "Internet yo'q." : e && e.code === "auth/too-many-requests" ? "Juda ko'p urinish. Birozdan keyin qayta urining." : "Login yoki PIN noto'g'ri."; })
      .finally(() => { $("g-btn").disabled = false; });
  });

  let unsub = [];
  auth.onAuthStateChanged(async u => {
    unsub.forEach(f => f()); unsub = [];
    if (!u) { $("gate").hidden = false; $("app").hidden = true; $("gateMsg").textContent = "Login va PIN-kodni kiriting."; return; }
    S.uid = u.uid;
    try {
      const d = await db.collection("users").doc(u.uid).get();
      if (!d.exists || d.data().off) throw 0;
      S.me = d.data();
    } catch (e) {
      $("gateMsg").textContent = "Bu hisobga ruxsat berilmagan. Rahbardan so'rang.";
      return auth.signOut();
    }
    $("gate").hidden = true; $("app").hidden = false;
    unsub.push(db.collection("shops").onSnapshot(s => { S.shops = {}; s.forEach(d => S.shops[d.id] = d.data()); S.ready.shops = true; render(); }, () => {}));
    unsub.push(db.collection("products").onSnapshot(s => { S.products = {}; s.forEach(d => S.products[d.id] = d.data()); S.ready.products = true; render(); }, () => {}));
    render();
  });

  /* ---------- ko'rinishlar ---------- */
  const TABS = [["bosh", "Bosh"], ["dokon", "Do'konlar"], ["mahsulot", "Mahsulotlar"], ["men", "Men"]];

  function render() {
    const app = $("app");
    const body = { bosh: vBosh, dokon: vDokon, mahsulot: vMahsulot, men: vMen }[S.tab]();
    app.innerHTML = `
      <header class="top"><div class="sub">${today()}</div><h1>${esc({ bosh: "Savdo Daftar", dokon: "Do'konlar", mahsulot: "Mahsulotlar", men: S.me.name || "Profil" }[S.tab])}</h1></header>
      <main>${body}</main>
      <nav class="tabs"><div class="in">${TABS.map(([k, t]) => `<button data-act="tab" data-v="${k}" class="${S.tab === k ? "on" : ""}">${t}</button>`).join("")}</div></nav>`;
  }

  const segHtml = () => `<div class="seg">
      <button data-act="sec" data-v="all" class="${S.sec === "all" ? "on" : ""}">Hammasi</button>
      <button data-act="sec" data-v="y" class="${S.sec === "y" ? "on y" : ""}" style="${S.sec === "y" ? "" : "color:var(--yd)"}">Yong'oq</button>
      <button data-act="sec" data-v="z" class="${S.sec === "z" ? "on z" : ""}" style="${S.sec === "z" ? "" : "color:var(--zd)"}">Ziravor</button></div>`;

  function vBosh() {
    const shops = Object.values(S.shops), prods = Object.values(S.products);
    const card = k => {
      const n = prods.filter(p => p.sec === k && p.active !== false).length;
      const sh = shops.filter(s => s.secs && s.secs[k]).length;
      return `<div class="card ${k}"><div class="row"><div class="t ${k === "y" ? "ty" : "tz"}" style="font-size:16px;font-weight:800">${SEC[k]} bo'limi</div></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px">
          <div><div class="s">Mahsulotlar</div><div class="num" style="font-size:18px">${n} ta</div></div>
          <div><div class="s">Do'konlar</div><div class="num" style="font-size:18px">${sh} ta</div></div>
          <div><div class="s">Do'konlar qarzi</div><div class="num" style="font-size:18px;color:var(--red)">0</div></div>
          <div><div class="s">Bugun pul keldi</div><div class="num" style="font-size:18px">0</div></div></div></div>`;
    };
    return `${card("y")}${card("z")}
      <div class="card" style="background:var(--ink);color:#fff"><div class="s" style="color:#CFC7B8">Keyingi qism</div>
      <div style="font-weight:700;margin-top:2px">Tovar berish, pul olish, sklad va qadoqlash shu yerga qo'shiladi.</div></div>`;
  }

  function vDokon() {
    const q = S.q.trim().toLowerCase();
    const list = Object.entries(S.shops)
      .filter(([, s]) => S.sec === "all" || (s.secs && s.secs[S.sec]))
      .filter(([, s]) => !q || (s.name + " " + (s.addr || "") + " " + (s.route || "") + " " + (s.phone || "")).toLowerCase().includes(q))
      .sort((a, b) => a[1].name.localeCompare(b[1].name));
    const rows = list.map(([id, s]) => `<button class="item" data-act="shop" data-v="${id}">
        <div><div class="t">${esc(s.name)}</div><div class="s">${esc([s.addr, s.route].filter(Boolean).join(" · "))}</div></div>
        <div style="display:flex;gap:4px">${s.secs && s.secs.y ? '<span class="badge y">Yong\'oq</span>' : ""}${s.secs && s.secs.z ? '<span class="badge z">Ziravor</span>' : ""}</div></button>`).join("");
    return `${segHtml()}
      <input class="inp" placeholder="Qidirish: nomi, manzil, yo'nalish" data-act="q" value="${esc(S.q)}">
      ${can("dokon") ? `<button class="btn y block" data-act="shopNew">+ Yangi do'kon</button>` : ""}
      <div class="list">${rows || `<div class="empty">${S.ready.shops ? "Do'kon yo'q" : "Yuklanmoqda…"}</div>`}</div>`;
  }

  function vMahsulot() {
    const grp = k => {
      const list = Object.entries(S.products).filter(([, p]) => p.sec === k).sort((a, b) => (a[1].active === false) - (b[1].active === false) || a[1].name.localeCompare(b[1].name) || (a[1].gram - b[1].gram));
      if (S.sec !== "all" && S.sec !== k) return "";
      return `<div class="h2 ${k === "y" ? "ty" : "tz"}">${SEC[k]}</div><div class="list">${list.map(([id, p]) => `
        <button class="item" data-act="prod" data-v="${id}"><div><div class="t">${esc(p.name)} ${p.gram ? esc(p.gram) + " g" : ""}</div>
        <div class="s">${p.active === false ? "sotuvda yo'q" : p.unit === "kg" ? "kg hisobida" : "qadoq"}</div></div>
        <div class="num">${money(p.price)} <span class="s">so'm</span></div></button>`).join("") || `<div class="empty">${S.ready.products ? "Hali mahsulot yo'q" : "Yuklanmoqda…"}</div>`}</div>`;
    };
    return `${segHtml()}${can("mahsulot") ? `<button class="btn y block" data-act="prodNew">+ Yangi mahsulot</button>` : ""}${grp("y")}${grp("z")}`;
  }

  function vMen() {
    const names = (S.me.perms || []).map(p => (PERMS.find(x => x[0] === p) || [p, p])[1]);
    return `<div class="card"><div class="t">${esc(S.me.name || "")}</div><div class="s">Ruxsatlar: ${esc(names.join(", ") || "—")}</div></div>
      <button class="btn ghost block" data-act="logout">Chiqish</button>`;
  }

  /* ---------- oynalar (formalar) ---------- */
  const closeSheet = () => { $("layer").innerHTML = ""; };
  const sheet = html => { $("layer").innerHTML = `<div class="sheet" data-act="sheetBg"><div class="box">${html}</div></div>`; };

  function shopForm(id) {
    const s = id ? S.shops[id] : { name: "", phone: "", addr: "", route: "", note: "", secs: { y: true, z: false } };
    const ro = !can("dokon");
    sheet(`<div class="row"><div class="t" style="font-size:18px">${id ? esc(s.name) : "Yangi do'kon"}</div><button class="btn ghost" data-act="close" style="height:40px">Yopish</button></div>
      <form id="f-shop" style="display:flex;flex-direction:column;gap:10px">
      <label><span class="lbl">Nomi</span><input class="inp" name="name" value="${esc(s.name)}" required ${ro ? "readonly" : ""}></label>
      <label><span class="lbl">Telefon</span><input class="inp" name="phone" inputmode="tel" value="${esc(s.phone)}" ${ro ? "readonly" : ""}></label>
      <label><span class="lbl">Manzil</span><input class="inp" name="addr" value="${esc(s.addr)}" ${ro ? "readonly" : ""}></label>
      <label><span class="lbl">Yo'nalish (marshrut)</span><input class="inp" name="route" value="${esc(s.route)}" placeholder="masalan: Sergeli" ${ro ? "readonly" : ""}></label>
      <div><span class="lbl">Qaysi tovarlarni oladi</span><div class="chips">
        <button type="button" class="chip y ${s.secs && s.secs.y ? "on" : ""}" data-act="toggleSec" data-v="y" ${ro ? "disabled" : ""}>Yong'oq</button>
        <button type="button" class="chip z ${s.secs && s.secs.z ? "on" : ""}" data-act="toggleSec" data-v="z" ${ro ? "disabled" : ""}>Ziravor</button></div></div>
      <label><span class="lbl">Izoh</span><textarea class="inp" name="note" ${ro ? "readonly" : ""}>${esc(s.note)}</textarea></label>
      ${s.phone ? `<a class="btn ghost block" style="display:flex;align-items:center;justify-content:center;text-decoration:none" href="tel:${esc(s.phone)}">Qo'ng'iroq qilish</a>` : ""}
      ${ro ? "" : `<button class="btn block" type="submit">Saqlash</button>`}
      ${id && full() ? `<button class="btn danger block" type="button" data-act="shopDel" data-v="${id}">O'chirish</button>` : ""}
      </form>`);
    const f = $("f-shop"); f.dataset.id = id || "";
    f.secs = Object.assign({ y: false, z: false }, s.secs);
    f.addEventListener("submit", ev => {
      ev.preventDefault();
      const v = Object.fromEntries(new FormData(f));
      v.name = v.name.trim();
      if (!v.name) return;
      if (!f.secs.y && !f.secs.z) return toast("Kamida bitta bo'limni tanlang.");
      const dup = Object.entries(S.shops).find(([k, x]) => k !== f.dataset.id && x.name.trim().toLowerCase() === v.name.toLowerCase());
      if (dup) return toast("Bunday nomli do'kon bor.");
      const data = Object.assign({}, v, { secs: f.secs }, stamp());
      const ref = f.dataset.id ? db.collection("shops").doc(f.dataset.id) : db.collection("shops").doc();
      ref.set(data, { merge: true }).catch(saveErr);
      closeSheet(); toast("Saqlandi");
    });
  }

  function prodForm(id) {
    const p = id ? S.products[id] : { name: "", sec: S.sec === "z" ? "z" : "y", gram: "", price: "", unit: "dona", active: true };
    const ro = !can("mahsulot");
    sheet(`<div class="row"><div class="t" style="font-size:18px">${id ? esc(p.name) : "Yangi mahsulot"}</div><button class="btn ghost" data-act="close" style="height:40px">Yopish</button></div>
      <form id="f-prod" style="display:flex;flex-direction:column;gap:10px">
      <div><span class="lbl">Bo'lim</span><div class="chips">
        <button type="button" class="chip y ${p.sec === "y" ? "on" : ""}" data-act="pickSec" data-v="y" ${ro ? "disabled" : ""}>Yong'oq</button>
        <button type="button" class="chip z ${p.sec === "z" ? "on" : ""}" data-act="pickSec" data-v="z" ${ro ? "disabled" : ""}>Ziravor</button></div></div>
      <label><span class="lbl">Nomi</span><input class="inp" name="name" value="${esc(p.name)}" placeholder="masalan: Bodom" required ${ro ? "readonly" : ""}></label>
      <div><span class="lbl">Qanday sotiladi</span><div class="chips">
        <button type="button" class="chip ${p.unit !== "kg" ? "on" : ""}" data-act="pickUnit" data-v="dona" ${ro ? "disabled" : ""}>Qadoqda (dona)</button>
        <button type="button" class="chip ${p.unit === "kg" ? "on" : ""}" data-act="pickUnit" data-v="kg" ${ro ? "disabled" : ""}>Kg hisobida</button></div></div>
      <label id="gramBox" ${p.unit === "kg" ? "hidden" : ""}><span class="lbl">Qadoq og'irligi (gramm)</span><input class="inp" name="gram" inputmode="numeric" value="${esc(p.gram)}" placeholder="200" ${ro ? "readonly" : ""}></label>
      <label><span class="lbl" id="priceLbl">Sotuv narxi (${p.unit === "kg" ? "1 kg" : "1 dona"}), so'm</span><input class="inp" name="price" inputmode="numeric" value="${esc(p.price)}" required ${ro ? "readonly" : ""}></label>
      <label class="row" style="justify-content:flex-start;gap:10px"><input type="checkbox" name="active" ${p.active !== false ? "checked" : ""} ${ro ? "disabled" : ""} style="width:22px;height:22px"> <span class="t" style="font-size:14px">Sotuvda bor</span></label>
      ${ro ? "" : `<button class="btn block" type="submit">Saqlash</button>`}
      </form>`);
    const f = $("f-prod"); f.dataset.id = id || ""; f.sec = p.sec; f.unit = p.unit || "dona";
    f.addEventListener("submit", ev => {
      ev.preventDefault();
      const fd = new FormData(f);
      const name = String(fd.get("name") || "").trim();
      const price = Math.round(+String(fd.get("price")).replace(/\s/g, ""));
      const gram = f.unit === "kg" ? 0 : Math.round(+String(fd.get("gram") || 0).replace(/\s/g, ""));
      if (!name || !(price > 0)) return toast("Nomi va narxini to'g'ri kiriting.");
      if (f.unit !== "kg" && !(gram > 0)) return toast("Qadoq grammini kiriting.");
      const dup = Object.entries(S.products).find(([k, x]) => k !== f.dataset.id && x.sec === f.sec && x.name.trim().toLowerCase() === name.toLowerCase() && (+x.gram || 0) === gram && (x.unit || "dona") === f.unit);
      if (dup) return toast("Bunday mahsulot bor.");
      const data = Object.assign({ name, sec: f.sec, unit: f.unit, gram, price, active: fd.get("active") === "on" }, stamp());
      const ref = f.dataset.id ? db.collection("products").doc(f.dataset.id) : db.collection("products").doc();
      ref.set(data, { merge: true }).catch(saveErr);
      closeSheet(); toast("Saqlandi");
    });
  }

  /* ---------- hodisalar ---------- */
  document.addEventListener("click", ev => {
    const el = ev.target.closest("[data-act]"); if (!el) return;
    const a = el.dataset.act, v = el.dataset.v;
    if (a === "sheetBg" && ev.target !== el) return;
    switch (a) {
      case "tab": S.tab = v; S.q = ""; render(); window.scrollTo(0, 0); break;
      case "sec": S.sec = v; render(); break;
      case "shop": shopForm(v); break;
      case "shopNew": shopForm(null); break;
      case "prod": prodForm(v); break;
      case "prodNew": prodForm(null); break;
      case "close": case "sheetBg": closeSheet(); break;
      case "toggleSec": { const f = $("f-shop"); f.secs[v] = !f.secs[v]; el.classList.toggle("on", f.secs[v]); break; }
      case "pickSec": { const f = $("f-prod"); f.sec = v; f.querySelectorAll('[data-act="pickSec"]').forEach(b => b.classList.toggle("on", b.dataset.v === v)); break; }
      case "pickUnit": { const f = $("f-prod"); f.unit = v; f.querySelectorAll('[data-act="pickUnit"]').forEach(b => b.classList.toggle("on", b.dataset.v === v)); $("gramBox").hidden = v === "kg"; $("priceLbl").textContent = `Sotuv narxi (${v === "kg" ? "1 kg" : "1 dona"}), so'm`; break; }
      case "shopDel": if (confirm("Do'kon o'chirilsinmi?")) { db.collection("shops").doc(v).delete().catch(saveErr); closeSheet(); } break;
      case "logout": auth.signOut(); break;
    }
  });
  document.addEventListener("input", ev => {
    if (ev.target.dataset.act === "q") {
      S.q = ev.target.value; const pos = ev.target.selectionStart; render();
      const i = document.querySelector('[data-act="q"]'); if (i) { i.focus(); i.setSelectionRange(pos, pos); }
    }
  });
})();
