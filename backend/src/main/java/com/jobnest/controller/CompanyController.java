package com.jobnest.controller;

import com.jobnest.entity.Company;
import com.jobnest.entity.Job;
import com.jobnest.entity.User;
import com.jobnest.repository.CompanyRepository;
import com.jobnest.repository.JobRepository;
import com.jobnest.repository.UserRepository;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.beans.factory.annotation.Value;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/companies")
@RequiredArgsConstructor
public class CompanyController {

    private final CompanyRepository companyRepository;
    private final JobRepository jobRepository;
    private final UserRepository userRepository;

    @Value("${app.upload-dir:./uploads}")
    private String uploadDir;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CompanyResponse {
        private Long id;
        private String name;
        private String shortName;
        private String slug;
        private String industry;
        private String logo;
        private String cover;
        private String location;
        private String size;
        private String website;
        private boolean verified;
        private String status;
        private String description;
        private String headline;
        private String subHeadline;
        private String workModel;
        private String techStack;
        private List<String> skills;
        private List<String> photos;
        private List<Map<String, Object>> jobs;
    }

    private List<String> parsePhotos(String value) {
        if (value == null || value.isBlank()) return Collections.emptyList();
        try {
            return new com.fasterxml.jackson.databind.ObjectMapper().readValue(value,
                    new com.fasterxml.jackson.core.type.TypeReference<List<String>>() {});
        } catch (Exception ignored) {
            return Collections.emptyList();
        }
    }

