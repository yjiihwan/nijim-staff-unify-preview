/* 니짐내짐 센터관리자 «직원 관리» 시험판 — 화면은 ENGINE.api 결과만 반영한다(화면 숨김 ≠ 권한). */
(function () {
  "use strict";
  const E = window.ENGINE;
  const KEY = "nijim_staff_unify_v1";
  const LESSON_URL = "https://yjiihwan.github.io/nijim-lesson-prototype/#/c/teachers";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function fresh() { const M = E.migrate(window.LEGACY); return { S: M.state, rows: M.rows, actor: "m_o2", center: "ct1" }; }
  let ST;
  try { ST = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch (e) { ST = fresh(); }
  const save = () => localStorage.setItem(KEY, JSON.stringify(ST));
  const S = () => ST.S;
  const me = () => ST.actor;
  const cid = () => ST.center;
  const member = (id) => S().members.find((m) => m.id === id) || { name: "(없는 계정)", phone: "" };
  const center = (id) => S().centers.find((c) => c.id === id) || { name: id };
  const lv = (k) => E.level(S(), me(), cid(), k);
  const P = () => E.permsOf(S(), me(), cid());

  function call(action, p, okMsg) {
    const r = E.api(S(), me(), cid(), action, p);
    if (r.ok) { save(); if (okMsg) toast(okMsg); } else toast(r.error, true);
    return r;
  }
  let tt;
  function toast(msg, bad) {
    let el = document.querySelector(".toast"); if (el) el.remove();
    el = document.createElement("div"); el.className = "toast" + (bad ? " bad" : ""); el.textContent = msg; document.body.appendChild(el);
    clearTimeout(tt); tt = setTimeout(() => el.remove(), 2600);
  }

  // ── 시험용 로그인 목록 — 각 사람의 «센터에서의 자리»
  function personas() {
    const out = [];
    S().centers.forEach((c) => {
      S().members.forEach((m) => {
        const role = E.roleOf(S(), m.id, c.id);
        if (role === "none" || role === "platform") return;
        const st = E.staffAffil(S(), m.id, c.id);
        const g = st && st.groupId && S().groups.find((x) => x.id === st.groupId);
        const label = role === "owner" ? "사장님" : role === "staff" ? `직원·${g ? g.name : "그룹 없음"}` : "선생님만";
        out.push({ v: m.id + "@" + c.id, t: `${m.name} — ${c.name} ${label}` });
      });
    });
    S().members.filter((m) => S().affils.some((a) => a.memberId === m.id && a.status === "invited") && !out.some((o) => o.v.startsWith(m.id + "@")))
      .forEach((m) => { const a = S().affils.find((x) => x.memberId === m.id && x.status === "invited"); out.push({ v: m.id + "@" + a.centerId, t: `${m.name} — 초대받은 계정(수락 전)` }); });
    S().members.filter((m) => !out.some((o) => o.v.startsWith(m.id + "@")) && !E.isPlatform(S(), m.id))
      .forEach((m) => out.push({ v: m.id + "@ct1", t: `${m.name} — 일반 계정(소속 없음)` }));
    S().platformAdmins.forEach((id) => S().centers.forEach((c) => out.push({ v: id + "@" + c.id, t: `${member(id).name} — 플랫폼 관리자 (${c.name} 보기)` })));
    return out;
  }

  function demoBar() {
    const cur = me() + "@" + cid();
    return `<div class="demo"><span>🧪 <b>시험판</b> · 실서비스 아님</span>
      <label>로그인: <select id="who" onchange="App.who(this.value)">${personas().map((o) => `<option value="${o.v}"${o.v === cur ? " selected" : ""}>${esc(o.t)}</option>`).join("")}</select></label>
      <span class="dl" onclick="location.hash='#/apitest'">API 직접 호출 시험</span>
      <span class="dl" onclick="location.hash='#/invites'">내 초대함</span>
      <span class="dl" onclick="App.reset()">처음 상태로</span></div>`;
  }

  function sideHtml(route) {
    const p = P();
    let h = "";
    E.BUNDLES.forEach((b) => {
      const vis = b.items.filter(([k]) => E.LV[p[k]] >= 1);
      if (!vis.length) return;
      h += `<div class="bt">${b.name}</div>`;
      vis.forEach(([k, n]) => {
        const href = k === "staff" ? "#/staff" : "#/m/" + k;
        const on = route === href || (k === "staff" && route.startsWith("#/staff"));
        h += `<a href="${href}" class="${on ? "on" : ""}">${n}${p[k] === "view" ? `<span class="ro">보기만</span>` : ""}</a>`;
      });
    });
    if (E.isPlatform(S(), me())) {
      h += `<div class="bt pf">플랫폼 관리자 전용</div>`;
      E.PLATFORM_ITEMS.forEach(([k, n]) => { h += `<a class="pf${route === "#/p/" + k ? " on" : ""}" href="#/p/${k}">${n}</a>`; });
    }
    if (!h) h = `<div class="notice small" style="margin:8px">이 센터에서 열 수 있는 메뉴가 없어요.</div>`;
    return h;
  }

  function roleChip() {
    const r = E.roleOf(S(), me(), cid());
    if (r === "platform") return `<span class="chip c-pf">플랫폼 관리자</span>`;
    if (r === "owner") return `<span class="chip c-owner">사장님</span>`;
    if (r === "staff") { const st = E.staffAffil(S(), me(), cid()); const g = st.groupId && S().groups.find((x) => x.id === st.groupId);
      return `<span class="chip c-staff">${esc(g ? g.name : "그룹 없음")}</span>`; }
    if (r === "teacher") return `<span class="chip c-teacher">선생님</span>`;
    return `<span class="chip c-gray">소속 없음</span>`;
  }

  function render() {
    const route = location.hash || "#/home";
    let body;
    const parts = route.slice(2).split("/");
    if (parts[0] === "staff" && parts[1] === "groups" && parts[2]) body = vGroupEdit(parts[2]);
    else if (parts[0] === "staff" && parts[1] === "groups") body = vGroups();
    else if (parts[0] === "staff") body = vStaff();
    else if (parts[0] === "m") body = vMenu(parts[1]);
    else if (parts[0] === "p") body = vPlatform(parts[1]);
    else if (parts[0] === "apitest") body = vApiTest();
    else if (parts[0] === "invites") body = vInvites();
    else body = vMenu("home");
    document.getElementById("root").innerHTML = demoBar() + `
      <div class="top"><button class="hb" onclick="document.body.classList.toggle('dopen')" aria-label="메뉴">☰</button>
        <span class="logo">니짐내짐 센터관리자</span><span class="ctr">${esc(center(cid()).name)}</span>
        <span class="me">${esc(member(me()).name)}님 ${roleChip()}</span></div>
      <div class="layout"><div class="drawer-bg" onclick="document.body.classList.remove('dopen')"></div><nav class="side">${sideHtml(route)}</nav><main class="main">${body}</main></div>`;
    document.body.classList.remove("dopen");
  }

  const denied = (what) => `<div class="card"><h1 style="font-size:20px;margin-bottom:8px">볼 수 없는 메뉴예요</h1>
    <p class="muted">«${esc(what)}» 열람 권한이 없어요. 필요하면 사장님께 직원그룹 권한을 요청해 주세요.</p>
    <p class="muted small" style="margin-top:8px">주소를 직접 입력해도 같은 검사를 거쳐요 — 서버 API 도 403 으로 거절해요.</p></div>`;

  // ── 일반 메뉴(내용은 모형) — 핵심은 «보기만»일 때 수정 버튼이 막히고, 눌러도 API 가 거절한다는 것
  function vMenu(k) {
    const m = E.MENU[k]; if (!m || m.platform) return denied(k || "?");
    const r = E.api(S(), me(), cid(), "menu.read", { menu: k });
    if (!r.ok) return denied(m.name);
    const canEdit = lv(k) >= 2;
    const rows = k === "mem_center"
      ? [["김민수", "3개월권 · 12/31 만료"], ["이서연", "PT 10회 · 6회 남음"], ["박지후", "1개월권 · 12/05 만료"]]
      : [["항목 1", "예시 내용"], ["항목 2", "예시 내용"], ["항목 3", "예시 내용"]];
    const lesson = k === "lesson" ? `<div class="notice">레슨 화면은 <b>레슨 시험판</b>에 있어요 — 레슨 메뉴는 이제 <b>«선생님»</b>만 다루고, 직원은 «직원 관리»에서 다뤄요.
      <a href="${LESSON_URL}" target="_blank" rel="noopener" style="font-weight:700">레슨 › 선생님 화면 열기 ›</a></div>` : "";
    return `<div class="ph"><div><h1>${esc(m.name)}</h1><div class="sub">${canEdit ? "보기·수정 모두 가능해요" : "보기만 할 수 있어요 — 수정 버튼은 잠겨 있어요"}</div></div>
      <button class="b pri" ${canEdit ? "" : "disabled"} onclick="App.menuSave('${k}')">새로 만들기</button></div>
      ${canEdit ? "" : `<div class="notice lock">🔒 <b>보기만</b> 권한이에요. 수정하려면 사장님께 직원그룹 권한을 요청해 주세요.</div>`}
      ${lesson}
      <div class="card"><table class="mock">${rows.map(([a, b]) => `<tr><td class="nm">${a}</td><td class="muted">${b}</td>
        <td style="text-align:right"><button class="b sm sec" ${canEdit ? "" : "disabled"} onclick="App.menuSave('${k}')">수정</button></td></tr>`).join("")}</table></div>`;
  }

  // ── 직원 목록
  let fRole = "all", fQ = "";
  function peopleRows() {
    const c = cid();
    const map = new Map();
    S().affils.filter((a) => a.centerId === c && ["active", "invited"].includes(a.status)).forEach((a) => {
      if (!map.has(a.memberId)) map.set(a.memberId, []);
      map.get(a.memberId).push(a);
    });
    return [...map.entries()].map(([uid, list]) => {
      const owner = list.find((a) => a.role === "owner" && a.status === "active");
      const staff = list.find((a) => a.role === "staff");
      const teacher = list.find((a) => a.role === "teacher");
      const order = owner ? 0 : staff && staff.status === "active" ? 1 : teacher && teacher.status === "active" ? 2 : 3;
      return { uid, m: member(uid), owner, staff, teacher, order };
    }).sort((a, b) => a.order - b.order || a.m.name.localeCompare(b.m.name, "ko"));
  }
  function staffTabs(on) {
    const ng = S().groups.filter((g) => g.centerId === cid()).length;
    return `<div class="tabs"><a href="#/staff" class="${on === "list" ? "on" : ""}">직원 목록</a><a href="#/staff/groups" class="${on === "groups" ? "on" : ""}">직원그룹 ${ng}</a></div>`;
  }
  function groupSelect(a, editable) {
    const gs = S().groups.filter((g) => g.centerId === cid());
    if (!editable) { const g = gs.find((x) => x.id === a.groupId); return g ? esc(g.name) : `<span class="muted">그룹 없음</span>`; }
    return `<select class="in" style="height:32px" onchange="App.setGroup('${a.id}', this.value)" aria-label="직원그룹">
      <option value="">그룹 없음 (메뉴 안 보임)</option>${gs.map((g) => `<option value="${g.id}"${g.id === a.groupId ? " selected" : ""}>${esc(g.name)}</option>`).join("")}</select>`;
  }
  function vStaff() {
    if (lv("staff") < 1) return denied("직원 관리");
    const canEdit = lv("staff") >= 2;
    let rows = peopleRows();
    if (fRole !== "all") rows = rows.filter((r) => fRole === "owner" ? r.owner : fRole === "staff" ? r.staff && r.staff.status === "active" : fRole === "teacher" ? r.teacher && r.teacher.status === "active" : (r.staff && r.staff.status === "invited") || (r.teacher && r.teacher.status === "invited"));
    if (fQ) rows = rows.filter((r) => (r.m.name + r.m.phone).includes(fQ));
    const badges = (r) => [r.owner ? `<span class="chip c-owner">사장님</span>` : "",
      r.staff ? `<span class="chip ${r.staff.status === "invited" ? "c-wait" : "c-staff"}">직원${r.staff.status === "invited" ? " · 수락 대기" : ""}</span>` : "",
      r.teacher ? `<span class="chip ${r.teacher.status === "invited" ? "c-wait" : "c-teacher"}">선생님${r.teacher.status === "invited" ? " · 수락 대기" : ""}${r.teacher.subject ? " · " + esc(r.teacher.subject) : ""}</span>` : ""].join(" ");
    const groupCell = (r) => r.owner ? `<b>사장님</b> <span class="muted small">모든 권한 · 고정</span>`
      : r.staff ? groupSelect(r.staff, canEdit && r.uid !== me())
      : `<span class="muted small">센터 메뉴 없음 · 레슨 › 선생님 화면만</span>`;
    const since = (r) => { const a = r.owner || r.staff || r.teacher; return a.status === "invited" ? `${a.invitedAt} 초대` : (a.startedAt || "") + (a.source === "platform" ? " · 플랫폼 지정" : a.source === "legacy_direct" ? " · 번호 등록(이관)" : ""); };
    const acts = (r) => {
      if (!canEdit) return "";
      if (r.owner) return `<span class="muted small">플랫폼만 변경</span>`;
      if (r.staff && r.staff.status === "invited") return `<button class="b sm sec" onclick="App.cancelInvite('${r.staff.id}')">초대 취소</button>`;
      if (r.staff && r.uid !== me()) return `<button class="b sm sec" onclick="App.removeAsk('${r.staff.id}')">직원 해제</button>`;
      if (!r.staff && r.teacher && r.teacher.status === "active") return `<button class="b sm sec" onclick="App.inviteAsk('${r.m.phone}')">직원으로도 초대</button>`;
      return "";
    };
    const cnt = (f) => peopleRows().filter(f).length;
    const fc = (k, t, n) => `<button class="fchip${fRole === k ? " on" : ""}" onclick="App.fRole('${k}')">${t} ${n}</button>`;
    return `<div class="ph"><div><h1>직원 관리</h1><div class="sub">${esc(center(cid()).name)} · 직원은 여기 한 곳에서 초대하고 직원그룹(직함)을 정해요. 선생님은 «선생님» 표시로 함께 보여요.</div></div>
      ${canEdit ? `<button class="b pri" onclick="App.inviteAsk('')">+ 직원 추가</button>` : ""}</div>
      ${staffTabs("list")}
      ${canEdit ? "" : `<div class="notice lock">🔒 직원 관리 <b>보기만</b> 권한이에요. 그룹 지정·초대·해제는 할 수 없어요.</div>`}
      <div class="filters"><input class="in w" placeholder="이름·휴대폰 검색" value="${esc(fQ)}" oninput="App.fQ(this.value)" id="fq">
        ${fc("all", "전체", cnt(() => true))}${fc("owner", "사장님", cnt((r) => r.owner))}${fc("staff", "직원", cnt((r) => r.staff && r.staff.status === "active"))}${fc("teacher", "선생님", cnt((r) => r.teacher && r.teacher.status === "active"))}${fc("wait", "수락 대기", cnt((r) => (r.staff && r.staff.status === "invited") || (r.teacher && r.teacher.status === "invited")))}</div>
      <table class="t stf"><thead><tr><th>이름</th><th>휴대폰</th><th>역할</th><th>직원그룹(직함)</th><th>등록</th><th></th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td class="nm">${esc(r.m.name)}${r.uid === me() ? ` <span class="muted small">(나)</span>` : ""}</td><td>${esc(r.m.phone)}</td><td>${badges(r)}</td><td>${groupCell(r)}</td><td class="muted small">${since(r)}</td><td style="text-align:right">${acts(r)}</td></tr>`).join("") || `<tr><td colspan="6" class="muted">해당하는 사람이 없어요.</td></tr>`}
      </tbody></table>
      <div class="scards">${rows.map((r) => `<div class="sc"><div class="r1"><span class="nm">${esc(r.m.name)}</span>${r.uid === me() ? `<span class="muted small">(나)</span>` : ""} ${badges(r)}</div>
        <div class="r2 muted small">${esc(r.m.phone)} · ${since(r)}</div>
        <div class="r3"><span class="small" style="flex:1;min-width:150px">${groupCell(r)}</span>${acts(r)}</div></div>`).join("") || `<div class="muted">해당하는 사람이 없어요.</div>`}</div>
      <p class="muted small" style="margin-top:10px">선생님 초대·해제는 <a href="${LESSON_URL}" target="_blank" rel="noopener">레슨 › 선생님</a>에서 해요. 사장님은 플랫폼이 지정하고, 내 센터의 모든 메뉴를 쓸 수 있어요(바꿀 수 없음).</p>`;
  }

  // ── 직원그룹 목록
  function permSummary(perms) {
    const n = { none: 0, view: 0, edit: 0 }; E.CENTER_KEYS.forEach((k) => { n[perms[k] || "none"]++; });
    return n;
  }
  function vGroups() {
    if (lv("staff") < 1) return denied("직원 관리");
    const canEdit = lv("staff") >= 2;
    const gs = S().groups.filter((g) => g.centerId === cid());
    const T = E.CENTER_KEYS.length;
    const card = (g) => { const n = permSummary(g.perms); const ms = E.groupMembers(S(), g.id);
      return `<div class="card gcard"><div class="gh"><span class="gn">${esc(g.name)}</span><span class="chip c-gray">${ms.length}명</span></div>
        <div class="bar"><i style="width:${n.edit / T * 100}%;background:var(--pink)"></i><i style="width:${n.view / T * 100}%;background:#8FB2F5"></i></div>
        <div class="sumline">수정까지 ${n.edit} · 보기만 ${n.view} · 안 보임 ${n.none}</div>
        <div class="muted small">${ms.length ? ms.map((a) => esc(member(a.memberId).name) + (a.status === "invited" ? "(수락 대기)" : "")).join(", ") : "아직 이 그룹 직원이 없어요"}</div>
        <div><a class="b sm sec" href="#/staff/groups/${g.id}" style="text-decoration:none">${canEdit ? "권한 수정" : "권한 보기"}</a></div></div>`; };
    return `<div class="ph"><div><h1>직원 관리</h1><div class="sub">직원그룹 = 센터가 정하는 직함(점장·매니저·알바 등)과 그 직함이 쓸 수 있는 메뉴예요. 직원마다 그룹을 하나 정해요.</div></div>
      ${canEdit ? `<a class="b pri" href="#/staff/groups/new" style="text-decoration:none">+ 직원그룹 만들기</a>` : ""}</div>
      ${staffTabs("groups")}
      <div class="card fix gcard"><div class="gh"><span class="gn">사장님</span><span class="chip c-owner">고정</span></div>
        <div class="bar"><i style="width:100%;background:var(--pink)"></i></div>
        <div class="sumline">내 센터 모든 메뉴 수정까지 · 플랫폼 관리자 전용 메뉴만 제외</div>
        <div class="muted small">플랫폼이 지정해요. 직원그룹이 아니라서 누구도 권한을 줄이거나 지울 수 없어요.</div></div>
      <div class="grid2">${gs.map(card).join("") || `<div class="muted">아직 직원그룹이 없어요.</div>`}</div>`;
  }

  // ── 직원그룹 만들기·수정 — 한 표에서 메뉴마다 3단, 묶음 단위 한 번에
  let draft = null;
  function segHtml(cur, onclick, disabled, mixed) {
    return `<div class="seg${mixed ? " mix" : ""}" role="radiogroup"${disabled ? ' aria-disabled="true"' : ""}>${["none", "view", "edit"].map((v, i) =>
      `<button type="button" role="radio" aria-checked="${cur === v}" class="${cur === v && !mixed ? "on l" + i : ""}" onclick="${onclick}('${v}')">${E.LV_NAME[v]}</button>`).join("")}</div>`;
  }
  function vGroupEdit(id) {
    if (lv("staff") < 1) return denied("직원 관리");
    const isNew = id === "new";
    const g = isNew ? null : S().groups.find((x) => x.id === id && x.centerId === cid());
    if (!isNew && !g) return `<div class="card">이 센터의 직원그룹이 아니에요.</div>`;
    if (isNew && lv("staff") < 2) return denied("직원그룹 만들기");
    if (!draft || draft.id !== id) draft = { id, name: g ? g.name : "", perms: Object.assign(E.NONE(), g ? g.perms : {}) };
    const st = E.staffAffil(S(), me(), cid());
    const own = st && g && st.groupId === g.id;
    const ro = lv("staff") < 2 || own;
    const myP = P();
    const elevated = E.isOwner(S(), me(), cid()) || E.isPlatform(S(), me());
    const capped = (k, v) => !elevated && E.LV[v] > E.LV[myP[k]];
    const ms = g ? E.groupMembers(S(), g.id) : [];
    let tbl = "";
    E.BUNDLES.forEach((b) => {
      const vals = b.items.map(([k]) => draft.perms[k]);
      const same = vals.every((v) => v === vals[0]);
      const n = { none: 0, view: 0, edit: 0 }; vals.forEach((v) => { n[v]++; });
      tbl += `<div class="bh"><span class="bn">${b.name}<small>${b.items.length}개 메뉴 · ${same ? "전체 " + E.LV_NAME[vals[0]] : `수정 ${n.edit} · 보기 ${n.view} · 안 보임 ${n.none}`}</small></span>
        ${segHtml(same ? vals[0] : "", `App.setBundle.bind(null,'${b.key}')`, ro, !same)}</div>`;
      b.items.forEach(([k, nm]) => {
        tbl += `<div class="ir"><span class="in2">${nm}${capped(k, "view") ? ` <span class="muted small">(내 권한 밖)</span>` : ""}</span>${segHtml(draft.perms[k], `App.setPerm.bind(null,'${k}')`, ro)}</div>`;
      });
    });
    return `<div class="ph"><div><h1>${isNew ? "직원그룹 만들기" : esc(g.name)}</h1><div class="sub">${isNew ? "직함 이름을 정하고, 메뉴마다 어디까지 쓸 수 있는지 골라요." : `이 그룹 직원 ${ms.length}명${ms.length ? " — " + ms.map((a) => esc(member(a.memberId).name)).join(", ") : ""}`}</div></div>
      <a class="b sec" href="#/staff/groups" style="text-decoration:none">‹ 그룹 목록</a></div>
      ${own ? `<div class="notice lock">🔒 내가 속한 그룹이라 직접 고칠 수 없어요(스스로 권한을 올리는 것 방지). 사장님께 요청해 주세요.</div>` : ro ? `<div class="notice lock">🔒 직원 관리 <b>보기만</b> 권한이라 고칠 수 없어요.</div>` : ""}
      ${!elevated && !ro ? `<div class="notice">사장님이 아닌 직원은 <b>내 권한보다 넓은 그룹</b>은 만들거나 줄 수 없어요.</div>` : ""}
      <div class="card"><div class="field" style="margin:0"><label for="gname">직함 이름</label>
        <input class="in w" id="gname" maxlength="20" placeholder="예: 점장 · 매니저 · 알바" value="${esc(draft.name)}" oninput="App.setName(this.value)" ${ro ? "disabled" : ""}>
        <div class="hint">센터가 자유롭게 정해요(20자까지). 직원 목록에 이 이름으로 보여요.</div></div></div>
      <div class="legend"><span><b>안 보임</b> 메뉴가 안 보여요</span><span><b style="color:var(--blue)">보기만</b> 열어 볼 수만 있어요</span><span><b style="color:var(--pink-s)">수정까지</b> 보기 + 만들기·고치기·지우기 (수정을 고르면 보기는 자동 포함)</span></div>
      <div class="pt">${tbl}</div>
      <p class="muted small" style="margin-top:8px">플랫폼 관리자 전용 메뉴(센터 등록·사장님 지정, 수수료·정산 기준 등)는 이 표에 없어요 — 어떤 그룹에도 줄 수 없어요.</p>
      ${ro ? "" : `<div class="footbar">${!isNew ? `<button class="b dan" onclick="App.delAsk('${g.id}')">그룹 삭제</button>` : ""}<span class="sp"></span>
        <a class="b sec" href="#/staff/groups" style="text-decoration:none" onclick="App.dropDraft()">취소</a>
        <button class="b pri" onclick="App.saveGroup()">${isNew ? "직원그룹 만들기" : "저장"}</button></div>`}`;
  }

  // ── 내 초대함 — 초대→수락 하나로 통일
  function vInvites() {
    const inv = S().affils.filter((a) => a.memberId === me() && a.status === "invited");
    const label = (a) => a.role === "staff" ? (() => { const g = S().groups.find((x) => x.id === a.groupId); return `직원${g ? " · " + esc(g.name) : ""}`; })() : `선생님${a.subject ? " · " + esc(a.subject) : ""}`;
    return `<div class="ph"><div><h1>내 초대함</h1><div class="sub">${esc(member(me()).name)} 계정 앱에 뜨는 초대예요. 수락해야 소속돼요(상호 동의).</div></div></div>
      ${inv.map((a) => `<div class="card"><b>${esc(center(a.centerId).name)}</b> <span class="chip ${a.role === "staff" ? "c-staff" : "c-teacher"}">${label(a)}</span>
        <div class="muted small" style="margin-top:4px">${a.invitedAt} 초대</div>
        <div style="display:flex;gap:8px;margin-top:10px"><button class="b sec" onclick="App.decline('${a.id}')">거절</button><button class="b pri" onclick="App.accept('${a.id}')">수락</button></div></div>`).join("")
      || `<div class="card muted">받은 초대가 없어요. 위 «로그인»에서 초대받은 계정(최신입·한도윤·강다온)을 골라 보세요.</div>`}`;
  }

  // ── 플랫폼 관리자 전용
  function vPlatform(k) {
    const r = E.api(S(), me(), cid(), "platform.read", {});
    if (!r.ok) return denied(E.MENU[k] ? E.MENU[k].name : "플랫폼 메뉴");
    if (k === "p_migration") return vMigration();
    if (k === "p_owner") {
      const owners = S().affils.filter((a) => a.centerId === cid() && a.role === "owner" && a.status === "active");
      return `<div class="ph"><div><h1>센터 등록·사장님 지정</h1><div class="sub">${esc(center(cid()).name)} · 사장님 지정·해제는 플랫폼 관리자만 할 수 있어요.</div></div></div>
        <div class="card">${owners.map((a) => `<div class="api-row"><b>${esc(member(a.memberId).name)}</b><span class="muted">${esc(member(a.memberId).phone)}</span><span class="chip c-owner">사장님</span><span style="flex:1"></span><button class="b sm sec" onclick="App.ownerRevoke('${a.id}')">사장님 해제</button></div>`).join("")}</div>`;
    }
    return `<div class="ph"><div><h1>${esc(E.MENU[k].name)}</h1><div class="sub">플랫폼 관리자 전용 메뉴(모형)</div></div></div><div class="card muted">센터 쪽 화면·직원그룹 표에는 나오지 않는 메뉴예요.</div>`;
  }
  function vMigration() {
    const rows = ST.rows;
    const V = { same: "같음", owner_rule: "사장님 규칙으로 넓어짐(의도)", narrowed: "좁아짐 ⚠", widened: "넓어짐 ⚠" };
    const cnt = (v) => rows.filter((r) => r.verdict === v).length;
    return `<div class="ph"><div><h1>직원 데이터 이관 대조표</h1><div class="sub">기존(센터직원·직원그룹·레슨 소속·플랫폼 사장님) → 새 구조. 사람×센터마다 메뉴 ${E.CENTER_KEYS.length}줄을 비교했어요.</div></div></div>
      <div class="notice">대상 ${rows.length}명 · 같음 <b>${cnt("same")}</b> · 사장님 규칙으로 넓어짐 <b>${cnt("owner_rule")}</b> · 좁아짐 <b>${cnt("narrowed")}</b> · 그 밖에 넓어짐 <b>${cnt("widened")}</b></div>
      <div style="overflow-x:auto"><table class="t"><thead><tr><th>센터</th><th>이름</th><th>이전</th><th>새 구조</th><th>결과</th><th>바뀐 메뉴</th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td>${esc(center(r.centerId).name)}</td><td class="nm">${esc(member(r.memberId).name)}</td><td class="small">${esc(r.beforeLabel)}</td><td class="small">${esc(r.afterLabel)}</td>
        <td><span class="vt v-${r.verdict}">${V[r.verdict]}</span></td><td class="small">${r.changes.map((c) => `${esc(c.name)}: ${E.LV_NAME[c.before]} → ${E.LV_NAME[c.after]}`).join("<br>") || "-"}</td></tr>`).join("")}
      </tbody></table></div>`;
  }

  // ── API 직접 호출 시험(시험판 도구) — 화면 버튼 없이 «서버»에 바로 요청
  function apiCases() {
    const c = cid();
    const gAny = S().groups.find((g) => g.centerId === c);
    const gOther = S().groups.find((g) => g.centerId !== c);
    const ownerAf = S().affils.find((a) => a.centerId === c && a.role === "owner" && a.status === "active");
    const staffAf = S().affils.find((a) => a.centerId === c && a.role === "staff" && a.status === "active" && a.memberId !== me());
    const ALLP = E.ALL_EDIT();
    return [
      ["회원 메뉴 보기", "menu.read", { menu: "mem_center" }],
      ["회원 정보 수정", "menu.write", { menu: "mem_center" }],
      ["정산관리 보기", "menu.read", { menu: "settle" }],
      ["직원 목록 보기", "staff.list", {}],
      ["직원 초대 (최신입)", "staff.invite", { phone: "010-3000-0009", groupId: gAny && gAny.id }],
      ["모든 권한 그룹 만들기", "group.create", { name: "몰래만든그룹" + Math.floor(Math.random() * 1000), perms: ALLP }],
      ["사장님 그룹 바꾸기", "staff.setGroup", { affilId: ownerAf && ownerAf.id, groupId: gAny && gAny.id }],
      ["사장님 해제", "staff.remove", { affilId: ownerAf && ownerAf.id }],
      ["다른 직원 그룹 → 다른 센터 그룹", "staff.setGroup", { affilId: staffAf && staffAf.id, groupId: gOther && gOther.id }],
      ["다른 센터 그룹 지우기", "group.delete", { groupId: gOther && gOther.id, moveTo: "none" }],
      ["레슨에서 «직원» 초대", "teacher.invite", { phone: "010-3000-0009", role: "staff" }],
      ["플랫폼: 사장님 지정", "owner.assign", { memberId: "m_new" }],
    ];
  }
  let apiOut = {};
  function vApiTest() {
    return `<div class="ph"><div><h1>API 직접 호출 시험</h1><div class="sub">화면 버튼을 거치지 않고 «서버 API»에 바로 요청해요. 지금 로그인: <b>${esc(member(me()).name)}</b> ${roleChip()} · ${esc(center(cid()).name)}</div></div></div>
      <div class="notice">실서비스에서는 이 검사(engine.js <code>api()</code>)를 서버가 해요. 성공하면 실제로 데이터가 바뀌니, 끝나면 «처음 상태로»를 눌러 주세요.</div>
      <div class="card">${apiCases().map(([t, a, p], i) => `<div class="api-row"><button class="b sm sec" onclick="App.apiRun(${i})">보내기</button><b>${t}</b><code>${a}</code>
        ${apiOut[i] ? `<span class="res ${apiOut[i].ok ? "ok" : "no"}">${apiOut[i].status} ${esc(apiOut[i].error || "OK")}</span>` : ""}</div>`).join("")}</div>`;
  }

  // ── 모달
  function modal(html) { const d = document.createElement("div"); d.className = "modal-bg"; d.innerHTML = `<div class="modal" role="dialog">${html}</div>`;
    d.addEventListener("click", (e) => { if (e.target === d) d.remove(); }); document.body.appendChild(d); }
  const closeModal = () => { const d = document.querySelector(".modal-bg"); if (d) d.remove(); };

  window.App = {
    who(v) { const [u, c] = v.split("@"); ST.actor = u; ST.center = c; draft = null; apiOut = {}; fRole = "all"; fQ = ""; closeModal(); save(); render(); },
    reset() { ST = fresh(); draft = null; apiOut = {}; fRole = "all"; fQ = ""; closeModal(); save(); location.hash = "#/staff"; render(); toast("처음 상태(이관 직후)로 되돌렸어요"); },
    menuSave(k) { call("menu.write", { menu: k }, "저장했어요(모형)"); },
    fRole(k) { fRole = k; render(); },
    fQ(v) { fQ = v; render(); const el = document.getElementById("fq"); if (el) { el.focus(); el.setSelectionRange(v.length, v.length); } },
    setGroup(afId, gid) { call("staff.setGroup", { affilId: afId, groupId: gid || null }, "직원그룹을 바꿨어요"); render(); },
    cancelInvite(afId) { call("staff.cancelInvite", { affilId: afId }, "초대를 취소했어요"); render(); },
    removeAsk(afId) {
      const a = S().affils.find((x) => x.id === afId);
      modal(`<h2>직원 해제</h2><p>${esc(member(a.memberId).name)}님을 이 센터 직원에서 해제할까요?</p><p class="muted small" style="margin-top:6px">기록은 지워지지 않고 «지난 소속»으로 남아요.</p>
        <div class="acts"><button class="b sec" onclick="App.closeModal()">취소</button><button class="b dan" onclick="App.remove('${afId}')">해제</button></div>`);
    },
    remove(afId) { closeModal(); call("staff.remove", { affilId: afId }, "직원에서 해제했어요"); render(); },
    inviteAsk(phone) {
      const gs = S().groups.filter((g) => g.centerId === cid());
      modal(`<h2>직원 추가</h2>
        <div class="field"><label for="iv-phone">휴대폰 번호 (니짐내짐 계정)</label><input class="in" style="width:100%" id="iv-phone" placeholder="010-0000-0000" value="${esc(phone)}"></div>
        <div class="field"><label for="iv-group">직원그룹(직함)</label><select class="in" style="width:100%" id="iv-group">${gs.map((g) => `<option value="${g.id}">${esc(g.name)}</option>`).join("")}<option value="">나중에 정하기 (그때까지 메뉴 안 보임)</option></select></div>
        <p class="muted small">초대가 상대 니짐내짐 앱에 가요. <b>상대가 수락하면</b> 직원으로 등록돼요.</p>
        <div class="acts"><button class="b sec" onclick="App.closeModal()">취소</button><button class="b pri" onclick="App.invite()">직원 추가</button></div>`);
    },
    invite() {
      const phone = document.getElementById("iv-phone").value.trim(); const g = document.getElementById("iv-group").value;
      const r = call("staff.invite", { phone, groupId: g || null }, "초대를 보냈어요 — 수락하면 직원으로 등록돼요");
      if (r.ok) { closeModal(); fRole = "wait"; render(); }
    },
    closeModal,
    setName(v) { draft.name = v; },
    setPerm(k, v) { draft.perms[k] = v; render(); },
    setBundle(bk, v) { E.BUNDLES.find((b) => b.key === bk).items.forEach(([k]) => { draft.perms[k] = v; }); render(); },
    dropDraft() { draft = null; },
    saveGroup() {
      const isNew = draft.id === "new";
      const r = isNew ? call("group.create", { name: draft.name, perms: draft.perms }, "직원그룹을 만들었어요")
        : call("group.update", { groupId: draft.id, name: draft.name, perms: draft.perms }, "저장했어요");
      if (r.ok) { draft = null; location.hash = "#/staff/groups"; render(); }
    },
    delAsk(gid) {
      const g = S().groups.find((x) => x.id === gid); const ms = E.groupMembers(S(), gid);
      const others = S().groups.filter((x) => x.centerId === cid() && x.id !== gid);
      modal(`<h2>«${esc(g.name)}» 그룹 삭제</h2>${ms.length ? `<p>이 그룹에 <b>${ms.length}명</b>(${ms.map((a) => esc(member(a.memberId).name)).join(", ")})이 있어요. 삭제하기 전에 옮길 그룹을 골라 주세요.</p>
        <div class="field" style="margin-top:12px"><label for="mv">옮길 그룹</label><select class="in" style="width:100%" id="mv"><option value="">골라 주세요</option>${others.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join("")}<option value="none">그룹 없음 (메뉴 안 보임)</option></select></div>`
        : `<p>이 그룹에 직원이 없어요. 바로 삭제할게요.</p>`}
        <div class="acts"><button class="b sec" onclick="App.closeModal()">취소</button><button class="b dan" onclick="App.del('${gid}')">삭제</button></div>`);
    },
    del(gid) {
      const sel = document.getElementById("mv");
      if (sel && !sel.value) { toast("옮길 그룹을 골라 주세요", true); return; }
      const r = call("group.delete", { groupId: gid, moveTo: sel ? sel.value : undefined }, "그룹을 삭제했어요");
      if (r.ok) { closeModal(); draft = null; location.hash = "#/staff/groups"; render(); }
    },
    accept(afId) { call("invite.accept", { affilId: afId }, "수락했어요 — 이제 소속이에요"); render(); },
    decline(afId) { call("invite.decline", { affilId: afId }, "거절했어요"); render(); },
    ownerRevoke(afId) { call("owner.revoke", { affilId: afId }, "사장님 지정을 해제했어요"); render(); },
    apiRun(i) { const [, a, p] = apiCases()[i]; const r = E.api(S(), me(), cid(), a, p); if (r.ok) save(); apiOut[i] = r; render(); },
  };
  window.addEventListener("hashchange", () => { closeModal(); render(); window.scrollTo(0, 0); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });
  render();
})();
