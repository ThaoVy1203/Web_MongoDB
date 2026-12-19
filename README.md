# WarrantyOps — Sổ bảo hành điện tử

Ứng dụng React, Express và MongoDB quản lý giấy bảo hành, nhắc hạn và tìm cửa hàng theo đơn vị bảo hành.

## Kiến trúc Monorepo

```text
Web_MongoDB/
├── backend/                  # Express v5 + Mongoose RESTful API (/v1)
│   ├── src/
│   │   ├── config/           # env.js, jwt.js, mongodb.js
│   │   ├── controllers/      # auth, record, ticket, customer, product, analytics
│   │   ├── middlewares/      # JWT authMiddleware, errorHandlingMiddleware
│   │   ├── models/           # User, Customer, Product, WarrantyRecord, WarrantyTicket
│   │   ├── routes/v1/        # /v1/status, /v1/auth, /v1/records, /v1/ai/device-insights
│   │   ├── services/         # Business logic, aiBranchService, analyticsService, seedService
│   │   ├── validations/      # Joi request validators
│   │   └── server.js
│   └── .env.example
└── frontend/                 # React 19 + Vite 6 + Tailwind CSS v4 + Framer Motion
    ├── src/
    │   ├── api/              # Axios client & API modules
    │   ├── components/       # PortalLayout, Modal, CertificateStudioModal (QR)
    │   ├── context/          # AuthContext, ToastContext
    │   └── pages/portal/     # Home, Lookup, MyDevices, StoreFinder, Auth
    └── .env.example
```

## Tính năng chính