    private CompanyResponse mapToResponse(Company c, List<Job> cJobs) {
        List<Map<String, Object>> jobsList = cJobs.stream().map(j -> {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("id", j.getId());
            map.put("title", j.getTitle());
            map.put("salaryText", j.getSalaryText());
            map.put("location", j.getLocation());
            map.put("jobType", j.getJobType());
            map.put("experience", j.getExperience());
            map.put("deadline", j.getDeadline());
            return map;
        }).collect(Collectors.toList());

        String nameLower = c.getName().toLowerCase();
        String industryStr = "Đa ngành";
        String sizeStr = "500 - 1.000 nhân viên";
        String descStr = c.getDescription() != null ? c.getDescription() : "Doanh nghiệp hàng đầu, kiến tạo môi trường làm việc chuyên nghiệp chuẩn quốc tế.";
        String coverUrl = c.getCoverUrl() != null && !c.getCoverUrl().isBlank()
                ? c.getCoverUrl()
                : null;
        String websiteUrl = c.getWebsite() != null ? c.getWebsite() : "https://jobnest.vn";

        if (nameLower.contains("viettel")) {
            industryStr = "Viễn thông / Công nghệ cao";
            sizeStr = "50.000+ nhân viên";
            descStr = "Tập đoàn công nghệ - viễn thông lớn nhất Việt Nam, hoạt động đa quốc gia trên 11 thị trường tại Châu Á, Châu Phi và Châu Mỹ.";
            websiteUrl = "https://viettel.com.vn";
        } else if (nameLower.contains("fpt")) {
            industryStr = "IT - Phần mềm / Viễn thông";
            sizeStr = "10.000+ nhân viên";
            descStr = "Tập đoàn công nghệ hàng đầu Việt Nam cung cấp dịch vụ công nghệ thông tin toàn cầu, chuyển đổi số và giải pháp viễn thông.";
            websiteUrl = "https://fpt.com.vn";
        } else if (nameLower.contains("quân đội") || nameLower.contains("(mb)")) {
            industryStr = "Ngân hàng / Tài chính";
            sizeStr = "15.000+ nhân viên";
            descStr = "Một trong những ngân hàng thương mại cổ phần hàng đầu Việt Nam, tiên phong trong công nghệ ngân hàng số.";
            websiteUrl = "https://mbbank.com.vn";
        } else if (nameLower.contains("vinamilk")) {
            industryStr = "Hàng tiêu dùng nhanh (FMCG)";
            sizeStr = "10.000+ nhân viên";
            descStr = "Thương hiệu sữa quốc dân hàng đầu Việt Nam, top 40 công ty sữa lớn nhất thế giới với hệ thống trang trại chuẩn quốc tế.";
            websiteUrl = "https://vinamilk.com.vn";
        } else if (nameLower.contains("misa")) {
            industryStr = "Phần mềm quản trị doanh nghiệp";
            sizeStr = "3.000+ nhân viên";
            descStr = "Doanh nghiệp công nghệ tiên phong cung cấp giải pháp chuyển đổi số tài chính, kế toán và quản trị doanh nghiệp cho hơn 350.000 khách hàng.";
            websiteUrl = "https://misa.vn";
        } else if (nameLower.contains("vinhomes")) {
            industryStr = "Bất động sản / Phát triển đô thị";
            sizeStr = "20.000+ nhân viên";
            descStr = "Nhà phát triển bất động sản thương mại và nhà ở số 1 Việt Nam, kiến tạo các đại đô thị thông minh đẳng cấp quốc tế.";
            websiteUrl = "https://vinhomes.vn";
        } else if (nameLower.contains("hòa phát")) {
            industryStr = "Công nghiệp nặng / Sản xuất";
            sizeStr = "30.000+ nhân viên";
            descStr = "Tập đoàn sản xuất công nghiệp hàng đầu Việt Nam, top 50 doanh nghiệp thép lớn nhất thế giới.";
            websiteUrl = "https://hoaphat.com.vn";
        } else if (nameLower.contains("ssi")) {
            industryStr = "Chứng khoán & Quản lý quỹ";
            sizeStr = "2.000+ nhân viên";
            descStr = "Định chế tài chính và công ty chứng khoán hàng đầu Việt Nam, cung cấp giải pháp đầu tư toàn diện.";
            websiteUrl = "https://ssi.com.vn";
        } else if (nameLower.contains("concentrix")) {
            industryStr = "Dịch vụ BPO / Trải nghiệm khách hàng";
            sizeStr = "5.000+ nhân viên";
            descStr = "Tập đoàn công nghệ và giải pháp trải nghiệm khách hàng toàn cầu, vận hành trung tâm dịch vụ đa ngôn ngữ hàng đầu tại Việt Nam.";
            websiteUrl = "https://concentrix.com";
        } else if (nameLower.contains("vib")) {
            industryStr = "Tài chính - Ngân hàng";
            sizeStr = "10.000+ nhân viên";
            descStr = "Ngân hàng bán lẻ dẫn đầu xu thế ngân hàng số với tốc độ tăng trưởng thẻ tín dụng và dịch vụ số nhanh nhất thị trường.";
            websiteUrl = "https://vib.com.vn";
        } else if (nameLower.contains("k&m") || nameLower.contains("k-m")) {
            industryStr = "Thương mại & Đầu tư đa ngành";
            sizeStr = "500 - 1.000 nhân sự";
            descStr = "Tập đoàn đầu tư đa ngành hoạt động trong lĩnh vực phân phối thiết bị cơ điện và chuỗi cung ứng thương mại hiện đại.";
            websiteUrl = "https://kmholdings.vn";
        } else if (nameLower.contains("a.i") || nameLower.contains("ai-soft")) {
            industryStr = "IT - Phần mềm / Trí tuệ nhân tạo";
            sizeStr = "200 - 500 nhân viên";
            descStr = "Đơn vị tiên phong nghiên cứu và ứng dụng các giải pháp trí tuệ nhân tạo và chuyển đổi số doanh nghiệp.";
            websiteUrl = "https://aisoft.com.vn";
        } else if (nameLower.contains("sunhouse")) {
            industryStr = "Gia dụng & Sản xuất";
            sizeStr = "5.000+ nhân sự";
            descStr = "Tập đoàn gia dụng hàng đầu Việt Nam sở hữu chuỗi nhà máy hiện đại quy mô hàng đầu khu vực.";
            websiteUrl = "https://sunhouse.com.vn";
        } else if (nameLower.contains("novaland")) {
            industryStr = "Bất động sản";
            sizeStr = "2.000+ nhân sự";
            descStr = "Tập đoàn đầu tư và phát triển bất động sản uy tín tại Việt Nam.";
            websiteUrl = "https://novaland.com.vn";
        } else if (nameLower.contains("msb") || nameLower.contains("hàng hải")) {
            industryStr = "Ngân hàng / Tài chính";
            sizeStr = "7.000+ nhân sự";
            descStr = "Ngân hàng TMCP Hàng Hải Việt Nam - Ngân hàng tiên phong số hóa tài chính toàn diện.";
            websiteUrl = "https://msb.com.vn";
        } else if (nameLower.contains("sun life")) {
            industryStr = "Bảo hiểm nhân thọ / Tài chính";
            sizeStr = "1.000+ nhân sự";
            descStr = "Tập đoàn bảo hiểm tài chính quốc tế uy tín đến từ Canada.";
            websiteUrl = "https://sunlife.com.vn";
        } else if (nameLower.contains("bcons")) {
            industryStr = "Bất động sản / Xây dựng";
            sizeStr = "1.000+ nhân sự";
            descStr = "Tập đoàn đầu tư và phát triển bất động sản phân khúc căn hộ ở thực hàng đầu TP.HCM.";
            websiteUrl = "https://bcons.com.vn";
        } else if (nameLower.contains("educa")) {
            industryStr = "Giáo dục trực tuyến / EdTech";
            sizeStr = "1.500+ nhân sự";
            descStr = "Tập đoàn công nghệ giáo dục EdTech hàng đầu với các sản phẩm tiếng Anh trẻ em phổ biến nhất.";
            websiteUrl = "https://educa.vn";
        } else {
            coverUrl = null;
            if (!cJobs.isEmpty() && cJobs.get(0).getCategory() != null) {
                industryStr = cJobs.get(0).getCategory().getName();
            }
        }

        if (c.getCoverUrl() != null && !c.getCoverUrl().isBlank()) {
            coverUrl = c.getCoverUrl();
        }
        if (c.getIndustry() != null && !c.getIndustry().isBlank()) {
            industryStr = c.getIndustry();
        }
        if (c.getSize() != null && !c.getSize().isBlank()) {
            sizeStr = c.getSize();
        }
        if (c.getDescription() != null && !c.getDescription().isBlank()) {
            descStr = c.getDescription();
        }
        if (c.getWebsite() != null && !c.getWebsite().isBlank()) {
            websiteUrl = c.getWebsite();
        }

        return CompanyResponse.builder()
                .id(c.getId())
                .name(c.getName())
                .shortName(c.getName())
                .slug("company-" + c.getId())
                .industry(industryStr)
                .logo(c.getLogoUrl() != null && !c.getLogoUrl().isBlank() ? toPublicImageUrl(c.getId(), "logo", c.getLogoUrl()) : null)
                .cover(coverUrl != null ? toPublicImageUrl(c.getId(), "cover", coverUrl) : null)
                .location(c.getLocation() != null ? c.getLocation() : "Hà Nội")
                .size(sizeStr)
                .website(websiteUrl)
                .verified(c.getVerified() == null || Boolean.TRUE.equals(c.getVerified()))
                .status(c.getStatus() != null ? c.getStatus() : (Boolean.FALSE.equals(c.getVerified()) ? "PENDING" : "VERIFIED"))
                .description(descStr)
                .headline(c.getHeadline())
                .subHeadline(c.getSubHeadline())
                .workModel(c.getWorkModel())
                .techStack(c.getTechStack())
                .skills(c.getSkills() == null || c.getSkills().isBlank() ? Collections.emptyList()
                        : Arrays.stream(c.getSkills().split(",")).map(String::trim).filter(s -> !s.isEmpty()).collect(Collectors.toList()))
                .photos(parsePhotos(c.getPhotos()))
                .jobs(jobsList)
                .build();
    }

