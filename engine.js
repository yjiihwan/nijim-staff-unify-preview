/* 니짐내짐 직원·직원그룹 권한 엔진 — 화면과 «서버 API»가 같은 함수로 판정한다.
   실서비스 이식 시 이 파일의 can()/api() 규칙을 서버 미들웨어로 옮기면 된다(브라우저 판정은 보조). */
(function (root) {
  "use strict";

  // 권한 표의 줄 = 메뉴(또는 기능). 기존 화면 체크박스 28개(부모 4개 포함)를 «실제로 열리는 화면» 24줄로 정리.
  const BUNDLES = [
    { key: "basic", name: "기본", items: [["home", "홈"], ["stats", "통계"], ["qr", "센터QR게시&안내물"], ["link", "링크 공유"]] },
    { key: "money", name: "매출·정산", items: [["sales", "매출 관리"], ["settle", "정산관리"], ["subs", "구독관리"]] },
    { key: "member", name: "회원 관리", items: [["mem_center", "센터회원"], ["mem_approve", "멤버십승인 요청"], ["mem_expired", "만료회원"]] },
    { key: "ops", name: "센터 운영", items: [["center_info", "센터정보&상품판매 관리"], ["hours", "영업시간 관리"], ["entry", "출입 관리"],
      ["clean", "센터 청소 관리"], ["auto", "센터 자동화 관리"], ["etc_service", "기타서비스 관리"], ["norder", "N-ORDER"]] },
    { key: "people", name: "직원·레슨", items: [["staff", "직원 관리"], ["lesson", "레슨 관리"]] },
    { key: "promo", name: "홍보·소통", items: [["event", "할인이벤트&체험권"], ["coupon", "할인 쿠폰"], ["notice", "공지사항 관리"], ["sms", "문자발송 관리"]] },
    { key: "rule", name: "규정·계약", items: [["contract", "계약서 설정"]] },
  ];
  // 플랫폼 관리자 전용 — 센터 쪽 누구도(사장님 포함) 볼 수 없고, 직원그룹 표에도 나오지 않는다.
  const PLATFORM_ITEMS = [["p_owner", "센터 등록·사장님 지정"], ["p_fee", "수수료·정산 기준"], ["p_review", "센터 노출 심사"], ["p_migration", "직원 데이터 이관 대조표"]];

  const MENU = {};
  BUNDLES.forEach((b) => b.items.forEach(([k, n]) => { MENU[k] = { key: k, name: n, bundle: b.key }; }));
  PLATFORM_ITEMS.forEach(([k, n]) => { MENU[k] = { key: k, name: n, bundle: "platform", platform: true }; });
  const CENTER_KEYS = BUNDLES.flatMap((b) => b.items.map(([k]) => k));
  const LV = { none: 0, view: 1, edit: 2 };
  const LV_NAME = { none: "안 보임", view: "보기만", edit: "수정까지" };

  // 수정은 열람을 포함한다 — 저장되는 값은 3단 중 하나뿐이라 «수정 O·열람 X»가 존재할 수 없다.
  function normPerms(p) {
    const out = {};
    CENTER_KEYS.forEach((k) => { const v = p && p[k]; out[k] = v === "edit" || v === "view" ? v : "none"; });
    return out;
  }
  const ALL_EDIT = () => Object.fromEntries(CENTER_KEYS.map((k) => [k, "edit"]));
  const NONE = () => Object.fromEntries(CENTER_KEYS.map((k) => [k, "none"]));

  const isPlatform = (S, uid) => (S.platformAdmins || []).includes(uid);
  const activeAffils = (S, uid, cid) => S.affils.filter((a) => a.memberId === uid && a.centerId === cid && a.status === "active");
  const isOwner = (S, uid, cid) => activeAffils(S, uid, cid).some((a) => a.role === "owner");
  const staffAffil = (S, uid, cid) => activeAffils(S, uid, cid).find((a) => a.role === "staff");
  const groupById = (S, gid) => S.groups.find((g) => g.id === gid);

  // 한 사람의 한 센터 권한 — 화면 메뉴·버튼과 API 가 모두 이 결과만 본다.
  function permsOf(S, uid, cid) {
    if (isPlatform(S, uid)) {
      const p = ALL_EDIT(); PLATFORM_ITEMS.forEach(([k]) => { p[k] = "edit"; }); return p;
    }
    if (isOwner(S, uid, cid)) return ALL_EDIT();
    const st = staffAffil(S, uid, cid);
    if (!st || !st.groupId) return NONE();
    const g = groupById(S, st.groupId);
    if (!g || g.centerId !== cid) return NONE(); // 다른 센터 그룹이 붙어 있어도 무효
    return normPerms(g.perms);
  }
  const level = (S, uid, cid, key) => LV[(permsOf(S, uid, cid)[key]) || "none"];
  const can = (S, uid, cid, key, need) => level(S, uid, cid, key) >= LV[need];
  // a ⊆ b : a 의 모든 메뉴 단계가 b 이하
  const within = (a, b) => CENTER_KEYS.every((k) => LV[a[k] || "none"] <= LV[b[k] || "none"]);

  function roleOf(S, uid, cid) {
    if (isPlatform(S, uid)) return "platform";
    if (isOwner(S, uid, cid)) return "owner";
    if (staffAffil(S, uid, cid)) return "staff";
    if (activeAffils(S, uid, cid).some((a) => a.role === "teacher")) return "teacher";
    return "none";
  }

  // ── «서버 API» ── 모든 변경은 여기로만. 화면에서 버튼을 숨겨도 이 검사가 진짜 문이다.
  // 반환 { ok, status, error, data }. status 는 HTTP 와 같은 뜻(403 권한 없음·404 없음/다른 센터·409 충돌·400 잘못된 값).
  const ROUTES = {
    "menu.read": { need: (p) => [p.menu, "view"] },
    "menu.write": { need: (p) => [p.menu, "edit"] },
    "staff.list": { need: () => ["staff", "view"] },
    "staff.invite": { need: () => ["staff", "edit"] },
    "staff.setGroup": { need: () => ["staff", "edit"] },
    "staff.remove": { need: () => ["staff", "edit"] },
    "staff.cancelInvite": { need: () => ["staff", "edit"] },
    "group.list": { need: () => ["staff", "view"] },
    "group.create": { need: () => ["staff", "edit"] },
    "group.update": { need: () => ["staff", "edit"] },
    "group.delete": { need: () => ["staff", "edit"] },
    "teacher.invite": { need: () => ["lesson", "edit"] },
    "invite.accept": { self: true },
    "invite.decline": { self: true },
    "owner.assign": { platform: true },
    "owner.revoke": { platform: true },
    "platform.read": { platform: true },
  };
  const R = (status, error, data) => ({ ok: status === 200, status, error: error || null, data: data == null ? null : data });
  let seq = 1000;
  const nid = (p) => p + (++seq) + Math.random().toString(36).slice(2, 5);
  const today = () => new Date().toISOString().slice(0, 10);

  function api(S, actor, cid, action, p) {
    p = p || {};
    const rt = ROUTES[action];
    if (!rt) return R(404, "없는 기능이에요");
    if (rt.platform) {
      if (!isPlatform(S, actor)) return R(403, "플랫폼 관리자만 할 수 있어요");
    } else if (!rt.self) {
      if (!S.centers.some((c) => c.id === cid)) return R(404, "센터를 찾을 수 없어요");
      const [menu, need] = rt.need(p);
      if (!MENU[menu] || MENU[menu].platform && !isPlatform(S, actor)) return R(403, "이 센터에서 쓸 수 없는 메뉴예요");
      if (!can(S, actor, cid, menu, need)) return R(403, `«${MENU[menu].name}» ${need === "edit" ? "수정" : "열람"} 권한이 없어요`);
    }
    return HANDLERS[action](S, actor, cid, p);
  }

  const actorPerms = (S, actor, cid) => permsOf(S, actor, cid);
  const elevated = (S, actor, cid) => isPlatform(S, actor) || isOwner(S, actor, cid);
  // 사장님이 아닌 직원은 «자기보다 센 권한»을 만들거나 남에게 줄 수 없다(권한 상승 방지).
  function guardGrant(S, actor, cid, perms) {
    if (elevated(S, actor, cid)) return null;
    return within(perms, actorPerms(S, actor, cid)) ? null : R(403, "내 권한보다 넓은 그룹은 만들거나 줄 수 없어요");
  }
  function guardGroupInCenter(S, cid, gid) {
    const g = groupById(S, gid);
    return !g || g.centerId !== cid ? R(404, "이 센터의 직원그룹이 아니에요") : null;
  }
  function validName(S, cid, name, exceptId) {
    const n = String(name || "").trim();
    if (!n) return R(400, "직함 이름을 넣어 주세요");
    if (n.length > 20) return R(400, "직함 이름은 20자까지예요");
    if (n === "사장님") return R(400, "«사장님»은 따로 정해진 역할이라 그룹 이름으로 쓸 수 없어요");
    if (S.groups.some((g) => g.centerId === cid && g.id !== exceptId && g.name === n)) return R(409, "같은 이름의 그룹이 이미 있어요");
    return null;
  }
  const groupMembers = (S, gid) => S.affils.filter((a) => a.role === "staff" && a.groupId === gid && (a.status === "active" || a.status === "invited"));

  const HANDLERS = {
    "menu.read": (S, a, cid, p) => R(200, null, { menu: p.menu }),
    "menu.write": (S, a, cid, p) => R(200, null, { menu: p.menu, saved: true }),
    "staff.list": (S, a, cid) => R(200, null, S.affils.filter((x) => x.centerId === cid)),
    "group.list": (S, a, cid) => R(200, null, S.groups.filter((g) => g.centerId === cid)),
    "group.create": (S, a, cid, p) => {
      const e = validName(S, cid, p.name); if (e) return e;
      const perms = normPerms(p.perms);
      const ge = guardGrant(S, a, cid, perms); if (ge) return ge;
      const g = { id: nid("g"), centerId: cid, name: String(p.name).trim(), perms, createdAt: today() };
      S.groups.push(g); return R(200, null, g);
    },
    "group.update": (S, a, cid, p) => {
      const e0 = guardGroupInCenter(S, cid, p.groupId); if (e0) return e0;
      const g = groupById(S, p.groupId);
      const st = staffAffil(S, a, cid);
      if (!elevated(S, a, cid) && st && st.groupId === g.id) return R(403, "내가 속한 그룹은 직접 고칠 수 없어요");
      if (p.name != null) { const e = validName(S, cid, p.name, g.id); if (e) return e; }
      const perms = p.perms ? normPerms(p.perms) : g.perms;
      const ge = guardGrant(S, a, cid, perms); if (ge) return ge;
      if (!elevated(S, a, cid) && !within(g.perms, actorPerms(S, a, cid))) return R(403, "내 권한보다 넓은 그룹은 고칠 수 없어요");
      if (p.name != null) g.name = String(p.name).trim();
      g.perms = perms; return R(200, null, g);
    },
    "group.delete": (S, a, cid, p) => {
      const e0 = guardGroupInCenter(S, cid, p.groupId); if (e0) return e0;
      const g = groupById(S, p.groupId);
      const st = staffAffil(S, a, cid);
      if (!elevated(S, a, cid) && st && st.groupId === g.id) return R(403, "내가 속한 그룹은 지울 수 없어요");
      if (!elevated(S, a, cid) && !within(g.perms, actorPerms(S, a, cid))) return R(403, "내 권한보다 넓은 그룹은 지울 수 없어요");
      const ms = groupMembers(S, g.id);
      // 사람이 남아 있으면 옮길 곳을 꼭 고르게 한다 — 조용히 «권한 없음»이 되는 사고 방지.
      if (ms.length) {
        if (p.moveTo == null) return R(409, `이 그룹에 ${ms.length}명이 있어요. 옮길 그룹을 골라 주세요`, { count: ms.length });
        if (p.moveTo !== "none") {
          if (p.moveTo === g.id) return R(400, "지우는 그룹으로는 옮길 수 없어요");
          const e1 = guardGroupInCenter(S, cid, p.moveTo); if (e1) return e1;
          const ge = guardGrant(S, a, cid, groupById(S, p.moveTo).perms); if (ge) return ge;
        }
        ms.forEach((m) => { m.groupId = p.moveTo === "none" ? null : p.moveTo; });
      }
      S.groups.splice(S.groups.indexOf(g), 1);
      return R(200, null, { moved: ms.length });
    },
    "staff.invite": (S, a, cid, p) => {
      const m = S.members.find((x) => x.phone === p.phone || x.id === p.memberId);
      if (!m) return R(404, "그 번호로 가입한 니짐내짐 계정이 없어요");
      if (p.groupId) { const e = guardGroupInCenter(S, cid, p.groupId); if (e) return e;
        const ge = guardGrant(S, a, cid, groupById(S, p.groupId).perms); if (ge) return ge; }
      if (S.affils.some((x) => x.centerId === cid && x.memberId === m.id && (x.role === "owner" || x.role === "staff") && (x.status === "active" || x.status === "invited")))
        return R(409, "이미 이 센터 직원(또는 초대 중)이에요");
      const af = { id: nid("af"), memberId: m.id, centerId: cid, role: "staff", groupId: p.groupId || null, status: "invited", invitedAt: today(), source: "invite", invitedBy: a };
      S.affils.push(af); return R(200, null, af);
    },
    "teacher.invite": (S, a, cid, p) => {
      const m = S.members.find((x) => x.phone === p.phone || x.id === p.memberId);
      if (!m) return R(404, "그 번호로 가입한 니짐내짐 계정이 없어요");
      if (p.role && p.role !== "teacher") return R(400, "레슨 메뉴에서는 선생님만 초대해요. 직원은 직원 관리에서 초대해 주세요");
      if (S.affils.some((x) => x.centerId === cid && x.memberId === m.id && x.role === "teacher" && (x.status === "active" || x.status === "invited")))
        return R(409, "이미 이 센터 선생님(또는 초대 중)이에요");
      const af = { id: nid("af"), memberId: m.id, centerId: cid, role: "teacher", subject: p.subject || "", status: "invited", invitedAt: today(), source: "invite", invitedBy: a };
      S.affils.push(af); return R(200, null, af);
    },
    "staff.cancelInvite": (S, a, cid, p) => {
      const af = S.affils.find((x) => x.id === p.affilId);
      if (!af || af.centerId !== cid || af.role !== "staff" || af.status !== "invited") return R(404, "취소할 초대가 없어요");
      af.status = "cancelled"; return R(200, null, af);
    },
    "staff.setGroup": (S, a, cid, p) => {
      const af = S.affils.find((x) => x.id === p.affilId);
      if (!af || af.centerId !== cid) return R(404, "이 센터 직원이 아니에요");
      if (af.role === "owner") return R(403, "사장님 권한은 바꿀 수 없어요(플랫폼이 지정한 고정 권한)");
      if (af.role !== "staff") return R(400, "직원에게만 그룹을 정할 수 있어요");
      if (!elevated(S, a, cid) && af.memberId === a) return R(403, "내 그룹은 직접 바꿀 수 없어요");
      if (!elevated(S, a, cid) && af.groupId && !within(groupById(S, af.groupId).perms, actorPerms(S, a, cid))) return R(403, "나보다 권한이 넓은 직원의 그룹은 바꿀 수 없어요");
      if (p.groupId) { const e = guardGroupInCenter(S, cid, p.groupId); if (e) return e;
        const ge = guardGrant(S, a, cid, groupById(S, p.groupId).perms); if (ge) return ge; }
      af.groupId = p.groupId || null; return R(200, null, af);
    },
    "staff.remove": (S, a, cid, p) => {
      const af = S.affils.find((x) => x.id === p.affilId);
      if (!af || af.centerId !== cid || af.status !== "active") return R(404, "이 센터 재직 직원이 아니에요");
      if (af.role === "owner") return R(403, "사장님은 해제할 수 없어요(플랫폼 관리자만 가능)");
      if (af.role !== "staff") return R(400, "선생님 해제는 레슨 › 선생님에서 해요");
      if (!elevated(S, a, cid) && af.memberId === a) return R(403, "나를 직접 해제할 수 없어요");
      if (!elevated(S, a, cid) && af.groupId && !within(groupById(S, af.groupId).perms, actorPerms(S, a, cid))) return R(403, "나보다 권한이 넓은 직원은 해제할 수 없어요");
      af.status = "left"; af.endedAt = today(); af.endedBy = "center"; return R(200, null, af);
    },
    "invite.accept": (S, a, cid, p) => {
      const af = S.affils.find((x) => x.id === p.affilId);
      if (!af || af.memberId !== a || af.status !== "invited") return R(404, "받은 초대가 없어요");
      af.status = "active"; af.startedAt = today(); return R(200, null, af);
    },
    "invite.decline": (S, a, cid, p) => {
      const af = S.affils.find((x) => x.id === p.affilId);
      if (!af || af.memberId !== a || af.status !== "invited") return R(404, "받은 초대가 없어요");
      af.status = "declined"; af.declinedAt = today(); return R(200, null, af);
    },
    "owner.assign": (S, a, cid, p) => {
      if (isOwner(S, p.memberId, cid)) return R(409, "이미 사장님이에요");
      const af = { id: nid("af"), memberId: p.memberId, centerId: cid, role: "owner", status: "active", startedAt: today(), source: "platform" };
      S.affils.push(af); return R(200, null, af);
    },
    "owner.revoke": (S, a, cid, p) => {
      const af = S.affils.find((x) => x.id === p.affilId && x.role === "owner" && x.status === "active");
      if (!af) return R(404, "사장님 지정이 없어요");
      af.status = "left"; af.endedAt = today(); af.endedBy = "platform"; return R(200, null, af);
    },
    "platform.read": () => R(200, null, { ok: true }),
  };

  // ── 기존 데이터 이관 ──
  // 기존 체크박스 키 → 새 줄. 부모 체크박스(회원 관리 등)는 «메뉴 묶음이 열리느냐»였으므로 자식 줄 = 부모 AND 자식.
  const LEGACY_MAP = {
    home: ["홈"], stats: ["통계"], qr: ["센터QR게시&안내물"], link: ["링크 공유"], sales: ["매출 관리"], settle: ["정산관리"], subs: ["구독관리"],
    mem_center: ["회원 관리", "센터회원"], mem_approve: ["회원 관리", "멤버십승인 요청"], mem_expired: ["회원 관리", "만료회원"],
    center_info: ["센터정보&상품판매 관리"], hours: ["영업시간 관리"], entry: ["출입 관리"], clean: ["센터 청소 관리"], auto: ["센터 자동화 관리"],
    etc_service: ["기타서비스 관리"], norder: ["N-ORDER"], staff: ["직원 관리"], lesson: ["레슨 관리"],
    event: ["쿠폰&이벤트&체험권 관리", "할인이벤트&체험권"], coupon: ["쿠폰&이벤트&체험권 관리", "할인 쿠폰"],
    notice: ["공지관리", "공지사항 관리"], sms: ["문자발송 관리"], contract: ["센터 이용규정 & 계약서 설정", "계약서 설정"],
  };
  const LEGACY_ALL = [...new Set(Object.values(LEGACY_MAP).flat())];
  function legacyToPerms(view, edit) {
    const V = new Set(view || []), E = new Set(edit || []);
    const out = {};
    CENTER_KEYS.forEach((k) => {
      const path = LEGACY_MAP[k];
      const v = path.every((x) => V.has(x));
      const e = v && path.every((x) => E.has(x)); // 기존 화면도 «열람 가능한 메뉴만 수정 선택 가능»
      out[k] = e ? "edit" : v ? "view" : "none";
    });
    return out;
  }
  // 기존 시스템에서 그 사람이 실제로 쓸 수 있던 권한 — 플랫폼 사장님은 기존에도 소속 그룹 권한으로 화면을 썼다(캡처 «점장» 그룹).
  function legacyEffective(L, uid, cid) {
    const st = L.staff.find((s) => s.memberId === uid && s.centerId === cid);
    const g = st && L.groups.find((x) => x.id === st.groupId);
    return g ? legacyToPerms(g.view, g.edit) : NONE();
  }

  function migrate(L) {
    const S = { centers: JSON.parse(JSON.stringify(L.centers)), members: JSON.parse(JSON.stringify(L.members)),
      platformAdmins: (L.platformAdmins || []).slice(), groups: [], affils: [], migratedAt: today() };
    const gmap = {};
    L.groups.forEach((g) => {
      const ng = { id: "g_" + g.id, centerId: g.centerId, name: g.name === "사장님" ? "사장님(기존 그룹)" : g.name,
        perms: legacyToPerms(g.view, g.edit), createdAt: g.createdAt || "", legacyId: g.id };
      gmap[g.id] = ng.id; S.groups.push(ng);
    });
    const ownerSet = new Set(L.owners.map((o) => o.centerId + "|" + o.memberId));
    L.owners.forEach((o) => S.affils.push({ id: "af_o_" + o.centerId + "_" + o.memberId, memberId: o.memberId, centerId: o.centerId, role: "owner",
      status: "active", startedAt: o.since, source: "platform" }));
    // 기존 «센터직원»(번호 즉시 등록 + 레슨에서 «직원» 수락분 모두 여기 있음) — 이미 재직 중이므로 재동의 없이 active 로 옮긴다.
    L.staff.forEach((s) => {
      if (ownerSet.has(s.centerId + "|" + s.memberId)) return; // 사장님은 owner 행 하나로
      S.affils.push({ id: "af_s_" + s.centerId + "_" + s.memberId, memberId: s.memberId, centerId: s.centerId, role: "staff",
        groupId: gmap[s.groupId] || null, status: "active", startedAt: s.registeredAt, source: s.via === "lesson_invite" ? "invite" : "legacy_direct", memo: s.memo || "" });
    });
    // 레슨 선생님 소속(초대·수락 이력 포함)은 그대로
    L.lessonAffils.filter((a) => a.role === "teacher").forEach((a) => S.affils.push(Object.assign({}, a, { id: "af_t_" + a.id })));
    // 레슨 «직원» 초대가 아직 수락 대기면 → 새 «직원 초대»(그룹=레슨 직원)로 옮긴다
    L.lessonAffils.filter((a) => a.role === "staff" && a.status === "invited").forEach((a) => {
      const lg = L.groups.find((g) => g.centerId === a.centerId && g.name === "레슨 직원");
      S.affils.push(Object.assign({}, a, { id: "af_si_" + a.id, groupId: lg ? gmap[lg.id] : null, source: "invite" }));
    });

    const people = new Map();
    L.owners.forEach((o) => people.set(o.centerId + "|" + o.memberId, o));
    L.staff.forEach((s) => people.set(s.centerId + "|" + s.memberId, s));
    L.lessonAffils.filter((a) => a.status === "active").forEach((a) => people.set(a.centerId + "|" + a.memberId, a));
    const rows = [];
    for (const key of people.keys()) {
      const [cid, uid] = key.split("|");
      const before = legacyEffective(L, uid, cid);
      const after = permsOf(S, uid, cid);
      const changes = CENTER_KEYS.filter((k) => before[k] !== after[k]).map((k) => ({ key: k, name: MENU[k].name, before: before[k], after: after[k] }));
      const narrowed = changes.filter((c) => LV[c.after] < LV[c.before]);
      const widened = changes.filter((c) => LV[c.after] > LV[c.before]);
      const owner = isOwner(S, uid, cid);
      const st = L.staff.find((s) => s.memberId === uid && s.centerId === cid);
      const lg = st && L.groups.find((g) => g.id === st.groupId);
      const teach = L.lessonAffils.some((a) => a.centerId === cid && a.memberId === uid && a.role === "teacher" && a.status === "active");
      const newAff = staffAffil(S, uid, cid);
      rows.push({ centerId: cid, memberId: uid,
        beforeLabel: [lg ? `그룹 «${lg.name}»` : null, L.owners.some((o) => o.centerId === cid && o.memberId === uid) ? "레슨 화면 «사장님»" : null, teach ? "레슨 선생님" : null].filter(Boolean).join(" · ") || "-",
        afterLabel: [owner ? "사장님" : newAff ? `직원 · ${newAff.groupId ? "그룹 «" + groupById(S, newAff.groupId).name + "»" : "그룹 없음"}` : null, teach ? "선생님" : null].filter(Boolean).join(" · ") || "-",
        before, after, changes, narrowed: narrowed.length, widened: widened.length,
        verdict: !changes.length ? "same" : narrowed.length ? "narrowed" : owner ? "owner_rule" : "widened" });
    }
    return { state: S, rows };
  }

  const ENGINE = { BUNDLES, PLATFORM_ITEMS, MENU, CENTER_KEYS, LV, LV_NAME, LEGACY_MAP, LEGACY_ALL, normPerms, ALL_EDIT, NONE,
    permsOf, level, can, within, roleOf, isOwner, isPlatform, staffAffil, groupMembers, api, migrate, legacyToPerms, legacyEffective };
  if (typeof module !== "undefined" && module.exports) module.exports = ENGINE; else root.ENGINE = ENGINE;
})(typeof window !== "undefined" ? window : globalThis);
