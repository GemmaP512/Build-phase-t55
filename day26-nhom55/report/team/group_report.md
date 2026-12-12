# Báo cáo nhóm — Day 26

## 1. Thông tin nhóm

- Tên nhóm: Nhóm 55
- Số thành viên: 5
- Thành viên, MSSV, khúc frame và vai trò: xem [TEAM.md](../../TEAM.md)

## 2. Quy trình phối hợp và hiệu chỉnh

Cả năm thành viên đã xem frame **0 và 12** để cùng hiệu chỉnh tiêu chí gán nhãn trước khi làm khúc được giao. Hồ sơ không có số đếm riêng cho các điểm bất đồng ở hai frame hiệu chỉnh.

Nhóm chia 25 frame thành năm khúc, tính cả hai đầu. Frame **3, 7, 11 và 16** là các frame chung để đối chiếu. Phase 1 kiểm tra số box, lớp, kích thước và hướng. Khi ghép, script lấy box ở frame chung từ người đứng trước. Phase 2 đối chiếu thêm `gid` để một vật giữ cùng ID qua chỗ bàn giao. Các quyết định và căn cứ được ghi trong [sổ quyết định](../../QUYET_DINH.md).

## 3. Số liệu bất đồng trước và sau xử lý

Số liệu dưới đây lấy từ `tools/ghep.py`, so sánh lần ghép các bản đầu trong `goc/` với lần ghép các bản làm việc hiện tại.

| Phase | Số dòng bất đồng ban đầu | Số dòng còn lại | Cảnh báo gặp nhiều nhất ở bản đầu |
|---|---:|---:|---|
| Phase 1 | 31 | 30 | 22 dòng kích thước lệch quá 15% |
| Phase 2 | 9 | 0 | 5 dòng thiếu `gid` |

Bản ghép [Phase 1](../../nop_bai/p1/nhom.json) có **259 cuboid**. Sau lần cập nhật của thành viên số 1, cảnh báo khác lớp ở frame 3 đã hết. Còn 9 dòng ở frame 3, 10 ở frame 7, 5 ở frame 11 và 6 ở frame 16.

Bản ghép [Phase 2](../../nop_bai/p2/nhom.json) có **17 Track trên 25 frame**. Tất cả 47 cặp box ở bốn frame chung khớp tâm và `gid`, không còn box thiếu ID hoặc trùng ID trong cùng frame. Đây là kết quả kiểm tra tệp. Nhóm vẫn cần đối chiếu hình học và quá trình bám vật trên CVAT. Xem chi tiết ở [biên bản kiểm chéo](../../KIEM_CHEO.md).

## 4. Ba ca khó nhất

1. **Pedestrian `gid=10` ở khúc Minh → Huy → Dương (frame 7–15).** Ở frame 7, script chỉ thấy box trong bản Minh. Track frame 10–11 của Huy và Track frame 12–15 của Dương còn trống ID ở bản đầu. Bản làm việc dùng lại keyframe 7 của Minh trong khúc Huy, giữ khoảng trống ở frame 8–9 và dùng `gid=10` cho hai Track. Nhờ vậy hai đoạn nối về cùng ID mà không thêm box ở hai frame trống.
2. **Ba Shape Pedestrian ở frame 12–13.** Cả ba Shape chưa có ID, với tâm cách gốc LiDAR hơn 45 m. Bản Dương bỏ chúng theo ngưỡng 40 m của guideline. Biên bản giữ lại tọa độ và trạng thái xử lý để nhóm có thể đối chiếu với CVAT.
3. **Hai Car ở frame 16, chỗ nối Dương → Thanh.** Tâm (23.40, 6.49) và (31.26, 6.69) trùng giữa hai bản nhưng ID ban đầu khác. Bản Thanh giữ nguyên hình học hai Track và đổi ID về `4` và `16` theo thứ tự hai tâm trên, nối tiếp ID của các frame trước.

## 5. Tổng hợp đóng góp

| Thành viên | Khúc frame | Phần việc có trong hồ sơ |
|---|---|---|
| Phạm Trần Anh | 0–3 | Phụ trách file số 1 và điều phối ghép hai phase. |
| Nguyễn Viết Minh | 3–7 | Phụ trách file số 2 và cung cấp mốc bàn giao cho `gid=10` ở frame 7. |
| Phạm Quang Huy | 7–11 | Phụ trách file số 3. Khúc này được đối chiếu với Minh ở frame 7 và Dương ở frame 11. |
| Cao Văn Dương | 11–16 | Phụ trách file số 4. Khúc này có các mục kiểm tra về vùng gán, `gid=10` và ID xe bàn giao tại frame 16. |
| Lê Đức Thanh | 16–24 | Phụ trách file số 5. Hai Track xe ở frame 16 được đối chiếu với khúc của Dương. |

Xem [TEAM.md](../../TEAM.md) để đối chiếu MSSV và mở báo cáo cá nhân của từng thành viên.

## 6. Nếu làm lại

- Lưu ảnh hoặc ghi số điểm khác biệt ở frame 0 và 12 ngay lúc hiệu chỉnh để lần sau có thể so các quyết định với dữ liệu gốc.
- Khi bàn giao, ghi một dòng cho mỗi vật với frame, lớp, tâm box và ID đã thống nhất. Nếu vật xuất hiện lại sau đoạn trống, đối chiếu camera và các frame lân cận trước khi dùng lại ID.
- Kiểm tra sổ ID ở mỗi lần bàn giao để phát hiện ID trống, trùng hoặc bỏ số. Track của Thanh từ frame 19 đã đổi từ `gid=100` sang `17` để dãy ID liên tiếp từ 1 đến 17.
