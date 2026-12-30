Để chạy được dự án SwarmLab

cd SwarmLab
python3 app.py

Nếu gặp lỗi cổng đã được sử dụng
OSError: [Errno 48] Address already in use

Có thể server cũ vẫn đang chạy. Bạn có thể mở trực tiếp trang web hoặc chạy bằng cổng khác:
python3 app.py --port 8888

python3 app.py --port 8765
