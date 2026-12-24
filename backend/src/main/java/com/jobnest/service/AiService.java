package com.jobnest.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobnest.dto.AiJdResponse;
import com.jobnest.dto.AiJobModerationResponse;
import com.jobnest.dto.AiReviewResponse;
import com.jobnest.dto.ChatDtos;
import com.jobnest.entity.Application;
import com.jobnest.entity.Job;
import com.jobnest.repository.ApplicationRepository;
import com.jobnest.repository.JobRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class AiService {

    private final ApplicationRepository applicationRepository;
    private final JobRepository jobRepository;
    private final ObjectMapper objectMapper;

    @Value("${app.gemini.api-key:}")
    private String geminiApiKey;

    @Value("${app.gemini.model:gemini-2.5-flash}")
    private String geminiModel;

    public AiJdResponse generateJd(String title, String keywords, String companyName) {
        String safeTitle = (title != null && !title.isBlank()) ? title.trim() : "Chuyên viên phát triển";
        String safeKw = (keywords != null && !keywords.isBlank()) ? keywords.trim() : "chuyên môn, làm việc nhóm, trách nhiệm";
        String safeCompany = (companyName != null && !companyName.isBlank()) ? companyName.trim() : "Công ty chúng tôi";

        String description = String.format(
                "Tại %s, chúng tôi đang tìm kiếm nhân sự tài năng cho vị trí %s tham gia vào đội ngũ nòng cốt:\n" +
                "- Trực tiếp tham gia triển khai, tối ưu hóa các module và tính năng trong các dự án trọng điểm của doanh nghiệp.\n" +
                "- Phối hợp chặt chẽ cùng bộ phận sản phẩm, thiết kế và quản trị để đáp ứng chất lượng và tiến độ bàn giao.\n" +
                "- Đề xuất các giải pháp kỹ thuật sáng tạo, cải tiến hiệu năng hệ thống và quy trình vận hành.\n" +
                "- Lập báo cáo tiến độ, tài liệu hóa kỹ thuật định kỳ cho cấp quản lý.",
                safeCompany, safeTitle
        );

        String requirements = String.format(
                "- Có kinh nghiệm thực chiến từ 1-3 năm liên quan đến các kỹ năng: %s.\n" +
                "- Tư duy giải quyết vấn đề tốt, chủ động nghiên cứu và cập nhật xu hướng công nghệ mới.\n" +
                "- Kỹ năng làm việc nhóm, giao tiếp rõ ràng và khả năng chịu áp lực tiến độ cao.\n" +
                "- Ưu tiên ứng viên có sản phẩm thực tế hoặc chứng chỉ chuyên môn liên quan.",
                safeKw
        );

        String benefits = String.format(
                "- Thu nhập cạnh tranh theo năng lực, xét tăng lương định kỳ 1-2 lần/năm tại %s.\n" +
                "- Thưởng dự án, thưởng tháng 13 và các ngày lễ tết theo quy chế doanh nghiệp.\n" +
                "- Đóng đầy đủ BHXH, BHYT, BHTN và gói bảo hiểm sức khỏe cao cấp.\n" +
                "- Cung cấp trang thiết bị làm việc hiện đại, môi trường làm việc trẻ trung, năng động và cởi mở.\n" +
                "- Tham gia các khóa đào tạo nâng cao kỹ năng mềm và kỹ thuật chuyên sâu.",
                safeCompany
        );

        return AiJdResponse.builder()
                .description(description)
                .requirements(requirements)
                .benefits(benefits)
                .build();
    }

    @Transactional
    public AiReviewResponse reviewCv(Long applicationId, com.jobnest.entity.User user) {
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập để sử dụng AI đánh giá CV");
        }
        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hồ sơ"));

        if (user.getRole() == com.jobnest.entity.Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Quản trị viên không có quyền xem hoặc phân tích nội dung CV ứng viên");
        }
        boolean isOwner = application.getJob() != null && application.getJob().getEmployer() != null
                && application.getJob().getEmployer().getId().equals(user.getId());
        boolean isCompanyMatch = user.getCompanyName() != null && !user.getCompanyName().isBlank()
                && application.getJob() != null && application.getJob().getCompany() != null
                && user.getCompanyName().equalsIgnoreCase(application.getJob().getCompany().getName());
        if (!isOwner && !isCompanyMatch) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền phân tích hồ sơ của doanh nghiệp khác");
        }

        String jobTitle = application.getJob() != null ? application.getJob().getTitle() : "Vị trí tuyển dụng";
        String candidateName = application.getApplicantName() != null && !application.getApplicantName().isBlank()
                ? application.getApplicantName()
                : (application.getCandidate() != null ? application.getCandidate().getFullName() : "Ứng viên");
        String companyName = (application.getJob() != null && application.getJob().getCompany() != null)
                ? application.getJob().getCompany().getName() : "Doanh nghiệp tuyển dụng";

        // 1. Trích xuất văn bản thực tế từ file CV (nếu đọc được) + thư giới thiệu + thông tin hồ sơ
        String extractedCvText = extractPrintableText(application.getCvData());
        String coverLetter = application.getCoverLetter() != null ? application.getCoverLetter() : "";
        String candidateCorpus = (extractedCvText + " " + coverLetter + " " + candidateName).toLowerCase();
        boolean hasCvFile = application.getCvData() != null && application.getCvData().length > 100;

        // 2. Lấy danh sách kỹ năng & từ khóa cốt lõi từ JD thật
        List<String> targetSkills = extractTargetSkills(application.getJob());
        List<String> matchedSkills = new java.util.ArrayList<>();
        List<String> missingSkills = new java.util.ArrayList<>();

        for (String skill : targetSkills) {
            String norm = skill.toLowerCase().trim();
            if (norm.length() >= 2 && candidateCorpus.contains(norm)) {
                matchedSkills.add(skill);
            } else {
                missingSkills.add(skill);
            }
        }

        // 3. Nếu đã cấu hình Gemini API Key, gọi Gemini thật; nếu không, dùng bộ phân tích từ khóa & hoàn thiện hồ sơ thực tế
        AiReviewResponse geminiResult = tryGeminiReview(jobTitle, companyName, application.getJob(), coverLetter, extractedCvText);
        int score;
        String verdict;
        List<String> strengths;
        List<String> weaknesses;
        String summary;

        if (geminiResult != null) {
            score = geminiResult.getScore();
            verdict = geminiResult.getVerdict();
            strengths = geminiResult.getStrengths();
            weaknesses = geminiResult.getWeaknesses();
            summary = geminiResult.getSummary();
        } else {
            double skillRatio = targetSkills.isEmpty() ? 0.5 : ((double) matchedSkills.size() / targetSkills.size());
            int baseScore = (int) Math.round(skillRatio * 65.0);
            int profileBonus = (hasCvFile ? 15 : 0)
                    + (coverLetter.trim().length() >= 40 ? 10 : (coverLetter.trim().length() >= 10 ? 5 : 0))
                    + (application.getApplicantPhone() != null && !application.getApplicantPhone().isBlank() ? 5 : 0);
            score = Math.max(25, Math.min(96, baseScore + profileBonus));
            verdict = score >= 75 ? "SUITABLE" : (score >= 50 ? "CONSIDER" : "NOT_SUITABLE");

            strengths = new java.util.ArrayList<>();
            if (!matchedSkills.isEmpty()) {
                strengths.add("Khớp trực tiếp " + matchedSkills.size() + "/" + targetSkills.size()
                        + " kỹ năng yêu cầu của JD: " + String.join(", ", matchedSkills.subList(0, Math.min(6, matchedSkills.size()))));
            }
            if (hasCvFile) {
                strengths.add("Đã đính kèm hồ sơ CV thực tế (" + Math.max(1, application.getCvData().length / 1024) + " KB) để thẩm định chuyên môn");
            }
            if (coverLetter.trim().length() >= 30) {
                strengths.add("Có thư giới thiệu trình bày mục tiêu và sự quan tâm cụ thể đến vị trí " + jobTitle);
            }
            if (strengths.isEmpty()) {
                strengths.add("Hồ sơ đã hoàn tất nộp trực tuyến đúng quy trình cho vị trí " + jobTitle);
            }

            weaknesses = new java.util.ArrayList<>();
            if (!missingSkills.isEmpty()) {
                weaknesses.add("Chưa thể hiện rõ trên CV/thư giới thiệu các kỹ năng mục tiêu: "
                        + String.join(", ", missingSkills.subList(0, Math.min(5, missingSkills.size()))));
            }
            if (!hasCvFile) {
                weaknesses.add("Chưa đính kèm tệp CV gốc (đang dùng tệp mẫu), cần yêu cầu ứng viên bổ sung CV chi tiết");
            }
            if (coverLetter.trim().length() < 20) {
                weaknesses.add("Thư giới thiệu còn ngắn hoặc bỏ trống, nên hỏi thêm động lực ứng tuyển khi phỏng vấn");
            }
            if (weaknesses.isEmpty()) {
                weaknesses.add("Cần kiểm chứng thực tế chiều sâu dự án và mức độ đóng góp cá nhân trong buổi phỏng vấn kỹ thuật");
            }

            String recommendation = score >= 75
                    ? "Đề xuất mời phỏng vấn chuyên môn."
                    : (score >= 50 ? "Cân nhắc sàng lọc thêm qua điện thoại hoặc xem kỹ file CV gốc." : "Mức độ khớp từ khóa JD hiện thấp, nên kiểm tra kỹ tệp CV gốc trước khi tiến hành phỏng vấn.");

            summary = String.format(
                    "Phân tích đối chiếu tự động hồ sơ ứng viên %s với yêu cầu vị trí %s tại %s: khớp %d/%d kỹ năng mục tiêu, đạt %d%% độ tương thích. %s",
                    candidateName, jobTitle, companyName, matchedSkills.size(), targetSkills.size(), score, recommendation
            );
        }

        try {
            application.setAiScore(score);
            application.setAiVerdict(verdict);
            application.setAiSummary(summary);
            application.setAiStrengthsJson(objectMapper.writeValueAsString(strengths));
            application.setAiWeaknessesJson(objectMapper.writeValueAsString(weaknesses));
            applicationRepository.save(application);
        } catch (Exception ignored) {}

        return AiReviewResponse.builder()
                .score(score)
                .verdict(verdict)
                .strengths(strengths)
                .weaknesses(weaknesses)
                .summary(summary)
                .build();
    }

    private String extractPrintableText(byte[] data) {
        if (data == null || data.length == 0) return "";
        int limit = Math.min(data.length, 400_000);
        String raw = new String(data, 0, limit, java.nio.charset.StandardCharsets.UTF_8);
        String cleaned = raw.replaceAll("[^\\p{L}\\p{N}+#./\\-\\s]", " ").replaceAll("\\s+", " ").trim();
        return cleaned.length() > 8000 ? cleaned.substring(0, 8000) : cleaned;
    }

    private List<String> extractTargetSkills(com.jobnest.entity.Job job) {
        java.util.LinkedHashSet<String> skills = new java.util.LinkedHashSet<>();
        if (job != null && job.getSkills() != null && !job.getSkills().isBlank()) {
            for (String s : job.getSkills().split(",")) {
                if (!s.trim().isEmpty()) skills.add(s.trim());
            }
        }
        String jdBlob = job != null
                ? ((job.getTitle() != null ? job.getTitle() : "") + " " + (job.getRequirements() != null ? job.getRequirements() : "")).toLowerCase()
                : "";
        List<String> commonTech = Arrays.asList(
                "Java", "Spring Boot", "React", "TypeScript", "JavaScript", "Node.js", "Python",
                "SQL", "MySQL", "PostgreSQL", "Docker", "Kubernetes", "AWS", "Git", "REST", "HTML", "CSS",
                "Figma", "Excel", "Marketing", "SEO", "Sales", "CRM", "Testing", "QA", "Agile"
        );
        for (String kw : commonTech) {
            if (jdBlob.contains(kw.toLowerCase())) {
                skills.add(kw);
            }
        }
        return new java.util.ArrayList<>(skills);
    }

    @SuppressWarnings("unchecked")
    private AiReviewResponse tryGeminiReview(String jobTitle, String companyName, com.jobnest.entity.Job job,
                                             String coverLetter, String extractedCvText) {
        if (geminiApiKey == null || geminiApiKey.isBlank()) return null;
        try {
            String prompt = "Bạn là chuyên gia tuyển dụng HR. Hãy đánh giá mức độ phù hợp (score 0-100) của ứng viên với JD sau và trả về DUY NHẤT JSON hợp lệ gồm các khóa: score (int), verdict (SUITABLE|CONSIDER|NOT_SUITABLE), strengths (array of 2-3 Vietnamese strings), weaknesses (array of 1-2 Vietnamese strings), summary (1 Vietnamese paragraph).\n"
                    + "Vị trí: " + jobTitle + " tại " + companyName + "\n"
                    + "Yêu cầu JD: " + (job != null && job.getRequirements() != null ? job.getRequirements() : "") + "\n"
                    + "Kỹ năng JD: " + (job != null && job.getSkills() != null ? job.getSkills() : "") + "\n"
                    + "Thư giới thiệu: " + coverLetter + "\n"
                    + "Nội dung trích xuất từ CV: " + (extractedCvText.length() > 2500 ? extractedCvText.substring(0, 2500) : extractedCvText);

            java.util.Map<String, Object> payload = java.util.Map.of(
                    "contents", List.of(java.util.Map.of("parts", List.of(java.util.Map.of("text", prompt))))
            );
            String jsonBody = objectMapper.writeValueAsString(payload);
            java.net.http.HttpClient client = java.net.http.HttpClient.newBuilder()
                    .connectTimeout(java.time.Duration.ofSeconds(8))
                    .build();
            String modelName = (geminiModel != null && !geminiModel.isBlank()) ? geminiModel.trim() : "gemini-2.5-flash";
            java.net.http.HttpRequest req = java.net.http.HttpRequest.newBuilder()
                    .uri(java.net.URI.create("https://generativelanguage.googleapis.com/v1beta/models/" + modelName + ":generateContent?key=" + geminiApiKey.trim()))
                    .timeout(java.time.Duration.ofSeconds(15))
                    .header("Content-Type", "application/json")
                    .POST(java.net.http.HttpRequest.BodyPublishers.ofString(jsonBody))
                    .build();
            java.net.http.HttpResponse<String> resp = client.send(req, java.net.http.HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200) return null;

            java.util.Map<String, Object> root = objectMapper.readValue(resp.body(), java.util.Map.class);
            List<java.util.Map<String, Object>> candidates = (List<java.util.Map<String, Object>>) root.get("candidates");
            if (candidates == null || candidates.isEmpty()) return null;
            java.util.Map<String, Object> content = (java.util.Map<String, Object>) candidates.get(0).get("content");
            List<java.util.Map<String, Object>> parts = (List<java.util.Map<String, Object>>) content.get("parts");
            String text = String.valueOf(parts.get(0).get("text")).trim();
            int start = text.indexOf('{');
            int end = text.lastIndexOf('}');
            if (start < 0 || end <= start) return null;
            java.util.Map<String, Object> parsed = objectMapper.readValue(text.substring(start, end + 1), java.util.Map.class);
            int score = Math.max(0, Math.min(100, ((Number) parsed.getOrDefault("score", 65)).intValue()));
            String verdict = String.valueOf(parsed.getOrDefault("verdict", score >= 75 ? "SUITABLE" : "CONSIDER"));
            List<String> strengths = (List<String>) parsed.getOrDefault("strengths", List.of());
            List<String> weaknesses = (List<String>) parsed.getOrDefault("weaknesses", List.of());
            String summary = String.valueOf(parsed.getOrDefault("summary", ""));
            return AiReviewResponse.builder()
                    .score(score)
                    .verdict(verdict)
                    .strengths(strengths)
                    .weaknesses(weaknesses)
                    .summary(summary)
                    .build();
        } catch (Exception e) {
            return null;
        }
    }

    public ChatDtos.ChatResponse chat(String message, List<Object> history) {
        String msg = (message != null) ? message.trim() : "";
        String lower = msg.toLowerCase();
        String reply;

        if (lower.isEmpty()) {
            reply = "Chào bạn! Tôi là Trợ lý AI của JobNest. Bạn cần hỗ trợ tư vấn nghề nghiệp, tối ưu hồ sơ CV, hay chuẩn bị phỏng vấn?";
        } else if (containsAny(lower, "lừa đảo", "tiền cọc", "đóng tiền", "thu phí", "báo cáo vi phạm", "mất tiền")) {
            reply = "CẢNH BÁO AN TOÀN TỪ JOBNEST:\n" +
                    "- Doanh nghiệp chân chính tuyệt đối KHÔNG thu bất kỳ khoản phí nộp hồ sơ, tiền cọc hay tiền đồng phục nào từ ứng viên.\n" +
                    "- Cảnh giác với các tin tuyển dụng làm nhiệm vụ chuyển tiền, nạp tiền hoặc làm việc tại nhà với mức lương bất thường.\n" +
                    "- Nếu phát hiện tin đáng ngờ, bạn hãy bấm ngay nút \"Báo cáo vi phạm\" (icon lá chắn) trên bài đăng đó để Ban Quản trị xử lý và khóa tài khoản vi phạm.";
        } else if (containsAny(lower, "sinh viên", "mới ra trường", "fresher", "thực tập", "intern", "chưa có kinh nghiệm")) {
            reply = "Chiến lược ứng tuyển cho Sinh viên mới ra trường & Fresher:\n" +
                    "1. Làm nổi bật Dự án thực tế: Thay vì để trống mục Kinh nghiệm, hãy đặt tiêu đề là \"Dự án tiêu biểu / Đồ án tốt nghiệp\", ghi rõ công nghệ sử dụng, vai trò và đính kèm link GitHub/Demo.\n" +
                    "2. Nhấn mạnh nền tảng cốt lõi: Nêu rõ các môn học chuyên ngành đạt điểm tốt, chứng chỉ trực tuyến và khả năng tự nghiên cứu công nghệ mới.\n" +
                    "3. Kỹ năng mềm: Khả năng làm việc nhóm, giao tiếp, ngoại ngữ (tiếng Anh) và tinh thần chủ động là điểm cộng rất lớn với nhà tuyển dụng.\n" +
                    "4. Tìm việc phù hợp: Trên JobNest, hãy dùng bộ lọc cấp bậc chọn \"Thực tập sinh\" hoặc \"Nhân viên\" để tiếp cận các doanh nghiệp có chương trình đào tạo.";
        } else if (containsAny(lower, "lương", "deal", "thỏa thuận", "thu nhập", "gross", "net", "salary", "triệu")) {
            reply = "Bí quyết đàm phán và tìm hiểu mức lương trên JobNest:\n" +
                    "- Khảo sát mặt bằng: Bạn có thể tham khảo mục \"Báo cáo lương\" (/salary-report) để nắm dải lương chuẩn theo số năm kinh nghiệm và cấp bậc.\n" +
                    "- Phân biệt Gross & Net: Lương Gross là tổng thu nhập trước thuế/bảo hiểm (khoảng 10.5%), lương Net là số tiền thực nhận vào tài khoản.\n" +
                    "- Thời điểm đàm phán: Hãy đợi đến khi nhà tuyển dụng đánh giá cao năng lực của bạn (thường ở cuối buổi phỏng vấn chuyên môn).\n" +
                    "- Cách đưa ra con số: Đưa ra khoảng lương kỳ vọng (ví dụ: 18 - 25 triệu) dựa trên thành tích và giá trị bạn sẽ mang lại cho công ty, thay vì chỉ nói một con số cứng.";
        } else if (containsAny(lower, "phỏng vấn", "phong van", "interview", "pv", "câu hỏi phỏng vấn")) {
            reply = "Cẩm nang phỏng vấn tuyển dụng thành công:\n" +
                    "1. Giới thiệu bản thân trong 2 phút: Nêu ngắn gọn học vấn, thế mạnh công nghệ và 1 thành tích tự hào nhất phù hợp với vị trí.\n" +
                    "2. Trả lời theo mô hình STAR: Situation (Bối cảnh) → Task (Nhiệm vụ) → Action (Hành động bạn làm) → Result (Kết quả có số liệu minh chứng).\n" +
                    "3. Trả lời về điểm yếu: Chọn một kỹ năng chưa hoàn hảo nhưng bạn đang chủ động học tập để khắc phục (ví dụ: đang học thêm chứng chỉ Cloud AWS).\n" +
                    "4. Hỏi lại nhà tuyển dụng: Cuối buổi, hãy hỏi 2-3 câu hỏi thông minh (ví dụ: \"Mục tiêu trọng tâm của team trong 6 tháng tới là gì?\") để thể hiện sự quan tâm sâu sắc.";
        } else if (containsAny(lower, "cover letter", "thư giới thiệu", "thư ứng tuyển", "lời nhắn")) {
            reply = "Cấu trúc Thư giới thiệu (Cover Letter) ngắn gọn và thuyết phục:\n" +
                    "- Mở đầu: Giới thiệu vị trí bạn ứng tuyển và lý do bạn ấn tượng với văn hóa, sản phẩm của công ty.\n" +
                    "- Thân bài: Nêu bật 2 kỹ năng hoặc dự án thực chiến sát nhất với bài đăng tuyển dụng, chứng minh bạn là mảnh ghép phù hợp.\n" +
                    "- Kết bài: Bày tỏ mong muốn có cơ hội trao đổi trực tiếp trong buổi phỏng vấn và gửi lời chúc tốt đẹp tới doanh nghiệp.";
        } else if (containsAny(lower, "cv", "hồ sơ", "resume", "viết cv", "mẫu cv")) {
            reply = "Tiêu chuẩn vàng cho một bản CV chuyên nghiệp:\n" +
                    "- Độ dài & Định dạng: Tối ưu từ 1 - 2 trang, xuất định dạng PDF để không bị lỗi font khi mở trên máy NTD.\n" +
                    "- Mục tiêu nghề nghiệp: Viết súc tích 2-3 dòng, tập trung vào giá trị bạn sẽ đóng góp cho doanh nghiệp thay vì chỉ nói mong muốn cá nhân.\n" +
                    "- Thành tích định lượng: Dùng công thức \"Đạt được X đo bằng Y bằng cách làm Z\" (ví dụ: Tối ưu tốc độ tải trang tăng 30% bằng React lazy load).\n" +
                    "- Công cụ JobNest: Nhà tuyển dụng trên JobNest có tính năng AI chấm điểm CV tự động, hãy đảm bảo các từ khóa chuyên môn khớp với yêu cầu trong JD.";
        } else if (containsAny(lower, "it", "cntt", "lập trình", "developer", "code", "java", "react", "spring", "backend", "frontend", "devops", "cloud", "python")) {
            reply = "Xu hướng thị trường tuyển dụng Công nghệ Thông tin (CNTT):\n" +
                    "- Kỹ năng săn đón: Java Spring Boot, Microservices, Cloud (AWS/Docker/K8s), Fullstack React/Next.js/TypeScript, và ứng dụng AI/LLM.\n" +
                    "- Tư duy giải quyết vấn đề: Doanh nghiệp đánh giá cao ứng viên hiểu sâu bản chất (kiến trúc hệ thống, Database indexing, Clean Architecture, xử lý bất đồng bộ) hơn là chỉ biết gọi thư viện.\n" +
                    "- Hồ sơ kỹ thuật: Hãy luôn chuẩn bị profile GitHub chỉn chu, có README mô tả dự án rõ ràng và các sản phẩm đã được deploy thực tế.";
        } else if (containsAny(lower, "nhà tuyển dụng", "ntd", "đăng tin", "đăng bài", "tuyển dụng")) {
            reply = "Dành cho Nhà tuyển dụng trên JobNest:\n" +
                    "1. Đăng bài nhanh: Truy cập mục \"Đăng tin tuyển dụng\" (/employer/post-job), nhập tiêu đề và bấm \"Gợi ý JD nhanh bằng AI\" để hệ thống tự động soạn thảo mô tả, yêu cầu và quyền lợi chuẩn mực.\n" +
                    "2. Quản lý hồ sơ: Tại mục \"Hồ sơ ứng tuyển\" (/employer/applications), bạn có thể xem trực tiếp CV PDF, chấm điểm AI tự động và chuyển trạng thái Duyệt/Từ chối chỉ với 1 click.";
        } else if (containsAny(lower, "hà nội", "hồ chí minh", "tphcm", "đà nẵng", "khu vực", "tìm việc")) {
            reply = "Hướng dẫn tìm kiếm việc làm tối ưu trên JobNest:\n" +
                    "- Truy cập trang \"Việc làm\" (/jobs) hoặc thanh tìm kiếm ở Trang chủ.\n" +
                    "- Sử dụng bộ lọc 6 trường: Lọc theo Ngành nghề, Khu vực (Hà Nội, TP.HCM, Đà Nẵng...), Khoảng lương, Cấp bậc và Hình thức (Full-time, Part-time, Intern).\n" +
                    "- Bấm nút \"Lưu\" (hình trái tim) để theo dõi các vị trí yêu thích hoặc bấm \"Ứng tuyển ngay\" để gửi CV trực tiếp tới nhà tuyển dụng.";
        } else if (lower.matches(".*\\b(chào|xin chào|hello|alo|hey|hi)\\b.*") || containsAny(lower, "chào bạn", "chào bot", "bạn là ai")) {
            reply = "Xin chào bạn! Tôi là Trợ lý Trí tuệ Nhân tạo của JobNest. Tôi có thể đồng hành cùng bạn trong các vấn đề:\n" +
                    "1. Tư vấn viết CV ấn tượng chuẩn ATS và làm nổi bật kỹ năng.\n" +
                    "2. Bí quyết trả lời phỏng vấn theo mô hình STAR chuyên nghiệp.\n" +
                    "3. Chiến lược đàm phán mức lương (Gross/Net) theo thị trường.\n" +
                    "4. Định hướng phát triển kỹ năng ngành CNTT và các nhóm ngành hot.\n" +
                    "5. Hỗ trợ nhà tuyển dụng tạo JD tuyển dụng nhanh bằng AI.\n\n" +
                    "Bạn muốn bắt đầu với chủ đề nào?";
        } else {
            reply = String.format(
                    "Cảm ơn câu hỏi của bạn về \"%s\".\n" +
                    "Để đạt hiệu quả tốt nhất trong quá trình tìm việc và phát triển sự nghiệp trên JobNest, bạn nên kết hợp giữa việc tối ưu hồ sơ CV có số liệu thực tế, nghiên cứu kỹ yêu cầu công việc (JD) và chủ động tra cứu dải lương thị trường.\n\n" +
                    "Bạn có muốn tôi hỗ trợ thêm về: 1. Cách tối ưu CV cho vị trí này? 2. Bộ câu hỏi phỏng vấn thường gặp? hay 3. Dải lương tham khảo của ngành?",
                    msg
            );
        }

        return ChatDtos.ChatResponse.builder()
                .reply(reply)
                .build();
    }

    private boolean containsAny(String text, String... keywords) {
        if (text == null) return false;
        for (String kw : keywords) {
            if (text.contains(kw)) return true;
        }
        return false;
    }

    private String normalizeVi(String text) {
        if (text == null) return "";
        String decomposed = Normalizer.normalize(text, Normalizer.Form.NFD);
        return decomposed
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('đ', 'd')
                .replace('Đ', 'D')
                .toLowerCase()
                .replaceAll("\\s+", " ")
                .trim();
    }

    private List<String> findMatchedKeywords(String normCorpus, List<String> keywords) {
        List<String> hits = new ArrayList<>();
        for (String kw : keywords) {
            String normKw = normalizeVi(kw);
            if (!normKw.isEmpty() && normCorpus.contains(normKw)) {
                hits.add(kw);
            }
        }
        return hits;
    }

    public AiJobModerationResponse analyzeJobContent(
            String title,
            String description,
            String requirements,
            String benefits,
            String salaryText,
            Integer salaryMax,
            String experience,
            String jobType,
            String skills
    ) {
        String rawBlob = String.join(" ",
                title != null ? title : "",
                description != null ? description : "",
                requirements != null ? requirements : "",
                benefits != null ? benefits : "",
                salaryText != null ? salaryText : "",
                experience != null ? experience : "",
                jobType != null ? jobType : "",
                skills != null ? skills : ""
        ).trim();
        String normCorpus = normalizeVi(rawBlob);
        String normTitle = normalizeVi(title);

        int ruleScore = 0;
        Set<String> flags = new LinkedHashSet<>();
        Set<String> matchedKeywords = new LinkedHashSet<>();

        // 1. Thu phí / Đặt cọc bất thường (+45)
        List<String> feeHits = findMatchedKeywords(normCorpus, List.of(
                "đặt cọc", "đóng cọc", "nộp phí", "thu phí", "phí hồ sơ", "phí đồng phục",
                "chuyển khoản trước", "chuyển tiền trước", "đóng tiền", "nạp tiền",
                "ký quỹ", "mua gói", "chuyển cọc", "phí giữ chỗ"
        ));
        if (!feeHits.isEmpty()) {
            ruleScore += 45;
            matchedKeywords.addAll(feeHits);
            flags.add("Yêu cầu nộp phí / đặt cọc trước (" + String.join(", ", feeHits.subList(0, Math.min(3, feeHits.size()))) + ")");
        }

        // 2. Lương ảo / Dấu hiệu lừa đảo (+35)
        List<String> scamHits = findMatchedKeywords(normCorpus, List.of(
                "việc nhẹ lương cao", "1 tiếng/ngày", "1 giờ/ngày", "ngồi nhà kiếm",
                "nhận tiền ngay trong ngày", "chốt đơn online", "cộng tác viên thả tim",
                "cộng tác viên online", "ctv online", "tăng tương tác",
                "tuyển gấp không phỏng vấn", "kiếm tiền nhanh", "hoa hồng 100%",
                "thu nhập khủng", "không cần bằng cấp"
        ));
        if (!scamHits.isEmpty()) {
            ruleScore += 35;
            matchedKeywords.addAll(scamHits);
            flags.add("Dấu hiệu hứa hẹn thu nhập ảo (" + String.join(", ", scamHits.subList(0, Math.min(3, scamHits.size()))) + ")");
        }

        // 2b. Phạt nặng nếu tiêu đề chứa trực tiếp cụm từ giật tít / lừa đảo (+20)
        List<String> titleFeeHits = findMatchedKeywords(normTitle, List.of(
                "đặt cọc", "đóng cọc", "nộp phí", "thu phí", "chuyển khoản trước", "nạp tiền"
        ));
        List<String> titleScamHits = findMatchedKeywords(normTitle, List.of(
                "việc nhẹ lương cao", "cộng tác viên online", "ctv online",
                "nhận tiền ngay", "kiếm tiền nhanh", "thu nhập khủng", "không cần bằng cấp"
        ));
        if (!titleFeeHits.isEmpty() || !titleScamHits.isEmpty()) {
            ruleScore += 20;
            flags.add("Tiêu đề chứa cụm từ giật tít / nghi lừa đảo");
        }

        // 2c. Phát hiện mâu thuẫn thu nhập giật tít trên tiêu đề vs mức lương khai báo (+20)
        if (!normTitle.isEmpty() && salaryMax != null && salaryMax > 0) {
            java.util.regex.Matcher tm = java.util.regex.Pattern
                    .compile("(\\d{2,3})\\s*(trieu|tr\\b)")
                    .matcher(normTitle);
            Integer titleSalary = null;
            while (tm.find()) {
                try {
                    int val = Integer.parseInt(tm.group(1));
                    titleSalary = titleSalary == null ? val : Math.max(titleSalary, val);
                } catch (Exception ignored) {}
            }
            if (titleSalary != null && titleSalary >= 40 && titleSalary >= salaryMax * 1.5) {
                ruleScore += 20;
                flags.add("Thu nhập quảng cáo trên tiêu đề (" + titleSalary + " triệu) chênh lệch lớn so với lương khai báo (" + salaryMax + " triệu)");
            }
        }

        // 3. Lương bất thường so với cấp bậc / kinh nghiệm (+25)
        String normExp = normalizeVi(experience);
        boolean isEntryLevel = normExp.contains("none") || normExp.contains("intern") || normExp.contains("lt1")
                || normCorpus.contains("khong yeu cau kinh nghiem") || normCorpus.contains("cong tac vien");
        if (salaryMax != null && salaryMax >= 80 && isEntryLevel) {
            ruleScore += 25;
            flags.add("Mức lương công bố cao bất thường (" + salaryMax + " triệu) với yêu cầu đầu vào thấp");
        }

        // 4. Dẫn dụ kênh ngoài thiếu minh bạch (+20)
        List<String> offPlatformHits = findMatchedKeywords(normCorpus, List.of(
                "telegram", "t.me/", "ib zalo", "nhắn zalo", "link nhận thưởng", "bit.ly"
        ));
        if (!offPlatformHits.isEmpty()) {
            ruleScore += 20;
            matchedKeywords.addAll(offPlatformHits);
            flags.add("Dẫn dụ ứng viên sang kênh ngoài (" + String.join(", ", offPlatformHits) + ")");
        }

        // 5. Phân biệt đối xử (+20)
        List<String> discHits = findMatchedKeywords(normCorpus, List.of(
                "chỉ tuyển nam", "chỉ tuyển nữ", "không nhận người vùng", "ngoại hình bắt buộc", "phân biệt vùng miền"
        ));
        if (!discHits.isEmpty()) {
            ruleScore += 20;
            matchedKeywords.addAll(discHits);
            flags.add("Nội dung có yếu tố phân biệt đối xử (" + String.join(", ", discHits) + ")");
        }

        // 6. Nội dung cấm / Spam / Mô tả quá sơ sài (+20 / +15)
        List<String> banHits = findMatchedKeywords(normCorpus, List.of(
                "đa cấp", "cá cược", "tài xỉu", "nổ hũ", "tiền ảo", "forex"
        ));
        if (!banHits.isEmpty()) {
            ruleScore += 20;
            matchedKeywords.addAll(banHits);
            flags.add("Chứa từ khóa thuộc nhóm ngành rủi ro / cấm (" + String.join(", ", banHits) + ")");
        }
        String cleanDesc = description != null ? description.trim() : "";
        if (cleanDesc.length() < 20) {
            ruleScore += 15;
            flags.add("Mô tả công việc quá ngắn hoặc thiếu thông tin chuyên môn (< 20 ký tự)");
        }

        ruleScore = Math.min(100, ruleScore);

        // 7. Phân tích ngữ nghĩa bổ sung qua Google Gemini (nếu đã cấu hình GEMINI_API_KEY)
        GeminiModerationResult geminiRes = tryGeminiJobModeration(title, description, requirements, benefits, salaryText, experience);
        int finalScore = ruleScore;
        String engine = "AI_RULE_ENGINE";
        String geminiSummary = null;

        if (geminiRes != null) {
            engine = "GEMINI_AI_HYBRID";
            finalScore = Math.min(100, Math.max(ruleScore, geminiRes.riskScore()));
            if (geminiRes.flags() != null) {
                for (String f : geminiRes.flags()) {
                    if (f != null && !f.isBlank()) {
                        flags.add(f.trim());
                    }
                }
            }
            if (geminiRes.summary() != null && !geminiRes.summary().isBlank()) {
                geminiSummary = geminiRes.summary().trim();
            }
        }

        String riskLevel = finalScore >= 70 ? "HIGH" : (finalScore >= 35 ? "MEDIUM" : "LOW");
        String recommendation = "HIGH".equals(riskLevel) ? "REJECT" : ("MEDIUM".equals(riskLevel) ? "REVIEW" : "APPROVE");

        List<String> flagList = new ArrayList<>(flags);
        String summary;
        if (geminiSummary != null) {
            summary = geminiSummary;
        } else if ("HIGH".equals(riskLevel)) {
            summary = "AI cảnh báo RỦI RO CAO (" + finalScore + "/100): Phát hiện dấu hiệu vi phạm nghiêm trọng ("
                    + String.join("; ", flagList) + "). Khuyến nghị TỪ CHỐI tin này.";
        } else if ("MEDIUM".equals(riskLevel)) {
            summary = "AI khuyến nghị XEM XÉT KỸ (" + finalScore + "/100): "
                    + (flagList.isEmpty() ? "Nội dung cần xác minh thêm trước khi hiển thị." : String.join("; ", flagList)) + ".";
        } else {
            summary = "AI đánh giá AN TOÀN (" + finalScore + "/100): Không phát hiện từ khóa lừa đảo hay dấu hiệu vi phạm chính sách.";
        }

        return AiJobModerationResponse.builder()
                .riskScore(finalScore)
                .riskLevel(riskLevel)
                .recommendation(recommendation)
                .flags(flagList)
                .matchedKeywords(new ArrayList<>(matchedKeywords))
                .summary(summary)
                .engine(engine)
                .build();
    }

    public void applyJobModeration(Job job) {
        if (job == null) return;
        try {
            AiJobModerationResponse res = analyzeJobContent(
                    job.getTitle(),
                    job.getDescription(),
                    job.getRequirements(),
                    job.getBenefits(),
                    job.getSalaryText(),
                    job.getSalaryMax(),
                    job.getExperience(),
                    job.getJobType(),
                    job.getSkills()
            );
            job.setAiRiskScore(res.getRiskScore());
            job.setAiRiskLevel(res.getRiskLevel());
            job.setAiFlags(res.getFlags() != null && !res.getFlags().isEmpty()
                    ? String.join(" | ", res.getFlags())
                    : null);
            job.setAiSummary(res.getSummary());
        } catch (Exception ignored) {}
    }

    @Transactional
    public AiJobModerationResponse moderateJobById(Long jobId, com.jobnest.entity.User user) {
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        if (user.getRole() != com.jobnest.entity.Role.ADMIN && user.getRole() != com.jobnest.entity.Role.EMPLOYER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ Quản trị viên hoặc Nhà tuyển dụng mới có quyền quét kiểm duyệt AI");
        }
        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tin tuyển dụng #" + jobId));
        if (user.getRole() != com.jobnest.entity.Role.ADMIN) {
            boolean isOwner = job.getEmployer() != null && job.getEmployer().getId().equals(user.getId());
            boolean sameCompany = user.getCompanyName() != null && !user.getCompanyName().isBlank()
                    && job.getCompany() != null && user.getCompanyName().equalsIgnoreCase(job.getCompany().getName());
            if (!isOwner && !sameCompany) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền quét kiểm duyệt tin của doanh nghiệp khác");
            }
        }
        AiJobModerationResponse res = analyzeJobContent(
                job.getTitle(),
                job.getDescription(),
                job.getRequirements(),
                job.getBenefits(),
                job.getSalaryText(),
                job.getSalaryMax(),
                job.getExperience(),
                job.getJobType(),
                job.getSkills()
        );
        job.setAiRiskScore(res.getRiskScore());
        job.setAiRiskLevel(res.getRiskLevel());
        job.setAiFlags(res.getFlags() != null && !res.getFlags().isEmpty()
                ? String.join(" | ", res.getFlags())
                : null);
        job.setAiSummary(res.getSummary());
        jobRepository.save(job);
        res.setJobId(job.getId());
        return res;
    }

    private record GeminiModerationResult(int riskScore, List<String> flags, String summary) {}

    @SuppressWarnings("unchecked")
    private GeminiModerationResult tryGeminiJobModeration(
            String title,
            String description,
            String requirements,
            String benefits,
            String salaryText,
            String experience
    ) {
        if (geminiApiKey == null || geminiApiKey.isBlank()) return null;
        try {
            String model = (geminiModel != null && !geminiModel.isBlank()) ? geminiModel.trim() : "gemini-2.5-flash";
            String prompt = "Bạn là hệ thống AI kiểm duyệt tin tuyển dụng của JobNest. Hãy phân tích tin tuyển dụng sau để phát hiện dấu hiệu lừa đảo (thu phí, đóng cọc, việc nhẹ lương cao, đa cấp, cá cược), dẫn dụ ra kênh ngoài (Telegram/Zalo bất minh), phân biệt đối xử hoặc spam.\n"
                    + "Trả về DUY NHẤT JSON hợp lệ (không markdown) với các khóa: riskScore (int 0-100), flags (array các cảnh báo tiếng Việt ngắn gọn, rỗng nếu an toàn), summary (1 câu tiếng Việt nhận xét và khuyến nghị duyệt hay từ chối).\n"
                    + "Tiêu đề: " + (title != null ? title : "") + "\n"
                    + "Lương: " + (salaryText != null ? salaryText : "") + " | Kinh nghiệm: " + (experience != null ? experience : "") + "\n"
                    + "Mô tả: " + (description != null ? description.substring(0, Math.min(1200, description.length())) : "") + "\n"
                    + "Yêu cầu: " + (requirements != null ? requirements.substring(0, Math.min(800, requirements.length())) : "") + "\n"
                    + "Quyền lợi: " + (benefits != null ? benefits.substring(0, Math.min(600, benefits.length())) : "");

            Map<String, Object> payload = Map.of(
                    "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt))))
            );
            String jsonBody = objectMapper.writeValueAsString(payload);
            java.net.http.HttpClient client = java.net.http.HttpClient.newBuilder()
                    .connectTimeout(java.time.Duration.ofSeconds(6))
                    .build();
            java.net.http.HttpRequest req = java.net.http.HttpRequest.newBuilder()
                    .uri(java.net.URI.create("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + geminiApiKey.trim()))
                    .timeout(java.time.Duration.ofSeconds(12))
                    .header("Content-Type", "application/json")
                    .POST(java.net.http.HttpRequest.BodyPublishers.ofString(jsonBody))
                    .build();
            java.net.http.HttpResponse<String> resp = client.send(req, java.net.http.HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200) return null;

            Map<String, Object> root = objectMapper.readValue(resp.body(), Map.class);
            List<Map<String, Object>> candidates = (List<Map<String, Object>>) root.get("candidates");
            if (candidates == null || candidates.isEmpty()) return null;
            Map<String, Object> content = (Map<String, Object>) candidates.get(0).get("content");
            List<Map<String, Object>> parts = (List<Map<String, Object>>) content.get("parts");
            String text = String.valueOf(parts.get(0).get("text")).trim();
            int start = text.indexOf('{');
            int end = text.lastIndexOf('}');
            if (start < 0 || end <= start) return null;
            Map<String, Object> parsed = objectMapper.readValue(text.substring(start, end + 1), Map.class);
            int riskScore = Math.max(0, Math.min(100, ((Number) parsed.getOrDefault("riskScore", 10)).intValue()));
            List<String> flags = (List<String>) parsed.getOrDefault("flags", List.of());
            String summary = String.valueOf(parsed.getOrDefault("summary", ""));
            return new GeminiModerationResult(riskScore, flags, summary);
        } catch (Exception e) {
            return null;
        }
    }
}