    private String toPublicImageUrl(Long companyId, String kind, String raw) {
        if (raw == null || raw.isBlank()) return null;
        if (raw.startsWith("data:image/")) {
            return "/api/companies/" + companyId + "/" + kind + "?v=" + raw.length();
        }
        return raw;
    }

    private ResponseEntity<byte[]> serveDataUriImage(String rawData) {
        if (rawData == null || rawData.isBlank() || !rawData.startsWith("data:image/")) {
            return ResponseEntity.notFound().build();
        }
        int commaIdx = rawData.indexOf(',');
        if (commaIdx <= 0) return ResponseEntity.notFound().build();
        String meta = rawData.substring(5, commaIdx); // e.g. image/webp;base64
        String mime = meta.contains(";") ? meta.substring(0, meta.indexOf(';')) : meta;
        String base64Part = rawData.substring(commaIdx + 1).replaceAll("\\s+", "");
        try {
            byte[] bytes = Base64.getDecoder().decode(base64Part);
            org.springframework.http.MediaType mediaType;
            try {
                mediaType = org.springframework.http.MediaType.parseMediaType(mime);
            } catch (Exception e) {
                mediaType = org.springframework.http.MediaType.IMAGE_PNG;
            }
            return ResponseEntity.ok()
                    .contentType(mediaType)
                    .cacheControl(org.springframework.http.CacheControl.maxAge(java.time.Duration.ofHours(24)).cachePublic())
                    .body(bytes);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        }
    }

