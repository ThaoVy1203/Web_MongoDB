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

```bash
node --test backend/test/*.test.js frontend/test/*.test.js
npm --prefix frontend run build
```

Máy chủ không tự tạo dữ liệu mẫu. Đăng ký tài khoản để bắt đầu. Nếu bỏ trống khóa JWT, máy chủ tạo khóa tạm và người dùng cần đăng nhập lại sau mỗi lần khởi động.
