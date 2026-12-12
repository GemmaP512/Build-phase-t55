# Sổ quyết định · Nhóm 55

Sổ ghi các quyết định theo phân công và các thay đổi có bằng chứng trong dữ liệu. Cả năm thành viên đã xem frame 0 và frame 12 trong bước hiệu chỉnh. Chưa có biên bản riêng ghi các điểm bất đồng ở hai frame này.

| # | Frame, vật | Vấn đề | Xử lý đã áp dụng | Căn cứ |
|---:|---|---|---|---|
| 1 | Toàn chuỗi | Chia khúc và ghép frame chung | Dùng phân công trong [TEAM.md](TEAM.md). Bản ghép dùng box của thành viên đứng trước ở frame chung 3, 7, 11 và 16. | Bảng phân công và script ghép |
| 2 | Frame 7–15, Pedestrian gid 10 | Khuyết keyframe ở chỗ nối và thiếu ID | Bản Huy dùng lại keyframe 7 của Minh và giữ khoảng trống ở frame 8–9. Hai Track ở frame 10–11 của Huy và 12–15 của Dương dùng gid 10. | Bản cập nhật JSON theo yêu cầu trưởng nhóm |
| 3 | Frame 12–13, ba Shape Pedestrian | Chưa có ID, tâm ở ngoài vùng gán | Bản Dương bỏ ba Shape có tâm xa hơn 45 m theo ngưỡng 40 m trong [guideline](GUIDELINE.md). | Tọa độ tâm và bản cập nhật JSON |
| 4 | Frame 16, hai Car | Lệch gid giữa Dương và Thanh | Giữ hình học hai Track. Tâm (23.40, 6.49) dùng gid 4 và tâm (31.26, 6.69) dùng gid 16 theo chuỗi trước frame 16. | Tâm box trùng tại frame 16 và chuỗi ID trước đó |
| 5 | Sổ ID | Khôi phục các dòng ID từ dữ liệu | Một dòng mỗi Track trong [bản ghép Phase 2](nop_bai/p2/nhom.json). Cột người cấp ghi STT suy ra từ khúc giữ frame xuất hiện đầu tiên. Frame đầu và cuối là hai mốc quan sát, có thể có đoạn trống giữa hai mốc. | Bản ghép Phase 2 |

Cần nhóm xác nhận người cấp nếu khác STT suy ra. Track của Thanh xuất hiện từ frame 19 được đổi từ gid 100 sang 17 để dãy ID của bản ghép liên tiếp từ 1 đến 17.
