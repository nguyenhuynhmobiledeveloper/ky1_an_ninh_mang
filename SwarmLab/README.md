# SwarmLab · Đồng thuận và phối hợp an toàn của mạng đa robot

Ứng dụng minh họa gián đoạn truyền thông trong môn An ninh mạng. Python tính quỹ đạo và trạng thái mạng. Trình duyệt phát lại bằng Canvas. Mọi tài nguyên giao diện đều nằm trong thư mục dự án.

## Chạy trên máy cá nhân

Dùng Python 3.9 trở lên và trình duyệt hiện đại. Mở Terminal trong thư mục chứa `app.py` và chạy

```sh
python3 app.py
```

Trên Windows có thể dùng `py app.py`. Mở [http://127.0.0.1:8765](http://127.0.0.1:8765). Dừng máy chủ bằng Ctrl+C. Nếu cổng đã bận, dùng `python3 app.py --port 8766` rồi đổi số cổng trong địa chỉ. Máy chủ chỉ lắng nghe trên máy đang chạy. Không cần pip hay Internet.

## Báo cáo trên màn hình

Mở [Kịch bản](http://127.0.0.1:8765/#scenarios) để xem mô hình, bốn kịch bản và kết luận. Mỗi kịch bản gồm điều kiện đầu vào, quá trình, kết quả và kết luận. Các minh họa trong tab này luôn dùng 6 robot, độc lập với cấu hình của tab Mô phỏng. Dùng A− hoặc A+ để chỉnh cỡ chữ. Dùng hai phím mũi tên trái và phải để đổi phần khi con trỏ không đặt trên thanh tua. Nút **In báo cáo** in đủ sáu phần.

Trong phần mất gói, chọn **Cuối lượt** rồi lần lượt chuyển qua 10%, 30% và 50% để đọc sai số ở giây 24. Trong phần DoS không bảo vệ, chọn **R1–R4 · 3,45 s** rồi chuyển sang phần DoS có bảo vệ. Hai phần này giữ cùng mốc tua để so sánh. Số liệu trong báo cáo là kết quả mẫu với các hằng số và hạt giống đi kèm dự án. Nếu chỉnh mô hình, hãy cập nhật cả nội dung báo cáo trong `web/index.html`.

## Minh họa thuật toán đồng thuận

Mở [Nguyên lý](http://127.0.0.1:8765/#theory) để đối chiếu bốn kịch bản. Cả bốn đều dùng đồng thuận đội hình Laplacian trên tâm ảo. Các liên kết đang hoạt động quyết định thành phần vận tốc đồng thuận. Cơ chế tránh va chạm sử dụng cảm biến cục bộ độc lập với mạng.

- Chọn R2 ở giây 0. Lần lượt chuyển từ mạng ổn định sang mất gói 30% rồi DoS. Sơ đồ, hàng thứ hai của ma trận Laplacian và công thức vận tốc cập nhật theo số hàng xóm còn kết nối. Trong lượt DoS, R2 có lại cả hai liên kết ở giây thứ 4.
- Chọn R1 ở giây 3,45 rồi đổi giữa hai kịch bản DoS. Hàng ma trận vẫn giống nhau vì lịch chặn giống nhau. Giá trị tâm ảo có thể khác do quỹ đạo đã thay đổi. Khi bật bảo vệ, R1 phản ứng với R4 nhờ cảm biến dù không có cạnh truyền thông trực tiếp giữa R1 và R4.
- Sơ đồ dùng các liên kết từ mô phỏng Python với 6 robot. Vị trí nút chỉ để minh họa mạng. Nút **In báo cáo** trong tab này in bảng đối chiếu và phần giải thích tĩnh.

## Trình diễn trong 2 phút

1. Chọn 6 robot, kịch bản **Mạng ổn định**, nhấn **Bắt đầu**. Giải thích robot trao đổi tâm ảo để xếp thành lục giác. Dùng tốc độ 2× nếu cần.
2. Đổi sang **Mất gói ngẫu nhiên**. Quan sát các đường đứt xám và tốc độ giảm sai số. Các liên kết được lấy mẫu lại mỗi 0,5 giây.
3. Chọn **DoS không bảo vệ**. Từ 0 đến trước 4 giây, R2 bị cô lập. Đường đỏ có dấu × chỉ liên kết bị chặn. Bấm **Xem lúc gần nhất** dưới các biểu đồ để thấy R1 và R4 tiến sát nhau tại 3,45 giây.
4. Bật **Tránh va chạm** ngay tại thời điểm này. Python tính lại toàn bộ lượt với cùng lịch ngắt và giữ vị trí thanh tua. Bấm **Xem lúc gần nhất** lần nữa để kiểm tra khoảng cách nhỏ nhất của cả lượt có bảo vệ.
5. Mở **So sánh** để giải thích kết quả, phát lại từng kịch bản hoặc xuất CSV. Mở **Nguyên lý** để xem thuật toán, tham số và nguồn tham khảo.

Phím cách dùng để phát hoặc dừng khi tiêu điểm nằm trên trang. Nút góc trên bên phải bản đồ phóng to vùng mô phỏng. Esc thu nhỏ. Có thể bấm vào biểu đồ để tua. Đường cong biểu diễn toàn bộ lượt chạy, dấu tròn đánh dấu thời điểm đang xem. Nút đặt lại trong cấu hình trả về ca mặc định, còn nút cạnh nút phát chỉ tua về đầu.

## Kết quả mẫu với 6 robot

| Kịch bản | Hội tụ (s) | Gần nhất (m) | Dưới ngưỡng (s) |
|---|---:|---:|---:|
| Mạng ổn định, có bảo vệ | 14,75 | 1,000 | 0,00 |
| Mất gói 30%, có bảo vệ | 20,15 | 1,003 | 0,00 |
| DoS không bảo vệ | 19,10 | 0,178 | 3,25 |
| DoS có bảo vệ | 19,20 | 0,819 | 0,00 |

Đây là số đo của demo, phụ thuộc điều kiện đầu và lịch ngắt. Khi giữ nguyên bảo vệ, có thể so sánh mạng ổn định với DoS để quan sát thay đổi thời gian hội tụ. Hai hàng DoS giúp tách tác dụng của lực đẩy. Kết quả nằm trên ngưỡng ở ca mặc định không bảo đảm an toàn với mọi đội hình hoặc tỷ lệ mất gói.

## Mô hình và chỉ số

- Robot điểm bậc nhất trong mặt phẳng, đơn vị mét và giây. Trục y hướng xuống theo Canvas. Vận tốc tối đa 1,25 m/s. Hướng biểu tượng khi đứng yên chỉ có tính minh họa.
- Robot i chia sẻ tâm ảo qᵢ = pᵢ − rᵢ, với rᵢ là độ lệch trên đa giác đều bán kính 2,32 m. Góc mục tiêu xoay 139° để các đường đi có thể cắt nhau. Vận tốc trước giới hạn là −0,22 L(t)q cộng lực đẩy. L(t) được áp dụng qua tổng hiệu trạng thái trên từng cạnh còn kết nối.
- Lực đẩy cục bộ có độ lớn 3,5 × max(0, 1,25 − d) cho mỗi cặp. Giả định cảm biến vị trí tương đối hoạt động độc lập với vô tuyến. Hai vòng nét đứt giao nhau khi d dưới 1,25 m. Hai vòng trong giao nhau khi d dưới 0,80 m. Vi phạm ngưỡng là cảnh báo khoảng cách, không phải kết luận đã có va chạm vật lý.
- Gián đoạn DoS là biến mô phỏng. Lịch cô lập lần lượt R2, R4, R6 trong các khoảng [0, 4), [8, 12), [16, 20). Với 4 robot, khoảng cuối quay lại R2. DoS ưu tiên hơn mất gói ngẫu nhiên khi cùng xảy ra. Hạt giống cố định giúp tái lập so sánh.
- Bước Euler 0,025 s. Báo cáo đo tại 481 mốc cách nhau 0,05 s từ 0 đến 24 s. Sai số là max ‖qᵢ − qⱼ‖. Hội tụ là thời điểm sớm nhất sai số duy trì ≤ 0,10 m đến hết lượt. Nếu chưa đạt, tăng thời lượng trong mã hoặc thử ít robot hơn. Thời gian dưới ngưỡng và tỷ lệ khả dụng dùng 480 mốc đầu đại diện các khoảng 0,05 s. Các giá trị nhỏ nhất lấy trên mẫu, không phải cực trị liên tục.
- Trang **Mô phỏng** xuất từng mẫu gồm tham số, vị trí, chỉ số, trạng thái từng liên kết (ok, loss, DoS). Trang **So sánh** xuất bốn hàng tổng hợp theo các cấu hình chuẩn với số robot hiện tại. Tùy chỉnh riêng không thay đổi bốn cấu hình chuẩn.

## Mã nguồn

- `simulation.py` chứa đồ thị, phương trình điều khiển, lịch gián đoạn và thống kê.
- `app.py` phục vụ giao diện và API, ví dụ [dữ liệu 6 robot](http://127.0.0.1:8765/api/simulate?n=6&loss=0&dos=1&safety=1).
- `web/` chứa HTML, CSS, JavaScript và biểu tượng. Để thay đổi tham số vật lý, đồng bộ phần thuyết minh và nhãn ngưỡng trong giao diện.
- `test_simulation.py` chạy bằng `python3 -m unittest -v`.

## Tài liệu tham khảo

1. Liu & Miah, [Decentralized Multi-Cobot Navigation Under Intermittent Communication](https://doi.org/10.3390/robotics15010004). Tham khảo ý tưởng phối hợp Laplacian.
2. Senejohnny, Tesi & De Persis, [A Jamming-Resilient Algorithm for Self-Triggered Network Coordination](https://arxiv.org/abs/1603.02563). Tham khảo gián đoạn liên kết do DoS.

Đây là mô hình giảng dạy rút gọn. Đội hình, lực đẩy, lịch ngắt và các số đo do demo xây dựng. Mô hình không tái hiện nguyên bản thuật toán tự kích hoạt, tìm đường A* hay vận chuyển vật thể.
