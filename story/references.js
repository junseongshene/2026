/* Evidence register. `verified`: "yes" = the figures below were read from the source page itself;
   "headline" = only the headline/search snippet was seen (no figures may be printed); "no" = not checked (no figures).
   `url` is empty when not confirmed. `urlChecked` stays false until a human has clicked it. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.STORY_REFS = factory();
})(typeof self !== "undefined" ? self : this, function () {
  const R = (o) => Object.assign({ urlChecked: false }, o);
  return {
    pew2019: R({ kind: "report", short: "Pew Research Center, 2019.11", full: "Pew Research Center, \"Americans and Privacy: Concerned, Confused and Feeling Lack of Control Over Their Personal Information\", 2019-11-15 (n=4,272)", year: 2019, verified: "yes", url: "https://www.pewresearch.org/internet/2019/11/15/americans-and-privacy-concerned-confused-and-feeling-lack-of-control-over-their-personal-information/" }),
    iccl2022: R({ kind: "report", short: "ICCL (Johnny Ryan), 2022.5", full: "Irish Council for Civil Liberties, Johnny Ryan, report on real-time bidding, 2022-05-16", year: 2022, verified: "yes", url: "" }),
    kosinski2013: R({ kind: "paper", short: "Kosinski 외, PNAS 2013", full: "Kosinski, Stillwell & Graepel, \"Private traits and attributes are predictable from digital records of human behavior\", PNAS 110(15):5802-5805, 2013", year: 2013, verified: "yes", url: "https://doi.org/10.1073/pnas.1218772110" }),
    demontjoye2013: R({ kind: "paper", short: "de Montjoye 외, Sci. Rep. 2013", full: "de Montjoye et al., \"Unique in the Crowd: The privacy bounds of human mobility\", Scientific Reports 3:1376, 2013", year: 2013, verified: "yes", url: "https://doi.org/10.1038/srep01376" }),
    pipc2025: R({ kind: "law", short: "개인정보보호위원회, 2022.9 / 2025.1", full: "개인정보보호위원회 보도자료 (2022-09 과징금 부과, 2025-01 서울행정법원 기각 관련)", year: 2025, verified: "yes", url: "" }),
    hrw2019: R({ kind: "report", short: "Human Rights Watch, 2019.5", full: "Human Rights Watch, \"China's Algorithms of Repression\", 2019-05-01", year: 2019, verified: "yes", url: "https://www.hrw.org/report/2019/05/01/chinas-algorithms-repression/reverse-engineering-xinjiang-police-mass" }),
    blacklight2023: R({ kind: "article", short: "The Markup, Blacklight", full: "The Markup, Blacklight (launched 2020-09), article of 2023-05-03", year: 2023, verified: "yes", url: "https://themarkup.org/blacklight" }),
    eff2010: R({ kind: "article", short: "EFF, 2010", full: "Electronic Frontier Foundation, \"A Primer on Information Theory and Privacy\", 2010", year: 2010, verified: "yes", url: "https://www.eff.org/deeplinks/2010/01/primer-information-theory-and-privacy" }),
    skt2025: R({ kind: "article", short: "SKT 해킹 보도, 2025", full: "SK텔레콤 2025 유출 사고 (제목만 확인)", year: 2025, verified: "headline", url: "" }),
    coupang2025: R({ kind: "article", short: "쿠팡 유출 보도, 2025", full: "쿠팡 2025 개인정보 유출 사고 (제목만 확인)", year: 2025, verified: "headline", url: "" }),
    // not yet checked — no figures may be printed from these
    penney2016: R({ kind: "paper", short: "Penney, 2016", full: "Penney, \"Chilling Effects: Online Surveillance and Wikipedia Use\", 2016 (수치 미확인)", year: 2016, verified: "no", url: "" }),
  };
});
