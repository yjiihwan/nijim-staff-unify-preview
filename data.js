/* 이관 전(기존) 데이터 시드 — 형 캡처(ref_01~09) 기준으로 재현.
   ct1 니짐 시범점: 기존 «점장» 그룹 3명 = 레슨 화면 «사장님 · 플랫폼 부여» 3명(같은 사람). */
(function () {
  const ALL = window.ENGINE.LEGACY_ALL;
  window.LEGACY = {
    platformAdmins: ["m_pf"],
    centers: [
      { id: "ct1", name: "니짐 시범점", area: "서울 시범구" },
      { id: "ct2", name: "코어핏 강남", area: "서울 강남구" },
    ],
    members: [
      { id: "m_o1", name: "시범점대표폰", phone: "010-3000-0001" },
      { id: "m_o2", name: "서지우", phone: "010-3000-0008", kakao: true },
      { id: "m_o3", name: "시범점업무폰", phone: "010-3000-0010" },
      { id: "m_mg", name: "김하늘", phone: "010-3000-0011" },
      { id: "m_al", name: "이준서", phone: "010-3000-0002", kakao: true },
      { id: "m_ls", name: "윤보라", phone: "010-3000-0003" },
      { id: "m_ls2", name: "강다온", phone: "010-3000-0006" },
      { id: "m_t1", name: "박코치", phone: "010-3000-0004", kakao: true },
      { id: "m_t2", name: "한도윤", phone: "010-3000-0005" },
      { id: "m_t3", name: "정민아", phone: "010-3000-0007" },
      { id: "m_new", name: "최신입", phone: "010-3000-0009" },
      { id: "m_c2o", name: "정코어", phone: "010-4000-0001" },
      { id: "m_c2s", name: "오세린", phone: "010-4000-0002" },
      { id: "m_pf", name: "플랫폼 운영팀", phone: "02-000-0000" },
    ],
    // 기존 «직원그룹 설정» — view=열람 체크, edit=편집·수정 체크 (기존 화면 이름 그대로)
    groups: [
      { id: "lg1", centerId: "ct1", name: "점장", view: ALL, edit: ALL, createdAt: "2026-07-01" },
      { id: "lg2", centerId: "ct1", name: "매니저", createdAt: "2026-07-10",
        view: ALL.filter((x) => !["정산관리", "구독관리", "센터 자동화 관리"].includes(x)),
        edit: ["회원 관리", "센터회원", "멤버십승인 요청", "만료회원", "출입 관리", "센터 청소 관리", "공지관리", "공지사항 관리", "문자발송 관리", "직원 관리", "레슨 관리"] },
      // «할인 쿠폰»만 체크하고 부모 «쿠폰&이벤트&체험권 관리»를 안 켠 칸 — 기존에도 메뉴가 안 열렸으므로 새 구조도 «안 보임»
      { id: "lg3", centerId: "ct1", name: "알바", createdAt: "2026-08-02",
        view: ["홈", "회원 관리", "센터회원", "출입 관리", "할인 쿠폰"], edit: ["출입 관리"] },
      // 레슨 화면에서 «직원»으로 초대·수락하면 들어오던 그룹
      { id: "lg4", centerId: "ct1", name: "레슨 직원", view: ["홈", "레슨 관리"], edit: ["레슨 관리"], createdAt: "2026-09-16" },
      { id: "lg5", centerId: "ct2", name: "대표", view: ALL.filter((x) => x !== "정산관리"), edit: ALL.filter((x) => x !== "정산관리"), createdAt: "2026-06-01" },
      { id: "lg6", centerId: "ct2", name: "스태프", view: ["홈", "회원 관리", "센터회원", "만료회원"], edit: [], createdAt: "2026-06-03" },
    ],
    // 플랫폼이 지정한 사장님(레슨 화면 «사장님 · 플랫폼 부여»)
    owners: [
      { centerId: "ct1", memberId: "m_o1", since: "2026-07-01" },
      { centerId: "ct1", memberId: "m_o2", since: "2026-07-01" },
      { centerId: "ct1", memberId: "m_o3", since: "2026-09-16" },
      { centerId: "ct2", memberId: "m_c2o", since: "2026-06-01" },
    ],
    // 기존 «센터직원» — via: direct(번호 즉시 등록) / lesson_invite(레슨 «직원» 초대 수락)
    staff: [
      { centerId: "ct1", memberId: "m_o1", groupId: "lg1", registeredAt: "2026-07-01", via: "direct" },
      { centerId: "ct1", memberId: "m_o2", groupId: "lg1", registeredAt: "2026-07-01", via: "direct" },
      { centerId: "ct1", memberId: "m_o3", groupId: "lg1", registeredAt: "2026-09-16", via: "direct" },
      { centerId: "ct1", memberId: "m_mg", groupId: "lg2", registeredAt: "2026-07-10", via: "direct", memo: "평일 오후" },
      { centerId: "ct1", memberId: "m_al", groupId: "lg3", registeredAt: "2026-08-02", via: "direct" },
      { centerId: "ct1", memberId: "m_t3", groupId: "lg3", registeredAt: "2026-08-20", via: "direct", memo: "주말 카운터" },
      { centerId: "ct1", memberId: "m_ls", groupId: "lg4", registeredAt: "2026-10-02", via: "lesson_invite" },
      { centerId: "ct2", memberId: "m_c2o", groupId: "lg5", registeredAt: "2026-06-01", via: "direct" },
      { centerId: "ct2", memberId: "m_c2s", groupId: "lg6", registeredAt: "2026-06-03", via: "direct" },
    ],
    // 레슨 «선생님·직원» 소속(초대→수락)
    lessonAffils: [
      { id: "la1", centerId: "ct1", memberId: "m_t1", role: "teacher", subject: "PT", status: "active", startedAt: "2026-09-01", source: "invite" },
      { id: "la2", centerId: "ct1", memberId: "m_t3", role: "teacher", subject: "필라테스", status: "active", startedAt: "2026-09-05", source: "invite" },
      { id: "la3", centerId: "ct1", memberId: "m_t2", role: "teacher", subject: "요가", status: "invited", invitedAt: "2026-11-20", source: "invite" },
      { id: "la4", centerId: "ct1", memberId: "m_ls", role: "staff", status: "active", startedAt: "2026-10-02", source: "invite" },
      { id: "la5", centerId: "ct1", memberId: "m_ls2", role: "staff", status: "invited", invitedAt: "2026-11-24", source: "invite" },
    ],
  };
})();
