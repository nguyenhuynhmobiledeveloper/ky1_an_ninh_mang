Để chạy được dự án SwarmLab

cd SwarmLab
python3 app.py

Nếu gặp lỗi cổng đã được sử dụng
OSError: [Errno 48] Address already in use

Có thể server cũ vẫn đang chạy. Bạn có thể mở trực tiếp trang web hoặc chạy bằng cổng khác:
python3 app.py --port 8888

python3 app.py --port 8765

## Trang chủ mới

Mở [Trang chủ](http://127.0.0.1:8765/) sau khi khởi động máy chủ. Nếu vẫn thấy giao diện cũ, dùng Ctrl+C tại Terminal đang chạy bản cũ rồi chạy lại `python3 app.py` trong thư mục SwarmLab. Khi dùng `--port`, đổi cổng trong đường dẫn cho khớp.

- [Demo bài báo 3](http://127.0.0.1:8765/paper) mô phỏng ba robot vận chuyển hàng khi bị gián đoạn truyền thông. Chọn TN 9 và bấm **Ngắt kế tiếp** để quan sát R2 dùng dự đoán.
- [SwarmLab](http://127.0.0.1:8765/swarm) mở phần đồng thuận đội hình và bốn kịch bản an ninh mạng.

Xem [hướng dẫn trình bày và kiểm thử](SwarmLab/README.md).
