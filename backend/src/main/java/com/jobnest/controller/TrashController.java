package com.jobnest.controller;

import com.jobnest.entity.TrashAuditLog;
import com.jobnest.entity.User;
import com.jobnest.service.TrashService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/trash")
@RequiredArgsConstructor
public class TrashController {

    private final TrashService trashService;

    @GetMapping
    public ResponseEntity<Map<String, Object>> listTrash(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String fromDate,
            @RequestParam(required = false) String toDate,
            @AuthenticationPrincipal User user
    ) {
        return ResponseEntity.ok(trashService.listTrash(user, type, keyword, fromDate, toDate));
    }

    @GetMapping("/audit-logs")
    public ResponseEntity<List<TrashAuditLog>> getAuditLogs(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(trashService.getAuditLogs(user));
    }

    @PostMapping("/{type}/{id}/restore")
    public ResponseEntity<Map<String, Object>> restoreItem(
            @PathVariable String type,
            @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        return ResponseEntity.ok(trashService.restoreItem(type, id, user));
    }

    @DeleteMapping("/{type}/{id}/permanent")
    public ResponseEntity<Map<String, Object>> permanentDelete(
            @PathVariable String type,
            @PathVariable Long id,
            @RequestParam(required = false) String reason,
            @AuthenticationPrincipal User user
    ) {
        return ResponseEntity.ok(trashService.permanentDelete(type, id, user, reason));
    }

    @PostMapping("/bulk-permanent-delete")
    @SuppressWarnings("unchecked")
    public ResponseEntity<Map<String, Object>> bulkPermanentDelete(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal User user
    ) {
        List<Map<String, Object>> items = body != null && body.get("items") instanceof List<?> l
                ? (List<Map<String, Object>>) l
                : List.of();
        String reason = body != null && body.get("reason") != null ? String.valueOf(body.get("reason")) : null;
        return ResponseEntity.ok(trashService.bulkPermanentDelete(items, user, reason));
    }
}