    @GetMapping("/{id}/logo")
    public ResponseEntity<byte[]> getCompanyLogo(@PathVariable Long id) {
        String raw = companyRepository.findLogoUrlById(id).orElse(null);
        return serveDataUriImage(raw);
    }

    @GetMapping("/{id}/cover")
    public ResponseEntity<byte[]> getCompanyCover(@PathVariable Long id) {
        String raw = companyRepository.findCoverUrlById(id).orElse(null);
        return serveDataUriImage(raw);
    }

    private CompanyResponse mapSummaryToResponse(CompanyRepository.CompanySummaryProjection c, List<JobRepository.ActiveJobSummaryProjection> cJobs) {
        List<Map<String, Object>> jobsList = cJobs.stream().map(j -> {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("id", j.getId());
            map.put("title", j.getTitle());
            map.put("salaryText", j.getSalaryText());
            map.put("location", j.getLocation());
            map.put("jobType", j.getJobType());
            map.put("experience", j.getExperience());
            map.put("deadline", j.getDeadline());
            return map;
        }).collect(Collectors.toList());

        Company temp = Company.builder()
                .id(c.getId())
                .name(c.getName())
                .logoUrl(c.getLogoUrl())
                .coverUrl(c.getCoverUrl())
                .location(c.getLocation())
                .description(c.getDescription())
                .website(c.getWebsite())
                .industry(c.getIndustry())
                .size(c.getSize())
                .headline(c.getHeadline())
                .subHeadline(c.getSubHeadline())
                .workModel(c.getWorkModel())
                .techStack(c.getTechStack())
                .skills(c.getSkills())
                .verified(c.getVerified())
                .status(c.getStatus())
                .build();

        CompanyResponse dto = mapToResponse(temp, Collections.emptyList());
        if ((temp.getIndustry() == null || temp.getIndustry().isBlank())
                && "Đa ngành".equals(dto.getIndustry())
                && !cJobs.isEmpty() && cJobs.get(0).getCategoryName() != null) {
            dto.setIndustry(cJobs.get(0).getCategoryName());
        }
        dto.setJobs(jobsList);
        dto.setPhotos(Collections.emptyList());
        return dto;
    }

    @GetMapping
    public ResponseEntity<List<CompanyResponse>> getAllCompanies(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String industry,
            @RequestParam(required = false) String location
    ) {
        List<CompanyRepository.CompanySummaryProjection> companies = companyRepository.findAllSummaries();
        List<JobRepository.ActiveJobSummaryProjection> allJobs = jobRepository.findActiveJobSummaries();

        Map<Long, List<JobRepository.ActiveJobSummaryProjection>> jobsByCompany = allJobs.stream()
                .filter(j -> j.getCompanyId() != null && !com.jobnest.service.JobService.isDeadlineExpired(j.getDeadline()))
                .collect(Collectors.groupingBy(JobRepository.ActiveJobSummaryProjection::getCompanyId));

        List<CompanyResponse> response = companies.stream()
                .filter(c -> {
                    // Ẩn doanh nghiệp bị Admin tạm khóa (SUSPENDED) khỏi trang công khai
                    if ("SUSPENDED".equalsIgnoreCase(c.getStatus())) {
                        return false;
                    }
                    if (keyword != null && !keyword.isBlank()) {
                        String kw = keyword.trim().toLowerCase();
                        boolean matchName = c.getName() != null && c.getName().toLowerCase().contains(kw);
                        boolean matchInd = c.getIndustry() != null && c.getIndustry().toLowerCase().contains(kw);
                        if (!matchName && !matchInd) return false;
                    }
                    if (industry != null && !industry.isBlank() && !"all".equalsIgnoreCase(industry)) {
                        if (c.getIndustry() == null || !c.getIndustry().toLowerCase().contains(industry.trim().toLowerCase())) return false;
                    }
                    if (location != null && !location.isBlank() && !"all".equalsIgnoreCase(location)) {
                        if (c.getLocation() == null || !c.getLocation().toLowerCase().contains(location.trim().toLowerCase())) return false;
                    }
                    return true;
                })
                .map(c -> mapSummaryToResponse(c, jobsByCompany.getOrDefault(c.getId(), Collections.emptyList())))
                .collect(Collectors.toList());

        return ResponseEntity.ok(response);
    }

