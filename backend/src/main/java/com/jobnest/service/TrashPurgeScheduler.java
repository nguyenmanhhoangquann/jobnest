package com.jobnest.service;

import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class TrashPurgeScheduler {

    private final TrashService trashService;

    /**
     * Tự động dọn dữ liệu trong Thùng rác đã quá hạn lưu trữ 30 ngày lúc 03:00 sáng (giờ VN).
     * Các đối tượng còn gắn lịch sử tuyển dụng/đánh giá phỏng vấn/kiểm toán sẽ tự động được bỏ qua an toàn.
     */
    @Scheduled(cron = "0 0 3 * * *", zone = "Asia/Ho_Chi_Minh")
    public void scheduledAutoPurge() {
        trashService.purgeExpiredTrashItems();
    }
}
