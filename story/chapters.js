/* Chapter sequence — the whole page, top to bottom.
   kind "stage"   : a pinned full-viewport ASCII scene. `scenes` split its scroll distance (vh) into renderer ids.
                    `caps` are the subtitle band / title cards, shown while the stage's p is inside `at`.
   kind "article" : one column of reporting on paper. `blocks` are rendered by story/engine.js.
   Inline citation: [[refId]] → numbered footnote. Every figure comes from a ref with verified:"yes"
   (checked by scripts/check-sources.mjs). Quotes come from story/devices.js only.
   Live values: {{key}} → the reader's own value, filled in and kept current by the engine (story/engine.js LIVE). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.STORY_CHAPTERS = factory();
})(typeof self !== "undefined" ? self : this, function () {
  return [
    /* ───────────── PROLOGUE ───────────── */
    {
      id: "p0", kind: "stage", part: "PROLOGUE", rail: "P", device: "eyes", bg: "dark",
      scenes: [{ id: "prologue", vh: 150 }],
      caps: [
        { at: [0.04, 0.34], kind: "sub", device: "eyes", ko: "포스터의 눈은 방 안 어디에서도 따라왔다." },
        { at: [0.34, 0.6], kind: "sub", ko: "{{clock}}, {{tz}}. 이 눈이 당신을 처음 본 시각이다." },
        { at: [0.62, 1.01], kind: "title", kicker: "1984 / 2026", ko: "우리는 언제나\n보이고 있다", dek: "누가 보는가. 무엇이 모이는가. 그래서 무엇이 달라지는가." },
      ],
    },
    {
      id: "p0-lead", kind: "article", part: "PROLOGUE", rail: "P", device: "eyes",
      evidence: [{ ref: "pew2019", stat: "81%" }, { ref: "pew2019", stat: "66%" }],
      blocks: [
        { t: "lede", text: "조지 오웰의 『1984』에서 텔레스크린은 끌 수 없는 화면이다. 윈스턴 스미스는 그 앞에서 표정을 고르고, 목소리를 낮추고, 화면의 시야에서 벗어난 구석에 앉아서야 일기장을 편다." },
        { t: "p", text: "지금의 화면은 주머니와 책상 위에 있고, 보는 쪽은 하나가 아니다. 거리의 카메라는 국가가, 웹페이지에 심긴 추적기는 광고 회사가 들고 있다. 브라우저는 묻지 않아도 기기의 사양을 알려 준다. 이 페이지도 예외가 아니다. 당신이 입장 버튼을 누른 뒤로 이 페이지는 화면 {{screen}}, 시간대 {{tz}}, 언어 {{lang}}을 적어 두었고, 지금까지 {{count}}개의 값을 모았다." },
        { t: "stat", ref: "pew2019", value: "81", unit: "%", label: "기업의 데이터 수집이 주는 위험이 이익보다 크다고 답한 미국 성인 (2019, 응답자 4,272명)", viz: "pew" },
        { t: "p", text: "퓨리서치센터가 2019년 미국 성인 4,272명에게 물었을 때 81%가 기업의 데이터 수집은 이익보다 위험이 크다고 답했다. 정부의 수집에 대해서는 66%가 같은 답을 했다.[[pew2019]] 불안은 넓게 퍼져 있지만, 무엇이 어떤 경로로 모이는지는 화면 위에 드러나지 않는다." },
        { t: "p", text: "이 글은 누가 보는지, 무엇이 모이는지, 그 기록이 사람을 어떻게 바꾸는지를 차례로 따라가고, 마지막에 할 수 있는 일을 적는다." },
        { t: "toc" },
      ],
    },

    /* ───────────── PART I — HOW ───────────── */
    {
      id: "i1", kind: "article", part: "I", num: "1.1", rail: "I.1", device: "wire",
      title: "언제 보는지 알 수 없다",
      evidence: [{ ref: "hrw2019" }, { ref: "kr_cctv", stat: "2,054,387대" }],
      blocks: [
        { t: "part", num: "I", title: "누가 보는가", en: "HOW" },
        { t: "h", num: "1.1", text: "언제 보는지 알 수 없다", sub: "국가의 눈" },
        { t: "device", id: "wire" },
        { t: "p", text: "소설의 사상경찰이 어느 회선에 언제 접속하는지는 아무도 모른다. 그래서 사람들은 아무도 보지 않을 때에도 조심한다." },
        { t: "p", text: "휴먼라이츠워치는 2019년 중국 신장 경찰이 쓰는 휴대전화 앱을 역설계해 보고서를 냈다. 통합합동작전플랫폼(IJOP)이라 불리는 이 시스템은 주민의 신분증 번호에 차량, 전화, 이동 기록을 묶는다. 보고서에 따르면 앱은 이웃과 어울리지 않는 사람, 앞문 대신 뒷문을 자주 쓰는 사람, 휴대전화를 갑자기 끄는 사람을 찾아 표시하도록 짜여 있었다.[[hrw2019]]" },
        { t: "viz", id: "ijop", h: 16, caption: "보고서가 기술한 조건문의 형식을, 이 페이지가 기록한 당신의 행동에 그대로 적용했다." },
        { t: "p", text: "규칙 대부분은 정교한 인공지능이라기보다 '이러면 표시한다'는 한 줄짜리 조건문이었다. 한 사람의 기록이 하나의 번호에 묶여 있으면, 그 정도 조건문으로도 한 사람을 골라낼 수 있다." },
        { t: "stat", ref: "kr_cctv", value: "2,054,387", unit: "대", label: "공공기관이 설치·운영 중인 CCTV (2025년 등록 기준)", viz: "cctv" },
        { t: "p", text: "한국의 거리에도 국가의 눈은 빠르게 늘었다. e-나라지표에 따르면 공공기관이 운영하는 CCTV는 2022년 1,607,388대에서 2025년 2,054,387대가 됐다. 3년 사이 44만 대 넘게 늘었다.[[kr_cctv]] 이 카메라 대부분은 범죄 예방과 교통 단속이라는 분명한 목적을 달고 있다. 다만 지나가는 사람은 어느 카메라가 지금 녹화 중이고 누가 그 화면을 보는지 알 수 없다." },
      ],
    },
    {
      id: "i2", kind: "stage", part: "I", num: "1.2", rail: "I.2", device: "transmit", bg: "dark",
      scenes: [{ id: "wall", vh: 260 }],
      caps: [
        { at: [0.06, 0.4], kind: "sub", device: "transmit", ko: "CAM 007. 지금 이 화면 앞에 앉은 사람." },
        { at: [0.44, 0.66], kind: "sub", ko: "관제실의 벽은 한 사람을 위해 만들어지지 않는다." },
        { at: [0.72, 1.01], kind: "sub", ko: "192개의 화면이 한 사람을 찾는 데 걸리는 시간." },
      ],
    },
    {
      id: "i2-art", kind: "article", part: "I", num: "1.2", rail: "I.2", device: "transmit",
      title: "화면은 보는 동시에 본다",
      evidence: [{ ref: "blacklight2023", stat: "약 90%" }, { ref: "prism2013" }, { ref: "kr_telecom", stat: "1,505,897건" }, { ref: "kr_ccourt2022" }],
      blocks: [
        { t: "h", num: "1.2", text: "화면은 보는 동시에 본다", sub: "기업의 눈" },
        { t: "p", text: "윈스턴의 텔레스크린은 뉴스를 내보내면서 방 안의 소리를 받아 갔다. 웹페이지는 같은 일을 더 조용히 한다. 기사 한 편을 여는 동안 브라우저는 그 매체의 서버뿐 아니라, 독자가 이름을 들어 본 적 없는 회사들의 서버에도 요청을 보낸다." },
        { t: "stat", ref: "blacklight2023", pre: "약", value: "90", unit: "%", label: "인기 웹사이트 8만 곳 가운데 서드파티 추적기가 발견된 곳", viz: "blacklight" },
        { t: "p", text: "미국의 비영리 탐사 매체 더 마크업은 웹사이트에 숨은 추적 기술을 찾아내는 검사 도구 블랙라이트를 만들어 인기 사이트 8만 곳을 살폈다. 거의 90%에서 서드파티 추적기가 나왔다.[[blacklight2023]] 한 사이트에서 기록을 지워도 같은 추적기가 심긴 다른 사이트가 그 기록을 이어 간다." },
        { t: "p", text: "기업이 모은 기록은 기업에서 멈추지 않는다. 2013년 6월 가디언과 워싱턴포스트는 미국 국가안보국(NSA)이 프리즘(PRISM)이라는 프로그램으로 페이스북, 구글, 마이크로소프트, 야후 등 인터넷 기업 9곳의 이용자 통신 기록을 가져가고 있다고 보도했다. 미국 국가정보장은 같은 날 성명을 내고 이 수집이 해외정보감시법 702조에 근거한다고 밝혔다. 정보를 넘긴 사람은 29세의 전직 CIA 기술 보조원 에드워드 스노든이었다.[[prism2013]]" },
        { t: "stat", ref: "kr_telecom", value: "1,505,897", unit: "건", label: "2025년 상반기 전기통신사업자가 수사기관에 넘긴 통신이용자정보 (전화번호 수 기준)" },
        { t: "p", text: "한국에서도 통신사는 수사기관이 요청하면 영장 없이 가입자 정보를 넘긴다. 과학기술정보통신부 집계로 2025년 상반기에만 1,505,897건(전화번호 수 기준)이 제공됐고, 전년 같은 기간보다 10.6% 늘었다.[[kr_telecom]] 헌법재판소는 2022년 7월, 정보를 넘긴 뒤 당사자에게 알리는 절차가 없는 것은 적법절차 원칙에 어긋나 개인정보자기결정권을 침해한다며 해당 조항에 헌법불합치 결정을 내렸다.[[kr_ccourt2022]]" },
      ],
    },
    {
      id: "i3", kind: "article", part: "I", num: "1.3", rail: "I.3", device: "overheard",
      title: "쿠키가 없어도 알아본다",
      evidence: [{ ref: "eff2010", stat: "10.5비트" }, { ref: "sweeney2000", stat: "87%" }],
      blocks: [
        { t: "h", num: "1.3", text: "쿠키가 없어도 알아본다", sub: "기기의 눈" },
        { t: "device", id: "overheard" },
        { t: "p", text: "쿠키를 지우면 추적이 끝난다고 생각하기 쉽다. 그러나 브라우저는 요청할 때마다 자신이 어떤 프로그램이고 어떤 운영체제 위에서 돌아가는지 밝힌다. 화면 해상도, 설치된 글꼴, 그래픽 칩, 시간대가 더해지면 그 조합은 한 사람을 가리킬 만큼 드물어진다." },
        { t: "p", text: "전자프런티어재단(EFF)은 2010년, 브라우저가 보내는 User-Agent 문자열 하나에서 평균 약 10.5비트의 식별 정보가 나온다고 계산했다. 대략 1,500명 가운데 한 명을 가려낼 수 있는 양이다.[[eff2010]]" },
        { t: "viz", id: "fingerprint", h: 20, caption: "이 브라우저에서 방금 읽은 값과, 그 값으로 계산한 번호" },
        { t: "p", text: "위의 번호에는 쿠키가 쓰이지 않았다. 새로고침을 해도, 시크릿 창으로 다시 열어도 같은 번호가 나온다. 이 페이지는 입장할 때부터 당신을 #{{subject}}로 부르고 있다." },
        { t: "p", text: "몇 가지 평범한 값이 겹치면 사람이 드러난다는 사실은 브라우저보다 오래됐다. 라타냐 스위니는 2000년, 1990년 미국 인구조사 자료로 다섯 자리 우편번호와 성별, 생년월일 세 가지만으로 미국인의 87%가 유일하게 특정될 가능성이 높다고 계산했다. 2억 4,800만 명 가운데 2억 1,600만 명이다.[[sweeney2000]]" },
        { t: "viz", id: "sweeney", h: 8, caption: "세 가지 값으로 유일하게 특정될 가능성이 높은 인구의 비율" },
      ],
    },

    /* ───────────── PART II — WHAT ───────────── */
    {
      id: "ii1", kind: "stage", part: "II", num: "2.1", rail: "II.1", device: "jerks", bg: "light",
      scenes: [{ id: "t1", vh: 60 }, { id: "dossier", vh: 220 }],
      caps: [
        { at: [0.0, 0.2], kind: "sub", device: "memoryhole", ko: "흩어진 기록은 결국 한 장의 서류로 모인다." },
        { at: [0.26, 0.62], kind: "sub", device: "jerks", ko: "텔레스크린은 윈스턴을 이름이 아닌 번호로 불렀다." },
        { at: [0.62, 1.01], kind: "sub", ko: "SUBJECT #{{subject}}. 서류는 이미 {{count}}줄이다." },
      ],
    },
    {
      id: "ii2", kind: "article", part: "II", num: "2.2", rail: "II.2",
      title: "점 네 개면 충분하다",
      evidence: [{ ref: "demontjoye2013", stat: "95%" }, { ref: "narayanan2008", stat: "68%" }, { ref: "strava2018" }],
      blocks: [
        { t: "part", num: "II", title: "무엇이 모이는가", en: "WHAT" },
        { t: "h", num: "2.2", text: "점 네 개면 충분하다", sub: "흔적은 고유하다" },
        { t: "p", text: "이름과 전화번호를 지운 위치 기록은 익명이라고 불린다. 하지만 사람이 하루 동안 머무는 장소의 조합은 지문만큼 드물다. 집과 직장, 자주 가는 가게 몇 곳만 알면 그 기록의 주인은 금세 좁혀진다." },
        { t: "stat", ref: "demontjoye2013", value: "95", unit: "%", label: "시간과 장소가 찍힌 점 4개만으로 한 사람이 특정된 비율 (150만 명의 15개월치 휴대전화 기록)" },
        { t: "p", text: "이브알렉상드르 드몽조예 등은 2013년, 150만 명의 15개월치 휴대전화 이동 기록을 분석했다. 시간과 장소가 찍힌 점 4개만 알아도 95%의 사람이 단 한 명으로 특정됐다.[[demontjoye2013]]" },
        { t: "viz", id: "fourpoints", h: 26, caption: "논문의 결과를 설명하기 위해 만든 도식. 실제 데이터가 아니다." },
        { t: "p", text: "지워지지 않는 것은 위치만이 아니다. 아빈드 나라야난과 비탈리 시마티코프는 넷플릭스가 이름을 지우고 공개한 구독자 50만 명의 영화 평점 자료를 다시 열었다. 영화 두 편의 평점과 날짜(3일 오차)만으로 68%의 기록이 한 사람으로 좁혀졌다.[[narayanan2008]]" },
        { t: "p", text: "2018년 1월에는 운동 기록 앱 스트라바가 공개한 전 세계 히트맵에서 시리아와 아프가니스탄의 해외 군사기지 윤곽이 드러났다. 히트맵은 10억 건의 활동을 모아 그린 것이었고, 기지 안팎을 오간 병사들의 운동 기록이 그 선을 그렸다. 문제를 처음 짚은 사람은 호주의 스무 살 대학생 네이선 루서였다.[[strava2018]]" },
      ],
    },
    {
      id: "ii3", kind: "article", part: "II", num: "2.3", rail: "II.3",
      title: "말하지 않은 것도 읽힌다",
      evidence: [{ ref: "kosinski2013", stat: "88%" }, { ref: "kosinski2013", stat: "95%" }, { ref: "kosinski2013", stat: "85%" }, { ref: "ftc2014", stat: "3000" }],
      blocks: [
        { t: "h", num: "2.3", text: "말하지 않은 것도 읽힌다", sub: "추론" },
        { t: "p", text: "모이는 것은 직접 입력한 정보만이 아니다. 무엇에 '좋아요'를 눌렀는지 같은 사소한 흔적에서, 본인이 밝힌 적 없는 성향이 계산된다." },
        { t: "p", text: "미할 코신스키 등은 2013년 페이스북 사용자 58,000여 명의 '좋아요' 기록으로 개인의 특성을 예측했다. 흑인과 백인은 95%, 민주당과 공화당 지지자는 85%, 남성의 성적 지향은 88%의 정확도로 구분됐다.[[kosinski2013]]" },
        { t: "viz", id: "inference", h: 10, caption: "논문이 보고한 정확도. 카메라를 켠 독자라면, 화면 아래 패널의 ‘얼굴’ 줄이 같은 종류의 추정이다." },
        { t: "p", text: "추론된 성향은 이름이 붙어 거래된다. 미국 연방거래위원회(FTC)가 2014년 데이터 브로커 9곳을 조사한 보고서에 따르면, 그중 한 곳은 미국 소비자 거의 모두에 대해 3,000개의 세그먼트를 갖고 있었다. 다른 한 곳은 매달 30억 건의 새 기록을 데이터베이스에 더했다.[[ftc2014]]" },
        { t: "viz", id: "segments", h: 9, caption: "FTC 보고서에 실린 세그먼트 이름 그대로" },
        { t: "p", text: "보고서는 이 가운데 일부가 민족과 소득을 기준으로 사람을 묶는다고 지적했다. 'Urban Scramble'과 'Mobile Mixers'는 소득이 낮은 라틴계와 흑인이 많이 포함된 세그먼트였다.[[ftc2014]]" },
      ],
    },
    {
      id: "ii4", kind: "article", part: "II", num: "2.4", rail: "II.4",
      title: "하루 747번의 경매",
      evidence: [{ ref: "iccl2022", stat: "747" }, { ref: "iccl2022", stat: "376" }, { ref: "iccl2022", stat: "178조" }],
      blocks: [
        { t: "h", num: "2.4", text: "하루 747번의 경매", sub: "실시간 입찰" },
        { t: "p", text: "광고 한 칸이 화면에 뜨기 전, 그 칸을 누구에게 팔지 정하는 경매가 먼저 열린다. 입찰에 참여하는 회사들은 방문자의 위치, 기기, 관심사 같은 정보를 함께 받는다. 낙찰받지 못한 회사도 그 정보는 받아 간다." },
        { t: "stat", ref: "iccl2022", value: "747", unit: "회", label: "미국인 한 명의 온라인 활동과 위치가 실시간 입찰 시스템에 노출되는 하루 평균 횟수 (유럽 376회)", viz: "auction" },
        { t: "p", text: "아일랜드시민자유위원회(ICCL)는 2022년 보고서에서 미국인의 데이터가 하루 평균 747번, 유럽인은 376번 이 경매에 노출된다고 추산했다. 두 지역을 합친 연간 노출은 178조 회였다.[[iccl2022]] 위의 카운터는 당신이 이 장에서 보낸 {{chapsec}}초를 같은 비율로 환산한 값이다." },
      ],
    },
    {
      id: "ii5", kind: "stage", part: "II", num: "2.5", rail: "II.5", device: "newspeak", bg: "light",
      scenes: [{ id: "cylinder", vh: 300 }],
      caps: [
        { at: [0.04, 0.4], kind: "sub", device: "newspeak", ko: "FOR YOU. 원통의 카드는 모두 당신의 값으로 쓰였다." },
        { at: [0.4, 0.75], kind: "sub", ko: "CATEGORIES {{cats}} / 12" },
        { at: [0.75, 1.01], kind: "sub", ko: "신어 사전은 판이 바뀔 때마다 얇아졌다." },
      ],
    },
    {
      id: "ii5-art", kind: "article", part: "II", num: "2.5", rail: "II.5", device: "newspeak",
      title: "줄어드는 어휘",
      evidence: [{ ref: "kramer2014", stat: "689,003" }],
      blocks: [
        { t: "h", num: "2.5", text: "줄어드는 어휘", sub: "피드" },
        { t: "p", text: "『1984』의 신어는 해마다 단어 수가 줄어드는 언어다. 표현할 단어가 없으면 생각도 그만큼 좁아진다는 것이 당의 계산이었다. 추천 피드는 반대 방향에서 비슷한 곳에 닿는다. 누른 것과 비슷한 것을 더 보여 줄수록 화면에 남는 주제의 수는 줄어든다." },
        { t: "p", text: "방금 지나온 원통에서 당신은 카드를 {{cardclicks}}번 눌렀고, 열두 개였던 카테고리는 {{cats}}개가 남았다." },
        { t: "stat", ref: "kramer2014", value: "689,003", unit: "명", label: "뉴스피드의 감정 표현을 줄이는 실험에 본인도 모르게 참여한 페이스북 이용자 (2014)" },
        { t: "p", text: "피드는 무엇을 보여 줄지 고르는 것만으로 사람의 상태를 바꿀 수 있다. 페이스북과 코넬대 연구진은 689,003명의 뉴스피드에서 긍정적이거나 부정적인 게시물을 덜 보이게 했다. 긍정적인 게시물이 줄어든 사람들은 긍정적인 글을 덜 쓰고 부정적인 글을 더 썼고, 반대 조건에서는 반대로 움직였다. 논문은 이를 '본인이 알아차리지 못한 채' 일어난 감정 전염이라고 썼다. 학술지는 같은 해, 참여자의 동의 절차를 두고 우려를 표명하는 편집자 글을 실었다.[[kramer2014]]" },
      ],
    },

    /* ───────────── PART III — SO WHAT ───────────── */
    {
      id: "iii1", kind: "article", part: "III", num: "3.1", rail: "III.1", device: "thoughtcrime",
      title: "보이면 말을 고른다",
      evidence: [{ ref: "penney2016", stat: "19.5%" }],
      blocks: [
        { t: "part", num: "III", title: "무엇이 달라지는가", en: "SO WHAT" },
        { t: "h", num: "3.1", text: "보이면 말을 고른다", sub: "위축" },
        { t: "device", id: "thoughtcrime" },
        { t: "p", text: "소설에서는 생각만으로도 사상범죄가 된다. 현실의 감시는 벌을 주기 전에 무엇을 찾아볼지부터 고르게 한다." },
        { t: "stat", ref: "penney2016", value: "19.5", unit: "%", label: "스노든 폭로(2013년 6월) 뒤 테러 관련 위키백과 문서 48개의 월평균 조회수가 줄어든 폭" },
        { t: "p", text: "법학자 조너선 페니는 미국 국토안보부가 감시 키워드로 꼽은 단어에 해당하는 위키백과 문서 48개의 조회수를 2012년 1월부터 2014년 8월까지 추적했다. 2013년 6월 프리즘 보도 이후 월평균 조회수는 2,775,709회에서 2,249,095회로, 약 19.5% 줄었다.[[penney2016]] 이 수치는 폭로 전후의 단순 평균을 비교한 것이고, 논문은 원래의 추세를 가려내기 위해 회귀 분석을 이어 간다." },
        { t: "viz", id: "penney", h: 12, caption: "문서 48개의 월평균 조회수, 폭로 전과 후 (한 칸이 약 10만 회)" },
        { t: "p", text: "읽지 말라고 한 사람은 없었다. 읽는 일이 기록될 수 있다는 사실이 알려졌을 뿐이다. 당신은 이 장에 {{dwell}}초째 머물고 있고, 이 페이지는 그 시간을 적고 있다." },
      ],
    },
    {
      id: "iii2", kind: "article", part: "III", num: "3.2", rail: "III.2", device: "doublethink",
      title: "694줄의 동의",
      evidence: [{ ref: "pipc2025", stat: "694줄" }, { ref: "pipc2022", stat: "692억" }, { ref: "pipc2022", stat: "308억" }, { ref: "mcdonald2008", stat: "201시간" }],
      blocks: [
        { t: "h", num: "3.2", text: "694줄의 동의", sub: "이중사고" },
        { t: "device", id: "doublethink" },
        { t: "p", text: "개인정보보호위원회는 2022년 9월 구글과 메타가 이용자의 다른 웹사이트·앱 사용 기록을 맞춤형 광고에 쓰면서 동의를 제대로 받지 않았다고 판단했다. 구글은 '옵션 더보기'를 눌러야 보이는 설정을 동의로 미리 맞춰 두었다. 과징금은 구글 692억 원, 메타 308억 원이었다.[[pipc2022]]" },
        { t: "viz", id: "consent", h: 16, caption: "694줄을 5줄 창으로" },
        { t: "p", text: "메타는 694줄에 이르는 관련 내용을 가입 화면에서 한 번에 5줄만 보이게 구성했다. 두 회사는 처분에 불복해 소송을 냈고, 서울행정법원은 이를 기각했다. 개인정보보호위원회는 2025년 1월 승소 사실을 알렸다.[[pipc2025]]" },
        { t: "stat", ref: "mcdonald2008", value: "201", unit: "시간", label: "미국 인터넷 이용자 한 명이 방문하는 사이트의 개인정보 처리방침을 모두 읽는 데 드는 연간 시간 (추정)" },
        { t: "p", text: "약관을 끝까지 읽는 일은 처음부터 계산이 맞지 않는다. 알리시아 맥도널드와 로리 크레너는 2008년, 미국인이 방문하는 사이트의 개인정보 처리방침을 한 글자씩 다 읽으려면 한 사람당 연 201시간이 든다고 추산했다. 시간의 값으로 치면 1인당 연 3,534달러다.[[mcdonald2008]] 읽지 않았다는 것을 알면서 '읽었고 동의한다'를 누르는 일은 오웰이 이중사고라고 부른 것과 멀지 않다." },
      ],
    },
    {
      id: "iii3", kind: "article", part: "III", num: "3.3", rail: "III.3", device: "skull",
      title: "숨길 게 없다는 말",
      evidence: [{ ref: "pew2019", stat: "81%" }, { ref: "pew2019", stat: "59%" }, { ref: "pew2019", stat: "78%" }, { ref: "clearview2020", stat: "30억" }, { ref: "clearview2024", stat: "300억" }],
      blocks: [
        { t: "h", num: "3.3", text: "숨길 게 없다는 말", sub: "머릿속의 몇 세제곱센티미터" },
        { t: "device", id: "skull" },
        { t: "p", text: "숨길 게 없다는 말은 무엇이 보이는지 안다는 전제에서 나온다. 그 전제부터 흔들린다. 같은 퓨리서치센터 조사에서 미국 성인의 81%는 기업이 모으는 자신의 데이터를 거의 또는 전혀 통제할 수 없다고 답했다. 기업이 그 데이터로 무엇을 하는지 거의 또는 전혀 모른다는 응답은 59%, 정부에 대해서는 78%였다.[[pew2019]]" },
        { t: "p", text: "얼굴은 숨기기 가장 어려운 값이다. 뉴욕타임스는 2020년 1월, 미국 회사 클리어뷰 AI가 페이스북, 유튜브, 벤모와 수백만 개의 웹사이트에서 긁어모은 30억 장 이상의 사진으로 얼굴 검색 시스템을 만들었고, 600곳이 넘는 수사기관이 그것을 쓰기 시작했다고 보도했다. 숫자는 회사가 밝힌 것이다.[[clearview2020]]" },
        { t: "stat", ref: "clearview2024", value: "300억", unit: "장", label: "클리어뷰 AI 데이터베이스의 얼굴 사진 (네덜란드 개인정보 감독기구, 2024)" },
        { t: "p", text: "4년 뒤 네덜란드 개인정보 감독기구는 그 데이터베이스가 300억 장을 넘는다고 밝히고, 불법 수집을 이유로 3,050만 유로의 과징금을 부과했다.[[clearview2024]] 사진 속 사람 대부분이 그 안에 들어간 이유는 사진이 인터넷에 있었다는 것뿐이다." },
      ],
    },

    /* ───────────── PART IV ───────────── */
    {
      id: "iv1", kind: "article", part: "IV", num: "4.1", rail: "IV.1", device: "conscious",
      title: "보이는 것부터 줄인다",
      blocks: [
        { t: "part", num: "IV", title: "무엇을 할 수 있는가", en: "NOW WHAT" },
        { t: "h", num: "4.1", text: "보이는 것부터 줄인다", sub: "개인" },
        { t: "device", id: "conscious" },
        { t: "p", text: "개인이 감시를 끌 수는 없지만 줄일 수는 있다. 오늘 5분, 이번 주, 이번 달로 나눠 적었고, 항목마다 이 페이지가 읽은 당신의 값을 붙였다." },
        { t: "viz", id: "checklist", h: 18, caption: "" },
      ],
    },
    {
      id: "iv2", kind: "article", part: "IV", num: "4.2", rail: "IV.2",
      title: "설정만으로는 부족하다",
      evidence: [{ ref: "pipc2025" }, { ref: "skt2025", stat: "23,244,649명" }, { ref: "coupang2025", stat: "3370만" }, { ref: "coupang2026", stat: "3,755만" }, { ref: "kr_ccourt2022" }],
      blocks: [
        { t: "h", num: "4.2", text: "설정만으로는 부족하다", sub: "제도" },
        { t: "p", text: "동의 화면을 읽는 일은 개인의 몫으로 남아 있지만, 그 화면을 설계하고 기록을 보관하는 쪽은 기업이다. 개인이 설정을 아무리 바꿔도 기업의 서버가 뚫리면 소용이 없다." },
        { t: "stat", ref: "skt2025", value: "23,244,649", unit: "명", label: "2025년 SK텔레콤 해킹으로 유심 인증키 등 25종의 정보가 유출된 LTE·5G 이용자 (알뜰폰 포함, 중복 제거)" },
        { t: "p", text: "2025년 4월 SK텔레콤에서는 LTE·5G 이용자 23,244,649명의 휴대전화번호, 가입자식별번호(IMSI), 유심 인증키 등 25종의 정보가 빠져나갔다. 개인정보보호위원회는 그해 8월 과징금 1,347억 9,100만 원을 부과했다.[[skt2025]] 11월에는 쿠팡이 회원 계정 3,370만 개의 정보가 무단으로 노출됐다고 밝혔다. 접근은 6월부터 해외 서버를 거쳐 이어진 것으로 추정됐다.[[coupang2025]] 개인정보보호위원회는 2026년 6월 유출 규모를 약 3,755만 명으로 확정하고 과징금 6,246억 8,100만 원을 부과했다.[[coupang2026]]" },
        { t: "viz", id: "timeline", h: 14, caption: "이 기사에 나온 사건과 결정" },
        { t: "p", text: "구글과 메타에 대한 처분은 법원에서 유지됐고,[[pipc2025]] 수사기관에 통신 정보를 넘긴 뒤 당사자에게 알리지 않던 조항은 헌법불합치 결정을 받았다.[[kr_ccourt2022]]" },
      ],
    },

    /* ───────────── EPILOGUE ───────────── */
    {
      id: "epi", kind: "stage", part: "EPILOGUE", rail: "E", device: "diary-date", bg: "dark",
      scenes: [{ id: "epilogue", vh: 240 }],
      caps: [
        { at: [0.03, 0.3], kind: "sub", ko: "텔레스크린은 어둡게 할 수는 있어도 끌 수는 없었다." },
        { at: [0.3, 0.55], kind: "sub", device: "diary-date", ko: "윈스턴의 일기는 날짜 한 줄로 시작한다." },
      ],
    },
    {
      id: "colophon", kind: "article", part: "EPILOGUE", rail: "E",
      blocks: [
        { t: "refs" },
        { t: "colophon" },
      ],
    },
  ];
});
