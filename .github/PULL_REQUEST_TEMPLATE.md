## Liên kết Jira
- **Work item:** `JN-XX` (ví dụ: `JN-11` — dán link Jira vào đây)
- **Epic:** `JN-1` / `JN-2` / `JN-3`

## Tóm tắt thay đổi
- Mô tả ngắn gọn vấn đề giải quyết và thay đổi chính.
- Các file/module bị ảnh hưởng (Frontend / Backend / Database / Docker).

## Cách kiểm thử
1. Khởi chạy hệ thống (`docker compose up -d --build` hoặc chạy `frontend`/`backend` cục bộ).
2. Các bước kiểm tra luồng chính & luồng ngoại lệ:
   - ...
3. Kết quả mong đợi vs thực tế.

## Ảnh chụp màn hình / Minh chứng
- *(Đính kèm ảnh chụp UI hoặc kết quả chạy test `npm run build` / `mvn test`)*

## Checklist Definition of Done (DoD)
- [ ] Tiêu đề PR có mã Jira viết hoa (`JN-XX ...`) và nhánh đúng quy ước (`loai/JN-XX-mo-ta-ngan`).
- [ ] Code chạy ổn định, đã build/test cục bộ không lỗi.
- [ ] Không commit mật khẩu, `.env`, API key, `node_modules/` hay `target/`.
- [ ] Đã kiểm tra phân quyền ở Backend (không chỉ ẩn nút ở Frontend).
- [ ] Đã gắn ít nhất 1 Reviewer (tác giả không tự Approve PR của mình).
- [ ] Đã cập nhật tài liệu / test case liên quan nếu có thay đổi nghiệp vụ.
