// node tests/engine.test.js — 권한 엔진·API 검사·이관 대조
const load = require("./load.js");
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log("FAIL:", msg); } };
const fresh = () => { const { E, L } = load(); const M = E.migrate(L); return { E, S: M.state, rows: M.rows }; };

{ // 이관: 좁아진 사람 0, 넓어진 건 사장님 규칙뿐
  const { rows } = fresh();
  ok(rows.length === 10, "이관 대상 10명");
  ok(rows.filter((r) => r.verdict === "narrowed").length === 0, "좁아짐 0");
  ok(rows.filter((r) => r.verdict === "widened").length === 0, "사장님 외 넓어짐 0");
  ok(rows.filter((r) => r.verdict === "owner_rule").length === 1, "사장님 규칙 넓어짐 1(코어핏 정산)");
}
{ // 알바: 화면 판정 = API 판정
  const { E, S } = fresh();
  ok(E.level(S, "m_al", "ct1", "mem_center") === 1, "알바 센터회원 보기만");
  ok(E.level(S, "m_al", "ct1", "coupon") === 0, "알바 할인쿠폰(부모 미체크) 안 보임");
  ok(E.api(S, "m_al", "ct1", "menu.read", { menu: "mem_center" }).ok, "알바 회원 보기 API 허용");
  ok(E.api(S, "m_al", "ct1", "menu.write", { menu: "mem_center" }).status === 403, "알바 회원 수정 API 403");
  ok(E.api(S, "m_al", "ct1", "menu.read", { menu: "settle" }).status === 403, "알바 정산 보기 API 403");
  ok(E.api(S, "m_al", "ct1", "staff.list", {}).status === 403, "알바 직원 목록 API 403");
  ok(E.api(S, "m_al", "ct1", "group.create", { name: "x", perms: E.ALL_EDIT() }).status === 403, "알바 그룹 만들기 403");
  ok(E.api(S, "m_al", "ct1", "menu.write", { menu: "entry" }).ok, "알바 출입 수정 허용");
}
{ // 사장님: 내 센터 전부, 플랫폼 전용 없음, 고정
  const { E, S } = fresh();
  const p = E.permsOf(S, "m_o2", "ct1");
  ok(E.CENTER_KEYS.every((k) => p[k] === "edit"), "사장님 센터 메뉴 전부 수정");
  ok(!("p_owner" in p), "사장님 플랫폼 메뉴 없음");
  ok(E.api(S, "m_o2", "ct1", "owner.assign", { memberId: "m_new" }).status === 403, "사장님이 사장님 지정 403");
  ok(E.api(S, "m_o2", "ct1", "platform.read", {}).status === 403, "사장님 플랫폼 읽기 403");
  const own = S.affils.find((a) => a.memberId === "m_o1" && a.role === "owner");
  ok(E.api(S, "m_o2", "ct1", "staff.setGroup", { affilId: own.id, groupId: "g_lg3" }).status === 403, "사장님 그룹 바꾸기 403(다른 사장님도)");
  ok(E.api(S, "m_mg", "ct1", "staff.remove", { affilId: own.id }).status === 403, "매니저가 사장님 해제 403");
  ok(E.api(S, "m_o2", "ct1", "staff.remove", { affilId: own.id }).status === 403, "사장님끼리도 해제 403");
  ok(E.api(S, "m_pf", "ct1", "owner.revoke", { affilId: own.id }).ok, "플랫폼은 사장님 해제 가능");
}
{ // 사장님 권한은 그룹을 지워도·바꿔도 그대로
  const { E, S } = fresh();
  ok(E.api(S, "m_o2", "ct1", "group.delete", { groupId: "g_lg1" }).ok, "옛 점장 그룹(사장님만 있던) 삭제 — 남은 직원 0이라 바로");
  ok(E.CENTER_KEYS.every((k) => E.permsOf(S, "m_o1", "ct1")[k] === "edit"), "그룹 지워도 사장님 전부");
}
{ // 센터 섞임 방지
  const { E, S } = fresh();
  ok(E.api(S, "m_c2o", "ct2", "staff.list", {}).data.every((a) => a.centerId === "ct2"), "ct2 목록엔 ct2만");
  ok(E.api(S, "m_c2o", "ct2", "group.list", {}).data.every((g) => g.centerId === "ct2"), "ct2 그룹엔 ct2만");
  ok(E.api(S, "m_c2o", "ct1", "staff.list", {}).status === 403, "ct2 사장님이 ct1 목록 403");
  ok(E.api(S, "m_o2", "ct1", "group.delete", { groupId: "g_lg6", moveTo: "none" }).status === 404, "ct1 사장님이 ct2 그룹 삭제 404");
  const ct2staff = S.affils.find((a) => a.memberId === "m_c2s");
  ok(E.api(S, "m_o2", "ct1", "staff.setGroup", { affilId: ct2staff.id, groupId: "g_lg3" }).status === 404, "다른 센터 직원 그룹 변경 404");
  const mg = S.affils.find((a) => a.memberId === "m_mg" && a.role === "staff");
  ok(E.api(S, "m_o2", "ct1", "staff.setGroup", { affilId: mg.id, groupId: "g_lg6" }).status === 404, "다른 센터 그룹 지정 404");
  mg.groupId = "g_lg6"; // DB 가 오염돼도 무효
  ok(E.level(S, "m_mg", "ct1", "home") === 0, "다른 센터 그룹이 붙어도 권한 0");
}
{ // 권한 상승 방지(매니저 = 직원 관리 수정 가능)
  const { E, S } = fresh();
  ok(E.api(S, "m_mg", "ct1", "group.create", { name: "몰래", perms: E.ALL_EDIT() }).status === 403, "매니저가 전권 그룹 생성 403");
  ok(E.api(S, "m_mg", "ct1", "group.create", { name: "주말알바", perms: { home: "view", entry: "edit" } }).ok, "매니저 범위 안 그룹 생성 허용");
  const meAf = S.affils.find((a) => a.memberId === "m_mg" && a.role === "staff");
  ok(E.api(S, "m_mg", "ct1", "staff.setGroup", { affilId: meAf.id, groupId: "g_lg1" }).status === 403, "매니저 자기 그룹 변경 403");
  ok(E.api(S, "m_mg", "ct1", "group.update", { groupId: "g_lg2", perms: E.ALL_EDIT() }).status === 403, "매니저 자기 그룹 수정 403");
  const al = S.affils.find((a) => a.memberId === "m_al" && a.role === "staff");
  ok(E.api(S, "m_mg", "ct1", "staff.setGroup", { affilId: al.id, groupId: "g_lg1" }).status === 403, "매니저가 알바를 점장 그룹으로 403");
  ok(E.api(S, "m_mg", "ct1", "staff.setGroup", { affilId: al.id, groupId: "g_lg4" }).ok, "매니저가 알바를 레슨 직원으로 허용");
}
{ // 3단 정규화: 수정이면 보기 포함, 잘못된 값은 안 보임
  const { E } = fresh();
  const n = E.normPerms({ home: "edit", stats: "admin", qr: true, p_owner: "edit" });
  ok(n.home === "edit" && n.stats === "none" && n.qr === "none" && !("p_owner" in n), "정규화");
  ok(E.LV.edit > E.LV.view, "수정 ⊃ 보기");
}
{ // 그룹 삭제: 사람이 남아 있으면 옮길 곳 필수
  const { E, S } = fresh();
  const r = E.api(S, "m_o2", "ct1", "group.delete", { groupId: "g_lg3" });
  ok(r.status === 409 && r.data.count === 2, "알바 2명 남아 있으면 409");
  ok(E.api(S, "m_o2", "ct1", "group.delete", { groupId: "g_lg3", moveTo: "g_lg3" }).status === 400, "자기 자신으로 이동 400");
  ok(E.api(S, "m_o2", "ct1", "group.delete", { groupId: "g_lg3", moveTo: "g_lg4" }).ok, "레슨 직원으로 옮기고 삭제");
  ok(S.affils.filter((a) => a.groupId === "g_lg4" && a.status === "active").length === 3, "옮겨진 2명 + 윤보라");
  ok(E.api(S, "m_o2", "ct1", "group.create", { name: "사장님", perms: {} }).status === 400, "«사장님» 이름 금지");
  ok(E.api(S, "m_o2", "ct1", "group.create", { name: "매니저", perms: {} }).status === 409, "같은 이름 409");
}
{ // 초대→수락 하나로
  const { E, S } = fresh();
  const r = E.api(S, "m_o2", "ct1", "staff.invite", { phone: "010-3000-0009", groupId: "g_lg3" });
  ok(r.ok && r.data.status === "invited", "직원 추가 = 초대");
  ok(E.level(S, "m_new", "ct1", "home") === 0, "수락 전 권한 0");
  ok(E.api(S, "m_al", "ct1", "invite.accept", { affilId: r.data.id }).status === 404, "남의 초대 수락 불가");
  ok(E.api(S, "m_new", "ct1", "invite.accept", { affilId: r.data.id }).ok, "본인 수락");
  ok(E.level(S, "m_new", "ct1", "mem_center") === 1, "수락 후 알바 권한");
  ok(E.api(S, "m_o2", "ct1", "teacher.invite", { phone: "010-3000-0009", role: "staff" }).status === 400, "레슨에서 직원 초대 400");
  ok(E.api(S, "m_o2", "ct1", "teacher.invite", { phone: "010-3000-0009", subject: "PT" }).ok, "레슨에서 선생님 초대 허용");
  ok(E.api(S, "m_al", "ct1", "teacher.invite", { phone: "010-3000-0009" }).status === 403, "레슨 권한 없는 알바 선생님 초대 403");
  const ls2 = S.affils.find((a) => a.memberId === "m_ls2");
  ok(ls2.role === "staff" && ls2.status === "invited" && ls2.groupId === "g_lg4", "레슨 «직원» 대기 초대 → 직원 초대(레슨 직원)로 이관");
}
console.log(`engine tests: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