### Cổng khách hàng
- Thêm giấy tại `/home` hoặc `/my-devices`. Tên đơn vị bảo hành (warrantyProvider, 2–120 ký tự) được lưu riêng với nơi mua hàng.
- Hồ sơ có hạn còn 0–30 ngày theo ngày Việt Nam được ưu tiên, trừ hồ sơ đã thu hồi. Chọn thiết bị để xem cửa hàng của từng đơn vị.
- Tại `/stores`, dùng GPS hoặc tìm và chọn một khu vực Việt Nam. Có thể bổ sung hoặc sửa đơn vị trên hồ sơ cũ. GPS cần HTTPS hoặc localhost.
- Trình duyệt tìm theo tên trên [Photon](https://photon.komoot.io/) dùng dữ liệu [OpenStreetMap](https://www.openstreetmap.org/copyright). Cần mạng. Vị trí GPS làm tròn đến 3 chữ số thập phân khi tìm cửa hàng. Tab nhớ khu vực thủ công hoặc lựa chọn GPS, không lưu tọa độ GPS trong MongoDB.
- Tối đa ba địa điểm trùng tên trong vòng 50 km được xếp theo khoảng cách đường thẳng. Dữ liệu bản đồ có thể thiếu chi nhánh và không xác nhận ủy quyền. Kiểm tra với đơn vị trước khi đến.
- Tra cứu theo serial, IMEI, điện thoại hoặc mã giấy tại `/lookup`. Thẻ QR có thể in hoặc tải PNG.
- Trang chủ và bản tin `/news` mở công khai. Bản tin tổng hợp bài báo và thảo luận theo dòng máy. Các mục đã lưu được giữ trong trình duyệt.
- Hồ sơ, thiết bị, tra cứu QR và tìm cửa hàng yêu cầu đăng nhập tài khoản khách hàng. Máy chủ giới hạn hồ sơ theo mã khách hàng. Hồ sơ cũ thiếu mã cần được đối chiếu trước khi gán cho tài khoản.
- Đăng nhập mới thay thế phiên trước. Các API quản trị và phiếu sửa chữa cũ đã ngừng phục vụ.

## Hướng dẫn Cài đặt & Chạy Dự án

### 1. Cài đặt Backend (`http://localhost:5000/v1`)
```bash
cd backend
cp .env.example .env
# Cập nhật MONGO_URI và đặt JWT_SECRET, JWT_REFRESH_SECRET thành hai chuỗi bí mật riêng.
npm install
# Chỉ chạy npm run seed nếu cần dữ liệu mẫu trong cơ sở dữ liệu thử nghiệm.
node src/server.js
```

### 2. Cài đặt Frontend (`http://localhost:5173`)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

*(Lưu ý: Trên Windows PowerShell nếu bị chặn script `npm.ps1`, dùng `npm.cmd` hoặc chạy `node ./src/server.js` trực tiếp).*

## Kiểm thử từ thư mục gốc

Dùng Node.js 22.14 trở lên và Chrome. Chạy lần đầu cần Internet để tải thư viện, ChromeDriver và MongoDB. Cài đặt và chạy toàn bộ bằng các lệnh sau.

```bash
npm ci
npm --prefix backend ci
npm --prefix frontend ci
npm test
```

Chạy riêng bằng `npm run test:unit` hoặc `npm run test:e2e`. Trên Windows, nếu PowerShell chặn `npm.ps1`, dùng `npm.cmd` thay cho `npm` trong các lệnh trên. Ví dụ, `npm.cmd test` chạy toàn bộ bộ kiểm thử.

Để xem Selenium thao tác trên Chrome trong PowerShell, dùng

```powershell
$env:SHOW_BROWSER = '1'
try { npm.cmd run test:e2e } finally { Remove-Item Env:SHOW_BROWSER }
```

Bộ [Selenium và kiểm thử tích hợp](e2e/warranty.test.js) tự build React, mở Express trên cổng tạm và chạy MongoDB cục bộ riêng. Không cần khởi động web, điền khóa API hay tạo tài khoản trước. Sau khi chạy, bộ test dọn dữ liệu tạm. Khi một ca giao diện lỗi, xem ảnh trong `test-results/<mã ca>.png` và URL trong terminal.

- Selenium kiểm tra đăng ký, đăng nhập, hồ sơ, nhắc hạn, tìm thiết bị, QR, tải PNG và lịch, gia hạn, trợ lý AI, bản tin, GPS, bản đồ và đánh giá chi nhánh.
- Kiểm thử tích hợp kiểm tra quyền giữa tài khoản, phiên đăng nhập, xóa hồ sơ, trùng serial, chống trùng bài và hạn mức SearchApi khi nhiều yêu cầu chạy đồng thời.
- Dữ liệu AI, GPS, địa điểm, đánh giá, tuyến đường và nguồn tin được mô phỏng. Bộ test kiểm tra lệnh in và tệp tải về. Chất lượng OCR, bản đồ trực tuyến, bản in giấy và thông tin chi nhánh thực tế cần kiểm tra riêng.

### Kiểm thử cửa hàng với dịch vụ thật

Chạy riêng `npm.cmd run test:live` trên PowerShell. Lệnh này nằm ngoài `npm test`. Thêm `$env:SHOW_BROWSER='1'` trước khi chạy để xem Chrome thao tác.

Kịch bản chọn Đà Nẵng, so sánh ba chế độ xếp hạng FPT Shop, vẽ tuyến OSRM và kiểm tra mẫu đánh giá cùng hai câu hỏi do AI tạo. Cần `backend/.env` có kết nối MongoDB, khóa SearchApi, cấu hình AI văn bản và ít nhất một chi nhánh FPT Shop tại Đà Nẵng đã xác minh còn hạn trong `searchApiBranches`.

Mỗi lần chạy dùng tối đa một yêu cầu SearchApi và một yêu cầu AI. Nếu có mẫu cũ, lần chạy tiếp theo có thể tiếp tục tốn credit vì kết quả mới chỉ lưu trong MongoDB tạm. Bộ đếm `searchApiUsage` của web vẫn ghi nhận lượt gọi thật. Nếu mọi mẫu đã là 1–4 sao, bài test đọc kết quả đã lưu. Không dùng dữ liệu giả khi mất mạng.

Để thử thêm vị trí thật của máy, bật `$env:SHOW_BROWSER='1'` và `$env:LIVE_GPS='1'`, chạy lại lệnh rồi cấp quyền vị trí trong Chrome. Photon sẽ nhận vị trí làm tròn để tìm cửa hàng gần máy. Khi xong, chạy `Remove-Item Env:LIVE_GPS`. Mặc định chỉ dùng khu vực Đà Nẵng.

Máy chủ không tự tạo dữ liệu mẫu. Đăng ký tài khoản để bắt đầu. Nếu bỏ trống khóa JWT, máy chủ tạo khóa tạm và người dùng cần đăng nhập lại sau mỗi lần khởi động.

## Đọc chứng từ và chuẩn bị bảo hành

Trong backend/.env, chọn ASSISTANT_PROVIDER=tokenharbor hoặc deepseek. Điền API key và model của nhà cung cấp. ASSISTANT_VISION_MODEL dành cho ảnh chứng từ và ảnh lỗi, ASSISTANT_TEXT_MODEL dành cho mô tả không có ảnh. Dùng model hỗ trợ Chat Completions. Khi gửi ảnh lỗi, model xử lý bản tóm tắt cũng được chọn từ ASSISTANT_VISION_MODEL.

Ví dụ dùng trực tiếp DeepSeek:
ASSISTANT_PROVIDER=deepseek
DEEPSEEK_API_KEY=<điền riêng trong .env>
DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
ASSISTANT_VISION_MODEL=deepseek-flash
ASSISTANT_TEXT_MODEL=deepseek-flash

TokenHarbor dùng TOKENHARBOR_API_KEY, TOKENHARBOR_BASE_URL=https://tokenharbor.ai/v1 và model deepseek-v4.1-flash:free cho hai biến ASSISTANT_VISION_MODEL, ASSISTANT_TEXT_MODEL. Điền key riêng trong backend/.env. DeepSeek trực tiếp dùng cấu hình bên trên.

Khởi động lại backend sau khi điền cấu hình. Không đặt API key trong frontend.

Form thêm hồ sơ có mục đọc ảnh JPEG, PNG hoặc WebP, tối đa 3 MB. Người dùng đồng ý gửi ảnh rồi kiểm tra thông tin trước khi áp dụng. Ảnh chỉ được xử lý trong yêu cầu, chưa lưu vào kho chứng từ.

Trang Tìm cửa hàng có nút Chuẩn bị bảo hành. Điền mô tả, tối đa hai ảnh lỗi, nhờ AI đặt câu hỏi bổ sung, chỉnh bản nháp rồi sao chép hoặc in bằng trình duyệt để lưu PDF. Biểu mẫu vẫn in được khi chưa cấu hình AI. Bản chuẩn bị hiện được giữ trong bộ nhớ khi cửa sổ mở, cần xuất trước khi đóng.

## Nguồn phản hồi bảo hành

Chạy npm ci trong backend sau khi cập nhật. Khởi động API như bình thường. Bộ thu thập chạy sau 15 giây khi MongoDB đã kết nối. Để chạy riêng, đặt WARRANTY_CRAWL=off trong backend/.env và dùng npm --prefix backend run crawl:warranty theo lịch. Lệnh này chỉ quét các nguồn đến hạn. Cần có tiến trình chạy để cập nhật.

- Mỗi 15 phút kiểm tra lịch MongoDB, mỗi nguồn thành công được đọc lại sau 6 giờ. Mặc định có 14 truy vấn RSS riêng cho VOZ và Facebook theo 7 chuỗi. Đặt WARRANTY_TINHTE=on nếu muốn thêm 3 chuyên mục Tinh tế. Liên kết Facebook hoặc VOZ do RSS tìm kiếm trả về có thể yêu cầu đăng nhập, thay đổi hoặc biến mất. Không đăng nhập hay tải nội dung từ các liên kết đó.
- Từng nguồn có khóa 3 phút trong warrantyFeeds, thời hạn tải 12 giây, tối đa 1,5 MB và 500 mục. Các lượt tải cách nhau ít nhất 2 giây trong cùng tiến trình. Có ETag, Last-Modified, thử lại lỗi mạng tạm thời và tăng thời gian chờ sau lỗi. Kiểm tra failures, nextAt, lastSuccess, checked, matched, added. Lịch thành công kiểm tra lại sau 1 giờ nếu còn bài vượt hạn mức AI.
- warrantySignals dùng khóa băm URL và dấu vân tay nội dung chuẩn hóa. Chỉ giữ liên kết, nguồn, nhãn và thông tin phục vụ ghép địa điểm trong 365 ngày từ lúc đăng. Bài sửa tại cùng URL không được phân tích lại tự động. Không lưu nguyên văn bài. Tìm kiếm RSS chỉ dùng tiêu đề để lọc bài và không chấm điểm.
- WARRANTY_FEEDS=[] nhận mảng JSON từ cấu hình máy chủ. Ví dụ minh họa cho một nguồn RSS/Atom do đối tác cấp riêng cho chi nhánh là [{"url":"https://example.org/reviews.xml","provider":"FPT Shop","branch":"node123","ai":true}]. Thay bằng URL HTTPS tin cậy và mã OSM đã xác minh, không nhập đường dẫn người dùng gửi. Bỏ branch nếu nguồn chung. Bảy thương hiệu mặc định được định nghĩa tại warrantyFeed.js. Với bài chung, chỉ ghép khi có tên thương hiệu ngay trước số nhà, tên đường, dấu phẩy và thành phố khớp. Hiện nhận diện Hà Nội, TP.HCM, Hải Phòng, Cần Thơ và Đà Nẵng. Thiếu dữ kiện thì chỉ hiện ở cấp chuỗi.
- Chỉ bật ai cho nguồn cho phép xử lý ngoài hệ thống. WARRANTY_FORUM_AI=off mặc định. Khi bật on, nội dung RSS Tinh tế phù hợp được chuyển đến ASSISTANT_PROVIDER với ASSISTANT_TEXT_MODEL, tối đa 8 bài mỗi nguồn mỗi lượt. Bộ lọc bỏ số điện thoại thông thường, email và URL nhưng không đảm bảo ẩn danh toàn bộ văn bản. Không gửi vị trí, hồ sơ hay giấy bảo hành của người dùng cho mô hình này.
- POST /v1/warranty/signals chỉ đọc MongoDB, tối đa 3 địa điểm, 100 bài gần nhất mỗi nhóm và tối đa 6 liên kết mỗi kênh VOZ, Facebook và nguồn khác. Cần ít nhất 5 bài đã phân loại tại mỗi điểm để gợi ý. Điểm so sánh = 0.65 × (tích cực + trung lập / 2 + 3) / (tổng + 6) + 0.35 / (1 + km / 5). Khoảng cách là đường thẳng. Đây là chỉ báo tham khảo, không xác minh nơi tiếp nhận bảo hành.
- GOOGLE_PLACES_API_KEY để trống mặc định. Nếu sử dụng, bật Places API (New) trong Google Cloud, giới hạn khóa phía server và đặt hạn ngạch trước khi dùng vì Text Search có trường rating có thể phát sinh phí. POST /v1/warranty/ratings chỉ được gọi khi khách hàng bấm xem sao, gửi tên đơn vị và vị trí làm tròn. Tối đa 3 lần mỗi tài khoản và 20 lần mỗi tiến trình mỗi phút. Danh sách Google Maps riêng, không lưu điểm trong MongoDB và không chuyển dữ liệu đó cho AI. Người xem cần đối chiếu địa chỉ.

### Bản tổng hợp AI

WARRANTY_BRIEFS=on bật tổng hợp nền khi chạy crawler. Chỉ số lượng bài, kênh, chủ đề, nhãn cảm xúc được gửi tới mô hình văn bản. Không gửi tiêu đề, URL, tên chuỗi, địa chỉ hay dữ liệu Google Maps. Các bản có cùng thống kê và cùng phạm vi có thể dùng chung kết quả. Cache warrantyBriefs hết hạn sau 7 ngày và bản cũ không hiển thị khi số liệu đổi. Có thể tắt riêng bằng WARRANTY_BRIEFS=off. Tính năng này độc lập với WARRANTY_FORUM_AI và không cần Google Places. Số bài ở cấp chuỗi không được dùng để chấm điểm từng chi nhánh.

### So sánh chi nhánh

- Bản đồ hợp nhất tối đa 50 điểm Photon và các địa điểm Maps đã lưu trong bán kính 50 km. Nút “Tìm thêm chi nhánh trên Maps” gửi tên chuỗi và tọa độ làm tròn hai chữ số thập phân tới SearchApi. Lưu kết quả theo vùng trong 6 ngày, địa điểm trong 7 ngày. Mỗi lần cập nhật lấy một trang, không bảo đảm tìm hết mọi cửa hàng.
- Nút “Lấy phản hồi” bổ sung mẫu từ các địa điểm đã có mã Maps, tối đa hai lượt cho một lần bấm. Chọn một điểm cụ thể để xem và tải riêng phản hồi của địa điểm đó.
- “Nhờ AI chọn” so sánh tối đa sáu điểm gần nhất có mẫu 1–4 sao còn hạn. Máy chủ xác minh lại mã chi nhánh và thương hiệu. Chỉ gửi số liệu tổng hợp ẩn danh tới model văn bản, không gửi tên, địa chỉ hoặc tọa độ. Kết quả được dùng lại tối đa một giờ cho cùng dữ liệu và khoảng cách. Nếu AI lỗi, người dùng vẫn có thể chọn Cân bằng, Gần nhất hoặc Điểm cao.
- Mẫu ưu tiên điểm thấp để phát hiện vấn đề cần hỏi. Ít phản hồi không đồng nghĩa chất lượng dịch vụ cao. Xác nhận cửa hàng tiếp nhận máy trước khi đi.

### Đánh giá theo địa chỉ qua SearchApi.io

Điền SEARCHAPI_API_KEY trong backend/.env và khởi động lại backend. Trên trang Tìm cửa hàng, chọn điểm và bấm “Xem phản hồi 1–4 sao”. Khi thiếu key, web vẫn có liên kết tìm trên Google Maps.

- Mở bản đồ hoặc chọn điểm chỉ đọc cache. POST /v1/warranty/branch-reviews yêu cầu đăng nhập khách hàng. Backend tìm địa điểm qua google_maps, kiểm tra tên đơn vị, số nhà, đường, thành phố và bán kính 120 m từ tọa độ cửa hàng. Thiếu địa chỉ hoặc có nhiều kết quả phù hợp thì dừng. Chức năng này gửi tọa độ của cửa hàng.
- Với duy nhất một địa điểm khớp, gọi google_maps_reviews bằng place_id, sort_by=lowest_rating, num=20. Mỗi lượt chỉ lấy một trang. Loại bài trùng, bài thiếu nội dung và bài 5 sao. Thống kê chủ đề trên toàn bộ mẫu, phân bố sao chỉ cho nhóm nhắc đến bảo hành hoặc đổi trả. Với địa chỉ đã đối chiếu, người dùng có thể đổi mẫu cũ sang mẫu 1–4 sao bằng một lượt gọi theo ID địa điểm đã lưu. Phân biệt điểm chung với phân bố số sao của các bài có từ khóa bảo hành hoặc đổi trả. Đây là mẫu nhỏ, không dùng để xếp hạng tự động. AI so sánh số lượng theo chủ đề, nhóm sao, điểm trung bình, tổng lượt và khoảng cách đường thẳng. Không lưu văn bản nhận xét hoặc thông tin người viết.
- MongoDB searchApiBranches lưu thống kê 7 ngày, kết quả không xác định được chi nhánh 6 giờ. searchApiUsage đếm các lần gọi ra ngoài theo mã băm của key, kể cả lỗi và timeout. SEARCHAPI_CREDIT_LIMIT=100 là trần tổng tích lũy, không tự đặt lại theo tháng. SEARCHAPI_HOURLY_LIMIT=20 áp dụng cho 60 phút gần nhất. Điều chỉnh các biến này theo số lượt thực tế còn lại trong tài khoản. Mức dùng bên ngoài ứng dụng không được đồng bộ.

SEARCHAPI_DAILY_LIMIT=10 giới hạn tổng số lượt gọi SearchApi cho mọi người dùng chung key trong một ngày theo giờ Việt Nam. Hạn mức ngày đặt lại lúc 00:00, hạn mức tổng vẫn giữ nguyên. Mỗi chi nhánh mới thường dùng hai lượt. Đọc cache không tính lượt.

### Bản đồ và so sánh chi nhánh

Trang /stores kết hợp điểm Photon với các địa chỉ đã đối chiếu còn hạn trong MongoDB ở phạm vi 50 km. Số thứ tự từng ghim theo khoảng cách đường thẳng được giữ khi đổi cách sắp xếp. Khi chưa có đủ phản hồi bảo hành cho từng điểm, mục Gợi ý dùng trọng số 55% cho (điểm chung × số lượt + 4 × 50) / (số lượt + 50) / 5 và 45% cho 1 / (1 + km / 5). Nếu không có điểm, dùng mốc trung tính 4 để so sánh và hiển thị chưa có điểm. Không dùng số khiếu nại trong mẫu 1–4 sao để xếp hạng.

Nút Vẽ đường ô tô gửi hai tọa độ làm tròn bốn chữ số thập phân đến router.project-osrm.org. Nếu máy chủ lỗi mạng hoặc trả 5xx, ứng dụng thử routing.openstreetmap.de của FOSSGIS. Thời gian ước tính không có giao thông trực tiếp. Tuyến được giữ trong bộ nhớ đến khi đổi điểm xuất phát, đơn vị hoặc rời trang. Các máy chủ công cộng phù hợp cho bản demo, cần chọn dịch vụ định tuyến có hạn mức phù hợp khi triển khai ở quy mô lớn.
