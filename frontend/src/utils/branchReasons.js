const number = n => n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
const distance = km => km < 1 ? Math.round(km * 1000) + " m" : number(km) + " km";
const labels = {
  staff: "nhân viên", speed: "thời gian xử lý", policy: "chính sách đổi trả",
  parts: "linh kiện", cost: "chi phí", contact: "liên hệ",
};

export function branchReasons(winner, choices) {
  const others = choices.filter(s => s !== winner);
  const nearest = others.reduce((a, b) => a.km <= b.km ? a : b);
  const gap = nearest.km - winner.km;
  const ratings = others.map(s => s.rating).filter(n => n > 0);
  const delta = Math.round((winner.rating - Math.max(...ratings)) * 10) / 10;
  const { count, warranty, topics = {}, stars = [] } = winner.reviews;
  const low = (stars[0] || 0) + (stars[1] || 0);
  const topic = Object.keys(topics).filter(k => labels[k]).sort((a,b) => topics[b] - topics[a])[0];
  return [
    {
      title: "Khoảng cách",
      value: distance(winner.km) + " từ điểm xuất phát",
      detail: Math.abs(gap) < 0.01 ? "Gần ngang " + nearest.street :
        (gap > 0 ? "Gần hơn " : "Xa hơn ") + nearest.street + " khoảng " + distance(Math.abs(gap)),
    },
    {
      title: "Google Maps",
      value: winner.rating ? number(winner.rating) + "/5 · " + number(winner.votes || 0) + " lượt" : "Chưa có điểm",
      detail: !winner.rating || !ratings.length ? "Chưa đủ điểm để đối chiếu" :
        delta === 0 ? (ratings.every(r => r === winner.rating) ? "Các điểm có cùng số sao" : "Đồng hạng cao nhất") :
        (delta > 0 ? "Cao hơn " : "Thấp hơn ") + number(Math.abs(delta)) + " sao so với " +
          others.find(s => s.rating === Math.max(...ratings)).street,
    },
    {
      title: "Bảo hành và đổi trả",
      value: warranty ? warranty + "/" + count + " bài đề cập" : "Chưa có phản hồi riêng",
      detail: !warranty ? "Không có bài nào trong " + count + " bài nhắc đến bảo hành hoặc đổi trả" :
        [low ? low + " bài chấm 1–2 sao" : "", topic ? topics[topic] + " bài nhắc " + labels[topic] : ""]
          .filter(Boolean).join(" · ") || "Chưa đủ thông tin để xác định vấn đề cụ thể",
    },
  ];
}
