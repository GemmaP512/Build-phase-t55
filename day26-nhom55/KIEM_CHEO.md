# Biên bản kiểm chéo · Nhóm 55

Số liệu từ script ghép trên các bản đầu tiên trong `goc/` và các bản làm việc.

| Phase | Bản đầu | Bản hiện tại |
|---|---:|---:|
| Phase 1 | 31 | 30 |
| Phase 2 | 9 | 0 |

## Phase 1 · Các cảnh báo còn lại

| STT | Frame | Vật và tâm (m) | Cảnh báo | Trạng thái |
|---|---:|---|---|---|
| 1-2 | 3 | Car (27.7, 6.2) | chỉ người 1 gán | Cần rà trên CVAT |
| 1-2 | 3 | Pedestrian (21.6, 8.1) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 1-2 | 3 | Pedestrian (12.3, -8.2) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 1-2 | 3 | Pedestrian (20.5, -9.2) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 1-2 | 3 | Pedestrian (21.6, 8.7) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 1-2 | 3 | Pedestrian (35.0, -3.8) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 1-2 | 3 | Pedestrian (35.1, -5.2) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 1-2 | 3 | Pedestrian (35.1, -4.7) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 1-2 | 3 | Cyclist (26.5, 4.2) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 2-3 | 7 | Pedestrian (21.3, -9.2) | chỉ người 2 gán | Cần rà trên CVAT |
| 2-3 | 7 | Car (40.1, 6.1) | chỉ người 3 gán | Cần rà trên CVAT |
| 2-3 | 7 | Pedestrian (14.1, -6.7) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 2-3 | 7 | Pedestrian (33.6, -3.8) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 2-3 | 7 | Pedestrian (14.2, -6.1) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 2-3 | 7 | Van (34.9, 3.5) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 2-3 | 7 | Pedestrian (22.8, 8.6) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 2-3 | 7 | Pedestrian (33.6, -5.2) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 2-3 | 7 | Pedestrian (33.4, -4.5) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 2-3 | 7 | Car (24.6, 6.1) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 3-4 | 11 | Pedestrian (45.3, 8.7) | chỉ người 4 gán | Cần rà trên CVAT |
| 3-4 | 11 | Pedestrian (46.3, 9.4) | chỉ người 4 gán | Cần rà trên CVAT |
| 3-4 | 11 | Pedestrian (23.7, 8.0) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 3-4 | 11 | Pedestrian (32.7, -4.5) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 3-4 | 11 | Pedestrian (32.3, -3.8) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 4-5 | 16 | Pedestrian (24.6, 8.5) | chỉ người 5 gán | Cần rà trên CVAT |
| 4-5 | 16 | Pedestrian (30.3, -3.3) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 4-5 | 16 | Pedestrian (30.3, -3.3) | hướng lệch quá 15 độ | Cần rà trên CVAT |
| 4-5 | 16 | Pedestrian (30.6, -4.1) | hướng lệch quá 15 độ | Cần rà trên CVAT |
| 4-5 | 16 | Pedestrian (30.6, -4.8) | kích thước lệch quá 15% | Cần rà trên CVAT |
| 4-5 | 16 | Car (31.3, 6.7) | kích thước lệch quá 15% | Cần rà trên CVAT |

## Phase 2 · Các cảnh báo đã xử lý

| STT | Frame | Vật và tâm (m) | Cảnh báo ở bản đầu | Xử lý trong bản hiện tại |
|---|---:|---|---|---|
| 2-3 | 7 | Pedestrian gid=10 (21.3, -9.2) | chỉ người 2 gán | Dùng lại keyframe gid 10 từ Minh trong bản Huy |
| 3 | 10 | Pedestrian (22.3, -9.2) | thiếu gid | Thống nhất gid 10 |
| 3-4 | 11 | Pedestrian (22.6, -9.1) | khác gid: ? / 10 | Thống nhất gid 10 |
| 4 | 12 | Pedestrian (46.4, 9.3) | thiếu gid | Bỏ Shape nằm ngoài 40 m |
| 4 | 12 | Pedestrian (45.5, 8.6) | thiếu gid | Bỏ Shape nằm ngoài 40 m |
| 4 | 12 | Pedestrian (22.9, -9.1) | thiếu gid | Thống nhất gid 10 |
| 4 | 13 | Pedestrian (46.3, 9.3) | thiếu gid | Bỏ Shape nằm ngoài 40 m |
| 4-5 | 16 | Car gid=4 (23.4, 6.5) | khác gid: 4 / 3 | Đổi gid theo hai tâm xe để nối tiếp chuỗi |
| 4-5 | 16 | Car gid=16 (31.3, 6.7) | khác gid: 16 / 4 | Đổi gid theo hai tâm xe để nối tiếp chuỗi |

Đối chiếu bản hiện tại cho thấy 47 cặp ở bốn frame chung (15, 13, 12 và 7) trùng tâm và gid. Bản ghép có 17 Track trên 25 frame. Kết quả này kiểm tra tệp xuất, phần xác nhận trực quan cần xem trên CVAT.
