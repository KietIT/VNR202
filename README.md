# Sổ tay VNR202

Website ôn tập **Lịch sử Đảng Cộng Sản Việt Nam**, viết bằng HTML, CSS và JavaScript dạng ES module. Thư mục `public/` chứa toàn bộ website. Người học có thể ôn theo phần, luyện đề có giới hạn thời gian, tìm câu hỏi, xem lịch sử và viết ghi chú trên cùng một trình duyệt.

## Chạy tại máy

Từ thư mục gốc, dùng Python 3 và mở [localhost:8000](http://localhost:8000).

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory public
```

## Ngân hàng câu hỏi

Dữ liệu lấy từ bộ Quizlet **VNR202 - CHUẨN NHUNG HOÀNG**. Tệp HTML đã lưu chứa đủ 454 ID trong danh sách thứ tự gốc. Sau đối chiếu có 449 câu một đáp án, 5 câu nhiều đáp án, 43 thẻ có ghi chú hoặc lời giải và 1 thẻ có ảnh. Website chia tuần tự thành 22 phần × 20 câu và phần cuối 14 câu.

Mỗi câu giữ ID Quizlet dạng chuỗi. Công cụ nhập đọc nội dung có định dạng, giữ vị trí in đậm, in nghiêng, gạch chân và tô nền. Câu 1 dùng bản ảnh cục bộ trong `public/data/card-1.jpg`. Câu nhiều đáp án gồm 107, 349, 401, 411 và 415.

Các hiệu chỉnh theo *Giáo trình Lịch sử Đảng Cộng sản Việt Nam* (Bộ Giáo dục và Đào tạo, 9/2019) được lưu theo ID trong `tools/textbook_corrections.json` và tự động áp dụng khi nhập lại.

| Câu | Đáp án theo thứ tự gốc | Trang in / trang PDF |
| --- | --- | --- |
| 159 | A, đầy đủ các nhiệm vụ của cách mạng Việt Nam | 79 / 87 |
| 221 | D, Chiến lược bảo vệ Tổ quốc trong tình hình mới | 155 / 163 |
| 236 | D, củng cố chính quyền, đứng đầu danh sách nhiệm vụ | 63 / 71 |
| 257 | A, hướng đi và cách tiếp cận | 19–21 / 27–29 |
| 276 | B, làm phá sản hoàn toàn kế hoạch Nava | 82–84 / 90–92 |
| 398 | B, ba nhiệm vụ lớn theo cách giáo trình khái quát | 63 / 71 |
| 419 | B, thất bại ở cả hai miền Nam và Bắc | 103–104 / 111–112 |

## Nhập lại

Cung cấp bản HTML Quizlet có `__NEXT_DATA__` và dữ liệu thẻ đầy đủ, kể cả khi tệp mang đuôi `.txt`.

```sh
python tools/import_quizlet.py source-vnr202.txt --expected 454
```

Công cụ so khớp toàn bộ ID với danh sách thứ tự gốc, kiểm tra khóa đáp án và sinh `public/data/questions.json`. Khi cập nhật bộ, điều chỉnh số lượng mong đợi, kiểm tra lại các ghi chú đối chiếu và ảnh. HTML nguồn có thể chứa thông tin phiên duyệt web nên Git và Vercel chỉ nhận dữ liệu câu hỏi đã trích xuất.

## Tiến độ và cách chấm

Mỗi phần có một lượt học hiện hành, lưu vị trí, lựa chọn theo ID và thứ tự hiển thị. Mỗi ID đã trả lời được tính một lần vào tiến độ. Danh sách từng sai được tích lũy theo ID. Lịch sử lưu ảnh chụp dữ liệu của từng lượt đã hoàn thành. Đề thi lưu thời điểm hết hạn tuyệt đối. Các lựa chọn có tham chiếu vị trí giữ thứ tự gốc. Toàn bộ dữ liệu cá nhân lưu trong khóa `VNR202.v1` của localStorage trên trình duyệt và tên miền hiện tại.

## Kiểm thử

Bộ kiểm thử dùng Node.js, Playwright Core và Chrome hoặc Edge. Từ thư mục gốc có thể chạy trên PowerShell như sau.

```powershell
npm install --no-save --package-lock=false playwright-core
$env:BROWSER_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
node tests/browser.cjs
```

Bộ kiểm thử mở một máy chủ tĩnh tạm thời và dùng hồ sơ trình duyệt riêng. Đặt `TEST_URL` thành URL production để chạy cùng các kiểm tra trên website thực tế. Có thể đặt `PLAYWRIGHT_MODULE` thành đường dẫn Playwright Core đã cài sẵn. Các phép thử bao gồm kiểm đếm dữ liệu, khôi phục hai phần sau tải lại, ôn sai có đảo phương án, câu nhiều đáp án, tìm kiếm, ghi chú ở hai kích thước màn hình, tự nộp hết giờ, lịch sử và làm lại phần đã hoàn thành.

## Triển khai

Repository GitHub là [KietIT/VNR202](https://github.com/KietIT/VNR202). Trên Vercel, dùng scope `tvk93`, project `vnr202`, cấu hình Other và thư mục xuất bản `public`. Không cần bước build. Khi triển khai bằng CLI từ checkout của commit cần phát hành, chạy các lệnh sau rồi kiểm tra URL production bằng bộ kiểm thử phía trên.

```sh
npx vercel link --yes --scope tvk93 --project vnr202
npx vercel deploy --prod --scope tvk93
```
