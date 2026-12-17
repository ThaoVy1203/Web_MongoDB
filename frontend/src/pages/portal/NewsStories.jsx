import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { useDeviceInsights } from "../../hooks/useDeviceInsights";
import { articles } from "../../utils/newsArticles";
import "./news.css";

export const guides = [
  {
    id: "truoc-khi-het-han", topic: "Bảo hành", image: "warranty-check.webp",
    title: "Còn 30 ngày bảo hành, bạn nên kiểm tra gì?",
    snippet: "Một lỗi chỉ xuất hiện lúc sạc hay sau vài giờ sử dụng rất dễ bị bỏ qua. Hãy ghi lại dấu hiệu và chuẩn bị giấy tờ khi máy vẫn còn hạn.",
    sections: [
      ["Đối chiếu ngày hết hạn", "Mở Hồ sơ và chọn nhóm sắp hết hạn. So ngày hiển thị với chứng từ của nơi bán. Nếu bạn có gói gia hạn, hãy kiểm tra cả thời hạn trên hợp đồng bổ sung và tên đơn vị tiếp nhận."],
      ["Ghi lại lần xảy ra lỗi", "Thử dùng máy theo thói quen hằng ngày. Khi gặp trục trặc, ghi lại thời điểm, ứng dụng đang mở và thao tác ngay trước đó. Chẳng hạn, “camera bị đứng sau khi chuyển sang quay video” giúp người tiếp nhận hình dung rõ hơn “máy bị đơ”."],
      ["Hỏi nơi tiếp nhận từ sớm", "Chuẩn bị hóa đơn và số sê-ri. Liên hệ nơi bảo hành để hỏi về lịch tiếp nhận, giấy tờ cần mang và cách xác định ngày yêu cầu bảo hành. Đừng chờ đến ngày cuối mới hỏi."]
    ],
    action: ["Xem hồ sơ sắp hết hạn", "/home?filter=expiring"]
  },
  {
    id: "dia-diem", topic: "Cửa hàng", image: "apple-gps-route.jpg",
    title: "Tìm đúng nơi nhận bảo hành gần bạn",
    snippet: "Bắt đầu từ tên đơn vị trên phiếu bảo hành, sau đó chọn vị trí hiện tại hoặc khu vực bạn định ghé.",
    sections: [
      ["Xem lại tên đơn vị", "Một chiếc máy có thể được bán tại cửa hàng này nhưng do trung tâm khác tiếp nhận bảo hành. Đọc mục đơn vị bảo hành trên phiếu và đối chiếu với hồ sơ đã lưu."],
      ["Chọn điểm xuất phát", "Vào Tìm cửa hàng, chọn thiết bị và dùng GPS nếu bạn muốn tìm quanh mình. Nếu dự định ghé sau giờ làm, nhập khu vực gần văn phòng rồi chọn địa điểm phù hợp trong gợi ý."],
      ["Xác nhận trước khi đi", "Mở bản đồ để xem địa chỉ và đường đi. Gọi trước để xác nhận chi nhánh có nhận đúng dòng máy và loại bảo hành của bạn."]
    ],
    action: ["Tìm cửa hàng", "/stores"]
  },
  {
    id: "doc-tin", topic: "Thiết bị", image: "apple-hero-devices.jpg",
    title: "Máy của bạn có gặp lỗi giống bài đăng trên diễn đàn?",
    snippet: "Ba chi tiết giúp phân biệt trải nghiệm của một người dùng với vấn đề liên quan đến máy của bạn.",
    sections: [
      ["Khớp cả phiên bản", "Đối chiếu tên đầy đủ của dòng máy, kể cả các hậu tố như Pro hoặc Plus. Nếu bài viết nói về lỗi sau cập nhật, xem tác giả đang dùng phiên bản phần mềm nào."],
      ["Đọc ngày đăng và phản hồi", "Mở bài gốc và tìm những cập nhật sau ngày đăng. Có thể tác giả đã xác nhận lỗi biến mất sau một bản vá, trong khi tiêu đề cũ vẫn giữ nguyên."],
      ["So sánh tình huống", "So thao tác dẫn đến lỗi với điều bạn thực sự gặp. Nhiều bài cùng nhắc đến một triệu chứng chưa cho biết tỷ lệ máy mắc lỗi. Nếu cần bảo hành, hãy mô tả hiện tượng trên chính thiết bị của bạn."]
    ],
    action: ["Xem thiết bị", "/my-devices"]
  },
  {
    id: "chung-tu", topic: "Hồ sơ", image: "hero-workspace.jpg",
    title: "Lưu hóa đơn thế nào để dễ tìm lại khi cần?",
    snippet: "Đặt tên hồ sơ, đối chiếu số sê-ri và kiểm tra lại thẻ QR trước khi cất hóa đơn.",
    sections: [
      ["Chụp đủ các góc", "Đặt hóa đơn trên mặt phẳng, tránh bóng đèn phản chiếu. Phóng to ảnh để kiểm tra tên sản phẩm, ngày mua và thông tin cửa hàng còn đọc được."],
      ["Phân biệt những máy cùng tên", "Khi thêm hồ sơ, dùng tên dòng máy đầy đủ. Đối chiếu từng ký tự của số sê-ri với máy, nhất là khi gia đình có nhiều thiết bị giống nhau."],
      ["Thử tra cứu", "Mở thẻ QR trong hồ sơ và kiểm tra lại thông tin chứng từ. Giữ hóa đơn gốc để xuất trình nếu đơn vị bảo hành yêu cầu."]
    ],
    action: ["Mở hồ sơ", "/home"]
  }
].map(g => ({ ...g, imageUrl: "/assets/" + g.image, source: "WarrantyOps", kind: "Cẩm nang" }));

