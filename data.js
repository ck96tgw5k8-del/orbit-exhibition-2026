// ---------------------------------------------------------------------------
// 작품 데이터
// 작가마다 works 배열에 작품을 추가하면 상세 보기에 자동으로 나타납니다.
// 전시 사이트(index.html)와 복도 걷기(corridor/)가 함께 씁니다.
// 첫 번째 작품이 대표작품입니다. medium(재료)은 비워 두면 표시되지 않습니다.
// corridorOnly: true 인 작품은 전시 둘러보기(corridor/)에만 걸리고 전시 사이트에는 나오지 않습니다.
// ---------------------------------------------------------------------------
const artists = [
  {
    name: "강미정",
    works: [
      {
        title: "풍요를 꿈꾸며",
        src: "assets/kang-mijeong-abundance.jpeg",
        size: "65.1 × 53.0cm",
        medium: "",
        description: ""
      },
      { title: "봄 「화개 花開」", size: "53.0 × 33.4cm", src: "assets/kang-mijeong/spring-hwagae.jpeg", medium: "", description: "" },
      { title: "여름 「청풍 靑風」", size: "53.0 × 33.4cm", src: "assets/kang-mijeong/summer-cheongpung.jpeg", medium: "", description: "" },
      { title: "가을 「단영 丹影」", size: "53.0 × 33.4cm", src: "assets/kang-mijeong/autumn-danyeong.jpeg", medium: "", description: "" },
      { title: "겨울 「설야 雪野」", size: "53.0 × 33.4cm", src: "assets/kang-mijeong/winter-seolya.jpeg", medium: "", description: "" }
    ]
  },
  {
    name: "강민영",
    works: [
      {
        title: "햇살의 흔적",
        src: "assets/kang-minyoung-sunlight.jpeg",
        size: "50 × 40cm",
        medium: "",
        description: ""
      },
      { title: "그대를 위해 2", src: "assets/kang-minyoung/for-you-2.jpeg", size: "91.0 × 65.0cm", medium: "", description: "" },
      { title: "Merry Christmas", src: "assets/kang-minyoung/merry-christmas.jpeg", size: "53.0 × 40.9cm", medium: "", description: "" }
    ]
  },
  {
    name: "박정숙",
    works: [
      {
        title: "달콤한 계절",
        src: "assets/cropped/park-jeongsook-sweet-season-crop.jpeg",
        size: "90.9 × 72.7cm",
        medium: "",
        description: ""
      }
    ]
  },
  {
    name: "심인희",
    works: [
      {
        title: "그대 그리고 나",
        src: "assets/sim-inhee-you-and-me.jpeg?v=2",
        size: "53.0 × 40.9cm",
        medium: "",
        description: ""
      }
    ]
  },
  {
    name: "이경희",
    works: [
      {
        title: "수줍게 피어나다",
        src: "assets/cropped/lee-gyeonghee-bloom-crop.jpeg",
        size: "53.0 × 45.5cm",
        medium: "",
        description: ""
      },
      { title: "태양을 닮은 너", src: "assets/lee-gyeonghee/like-the-sun.jpeg?v=2", size: "72.7 × 53.0cm", medium: "", description: "" }
    ]
  }
];