    @GetMapping("/{id}")
    public ResponseEntity<CompanyResponse> getCompanyDetail(
            @PathVariable Long id,
            @org.springframework.security.core.annotation.AuthenticationPrincipal com.jobnest.entity.User user
    ) {
        Company c = companyRepository.findById(id).orElse(null);
        if (c == null) return ResponseEntity.notFound().build();
        boolean isAdmin = user != null && user.getRole() == com.jobnest.entity.Role.ADMIN;
        if ("SUSPENDED".equalsIgnoreCase(c.getStatus()) && !isAdmin) {
            return ResponseEntity.notFound().build();
        }

        List<Job> cJobs = jobRepository.findByCompanyId(c.getId()).stream()
                .filter(j -> (j.getStatus() == null || "ACTIVE".equalsIgnoreCase(j.getStatus()))
                        && !com.jobnest.service.JobService.isDeadlineExpired(j.getDeadline()))
                .collect(Collectors.toList());
        return ResponseEntity.ok(mapToResponse(c, cJobs));
    }

    @PutMapping("/{id}")
    @org.springframework.transaction.annotation.Transactional
    public ResponseEntity<?> updateCompanyProfile(
            @PathVariable Long id,
            @RequestBody Map<String, Object> payload,
            @org.springframework.security.core.annotation.AuthenticationPrincipal com.jobnest.entity.User user
    ) {
        if (user == null) {
            return ResponseEntity.status(401).body(Map.of("message", "Vui lòng đăng nhập"));
        }
        if (user.getRole() != com.jobnest.entity.Role.EMPLOYER && user.getRole() != com.jobnest.entity.Role.ADMIN) {
            return ResponseEntity.status(403).body(Map.of("message", "Chỉ Nhà tuyển dụng hoặc Quản trị viên mới có quyền sửa hồ sơ doanh nghiệp"));
        }
        Company c = companyRepository.findById(id).orElse(null);
        if (c == null) return ResponseEntity.notFound().build();

        // Chặn IDOR: Nhà tuyển dụng chỉ được phép cập nhật hồ sơ công ty gắn với tài khoản của chính mình
        if (user.getRole() != com.jobnest.entity.Role.ADMIN) {
            String userComp = user.getCompanyName() != null ? user.getCompanyName().trim() : "";
            String targetComp = c.getName() != null ? c.getName().trim() : "";
            if (userComp.isEmpty() || !userComp.equalsIgnoreCase(targetComp)) {
                return ResponseEntity.status(403).body(Map.of(
                        "message", "Bạn chỉ được phép chỉnh sửa hồ sơ doanh nghiệp của chính mình"
                ));
            }
        }

        String oldName = c.getName();
        String newName = payload.containsKey("name") && payload.get("name") != null
                ? String.valueOf(payload.get("name")).trim()
                : "";
        if (!newName.isEmpty() && (oldName == null || !newName.equalsIgnoreCase(oldName))) {
            java.util.Optional<Company> existingSameName = companyRepository.findByName(newName);
            if (existingSameName.isPresent() && !existingSameName.get().getId().equals(c.getId())) {
                return ResponseEntity.status(409).body(Map.of(
                        "message", "Tên doanh nghiệp \"" + newName + "\" đã tồn tại trong hệ thống"
                ));
            }
            c.setName(newName);
        }
        if (payload.containsKey("industry") && payload.get("industry") != null) c.setIndustry(String.valueOf(payload.get("industry")));
        if (payload.containsKey("size") && payload.get("size") != null) c.setSize(String.valueOf(payload.get("size")));
        if (payload.containsKey("headline") && payload.get("headline") != null) c.setHeadline(String.valueOf(payload.get("headline")));
        if (payload.containsKey("subHeadline") && payload.get("subHeadline") != null) c.setSubHeadline(String.valueOf(payload.get("subHeadline")));
        if (payload.containsKey("workModel") && payload.get("workModel") != null) c.setWorkModel(String.valueOf(payload.get("workModel")));
        if (payload.containsKey("techStack") && payload.get("techStack") != null) c.setTechStack(String.valueOf(payload.get("techStack")));
        if (payload.containsKey("skills") && payload.get("skills") != null) {
            Object skillsValue = payload.get("skills");
            c.setSkills(skillsValue instanceof List<?> list
                    ? list.stream().map(String::valueOf).collect(Collectors.joining(", "))
                    : String.valueOf(skillsValue));
        }
        if (payload.containsKey("photos") && payload.get("photos") instanceof List<?> photoList) {
            boolean explicitEmpty = Boolean.TRUE.equals(payload.get("photosExplicit"));
            if (!photoList.isEmpty() || explicitEmpty) {
                try {
                    c.setPhotos(new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(photoList));
                } catch (com.fasterxml.jackson.core.JsonProcessingException ex) {
                    return ResponseEntity.badRequest().build();
                }
            }
        }
        if (payload.containsKey("logo") && payload.get("logo") != null) {
            String logoValue = String.valueOf(payload.get("logo")).trim();
            if (logoValue.contains("/api/companies/") && logoValue.contains("/logo")) {
                // Giữ nguyên dữ liệu ảnh logo hiện tại trong DB khi NTD không đổi ảnh
            } else if (logoValue.isEmpty()) {
                c.setLogoUrl(null);
            } else if (logoValue.startsWith("data:image/")) {
                if (logoValue.toLowerCase().startsWith("data:image/svg")) return ResponseEntity.badRequest().build();
                if (logoValue.length() > 7 * 1024 * 1024) return ResponseEntity.status(413).build();
                c.setLogoUrl(logoValue);
            } else if (logoValue.startsWith("/files/") || logoValue.startsWith("/images/")
                    || logoValue.startsWith("https://") || logoValue.startsWith("http://")) {
                c.setLogoUrl(logoValue);
            } else {
                return ResponseEntity.badRequest().build();
            }
        }
        if (payload.containsKey("location") && payload.get("location") != null) c.setLocation(String.valueOf(payload.get("location")));
        if (payload.containsKey("description") && payload.get("description") != null) c.setDescription(String.valueOf(payload.get("description")));
        if (payload.containsKey("website") && payload.get("website") != null) c.setWebsite(String.valueOf(payload.get("website")));
        if (payload.containsKey("cover") && payload.get("cover") != null) {
            String value = String.valueOf(payload.get("cover")).trim();
            if (value.contains("/api/companies/") && value.contains("/cover")) {
                // Giữ nguyên dữ liệu ảnh bìa hiện tại trong DB khi NTD không đổi ảnh
            } else if (value.isEmpty()) {
                c.setCoverUrl(null);
            } else if (value.startsWith("data:image/")) {
                if (value.toLowerCase().startsWith("data:image/svg")) return ResponseEntity.badRequest().build();
                if (value.length() > 7 * 1024 * 1024) return ResponseEntity.status(413).build();
                c.setCoverUrl(value);
            } else if (value.startsWith("/files/") || value.startsWith("/images/")
                    || value.startsWith("https://") || value.startsWith("http://")) {
                c.setCoverUrl(value);
            } else {
                return ResponseEntity.badRequest().build();
            }
        } else if (payload.containsKey("cover")) {
            c.setCoverUrl(null);
        }

        Company saved = companyRepository.save(c);
        if (!newName.isEmpty() && oldName != null && !newName.equalsIgnoreCase(oldName) && userRepository != null) {
            List<User> linkedUsers = userRepository.findByCompanyNameIgnoreCase(oldName);
            if (linkedUsers != null && !linkedUsers.isEmpty()) {
                for (User u : linkedUsers) {
                    u.setCompanyName(newName);
                    if (oldName.equalsIgnoreCase(u.getDisplayName())) {
                        u.setDisplayName(newName);
                    }
                }
                userRepository.saveAll(linkedUsers);
            }
        }
        List<Job> activeCompanyJobs = jobRepository.findByCompanyId(saved.getId()).stream()
                .filter(j -> (j.getStatus() == null || "ACTIVE".equalsIgnoreCase(j.getStatus()))
                        && !com.jobnest.service.JobService.isDeadlineExpired(j.getDeadline()))
                .collect(Collectors.toList());
        return ResponseEntity.ok(mapToResponse(saved, activeCompanyJobs));
    }
}