export function Cover({ story, eager }) {
  return <div className="press-cover">
    <img loading={eager ? "eager" : "lazy"} alt="" referrerPolicy="no-referrer"
      src={story.imageUrl || "/assets/apple-hero-devices.jpg"}
      onError={e => {
        const img = e.currentTarget;
        if (!img.src.endsWith("/assets/apple-hero-devices.jpg")) img.src = "/assets/apple-hero-devices.jpg";
      }}/>
  </div>;
}

function DeviceHeadlines({ devices }) {
  const [choice, setChoice] = useState("");
  const record = devices.find(r => r._id === choice) || devices[0];
  const [requested, setRequested] = useState(false);
  const { insight, loading, error, refresh } = useDeviceInsights(requested ? record.productName : "", record.category);
  const stories = articles(insight?.deviceName === record.productName ? insight.sources : []).slice(0,3);
  return <div className="device-headlines">
    <div className="headline-controls">
      <select aria-label="Chọn thiết bị để xem tin" value={record._id}
        onChange={e => { setChoice(e.target.value); setRequested(true); }}>
        {devices.map(r => <option key={r._id} value={r._id}>{r.productName}</option>)}
      </select>
      {!requested ? <button onClick={() => setRequested(true)}>Tìm bài báo và lỗi thường gặp</button> :
        <Link to={"/news?device="+encodeURIComponent(record.productName)}>Xem chi tiết và lỗi thường gặp <ArrowUpRight size={16}/></Link>}
    </div>
    {requested && (loading ? <p role="status">Đang tìm bài liên quan…</p> :
      error ? <p role="alert">{error} <button onClick={refresh}>Thử lại</button></p> :
      !stories.length ? <p role="status">Chưa có bài khớp với {record.productName}. Mở chi tiết để xem gợi ý kiểm tra chung.</p> :
      <div className="press-grid">{stories.map(item =>
        <a key={item.url} href={item.url} target="_blank" rel="noopener noreferrer">
          <Cover story={item}/>
          <span className="press-tag">{item.source || item.kind} {item.date && "· "+item.date}</span>
          <h3>{item.title} ↗</h3>
        </a>)}</div>)}
    <h3 className="guides-heading">Cẩm nang bảo hành</h3>
  </div>;
}

export function NewsPreview({ devices }) {
  return <section className="press-preview">
    <div className="press-heading">
      <h2>Bản tin thiết bị</h2>
      <Link to="/news">Xem tất cả <ArrowUpRight size={18}/></Link>
    </div>
    {!!devices?.length && <DeviceHeadlines devices={devices}/>}
    <div className="press-grid">
      {guides.slice(0,3).map(story => <Link key={story.id} to={"/news?story=" + story.id}>
        <Cover story={story}/>
        <span className="press-tag">Cẩm nang · {story.topic}</span>
        <h3>{story.title}</h3>
      </Link>)}
    </div>
  </section>;
}
