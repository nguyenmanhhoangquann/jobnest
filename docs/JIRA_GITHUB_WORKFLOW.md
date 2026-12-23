# Quy trình Jira (Scrum) & GitHub — Nhóm JobNest (4 thành viên)

> Tài liệu triển khai thực tế bám sát hướng dẫn *Hướng dẫn Jira và GitHub cho đội phát triển phần mềm* trên repository `https://github.com/nguyenmanhhoangquann/jobnest`.

---

## 1. Phân công vai trò trong nhóm (4 thành viên)

| Thành viên | Vai trò chính | Team GitHub | Trách nhiệm chính |
| :--- | :--- | :--- | :--- |
| **Nguyễn Mạnh Hoàng Quân (Quân)** | **Frontend Lead (FE)** | `@frontend` | Giao diện ReactJS/Vite, luồng Candidate/Employer/Interviewer/Admin, TrashPage, responsive, validate phía client, Review PR FE. |
| **Long** | **Backend Lead (BE)** | `@backend` | Spring Boot REST API, Entity/Repository/Service, JWT & RBAC (`ROLE_INTERVIEWER`), Soft Delete & `TrashPurgeScheduler`, Audit Log, unit test dịch vụ. |
| **Quang** | **QA / Kiểm thử & Tài liệu** | `@qa` | Test Design, 110 Test Cases, kiểm thử E2E/regression & phân quyền, log Bug chuẩn trên Jira (gắn label `security`/`ui`/`api`), kiểm tra AC (`Given/When/Then`) trước khi Done, cập nhật báo cáo & slide. |
| **Phùng Anh Tuấn (Tuấn)** | **DevOps / DB / Tích hợp & Scrum Master** | `@backend` + Maintainer | Docker Compose, `Dockerfile`, cấu hình MySQL & `application.yml`, bảo vệ nhánh `main` (Ruleset), tích hợp **GitHub for Atlassian**, quản lý Jira Board/Sprint/JQL/Dashboard, hỗ trợ Review PR & xử lý xung đột merge. |

*(Điền email Jira và username GitHub thực tế của từng thành viên vào bảng khi mời vào Space và Repository.)*

---

## 2. Cấu hình Jira Cloud (Space Scrum)

- **Loại dự án:** Team-managed → Template **Scrum** → Access **Private**
- **Tên Space:** `JobNest`
- **Key Space:** `JN` (dùng viết hoa trong mọi nhánh, commit và PR!)
- **Độ dài Sprint mặc định:** **2 tuần**
  - **Sprint 1 (`23/12/2026 – 06/01/2027`):** *Hoàn thiện luồng Interviewer/Phỏng vấn & Thùng rác/Xóa mềm kèm kiểm thử phân quyền.*
  - **Sprint 2 (`07/01/2027 – 20/01/2027`):** *Ổn định bảo mật, chuẩn hóa thời gian/SĐT, hoàn thiện Test Report, CI/CD & nghiệm thu cuối kỳ.*
- **WIP Limit:** Tối đa **2 Work items** ở trạng thái `In Progress` / người.
- **Scrum Ceremonies:** Daily stand-up 15 phút; Sprint Planning đầu Sprint; Review & Retrospective cuối Sprint.

### Cách nhập nhanh toàn bộ Backlog vào Jira
Dùng file [`docs/jira_jobnest_backlog_import.csv`](jira_jobnest_backlog_import.csv):
1. Trong Jira Cloud, mở Space **`JobNest (JN)`** → chọn **List** / **Issues** (hoặc **Settings → System → External System Import → CSV**).
2. Chọn file `docs/jira_jobnest_backlog_import.csv` (mã hóa `UTF-8`).
3. Map các cột:
   - `Issue Type` → Work Type (`Epic`, `Story`, `Subtask`, `Bug`)
   - `Issue Key` → Issue Id *(dùng liên kết `Parent Key` → Parent)*
   - `Summary`, `Description`, `Priority`, `Story Points`, `Labels`, `Status`, `Sprint`
4. Sau khi import, mở **Timeline** để kiểm tra 3 Epic và **Backlog** để gắn `Assignee` thực tế theo ghi chú `[Quân]`, `[Long]`, `[Quang]`, `[Tuấn]` trong mỗi task.

---

## 3. Cấu trúc Epics, User Stories, Subtasks & Bugs (`JN`)

> **Tiêu chuẩn viết User Story:** `Là [vai trò], tôi muốn [mục tiêu], để [lợi ích]` + Tiêu chí chấp nhận `Given / When / Then` (đạt tiêu chuẩn INVEST, tách theo luồng nghiệp vụ thay vì tách cứng FE/BE).

### Epic 1 — `JN-1`: Quản lý Nhân viên & Lịch phỏng vấn (`INTERVIEWER`)
- **`JN-10` (Story — 8 SP, Sprint 1):** *Là Nhà tuyển dụng, tôi muốn tạo tài khoản nội bộ hoặc gửi lời mời cho Interviewer thuộc công ty mình, để phân quyền tham gia phỏng vấn mà không cho phép tự đăng ký vai trò này ở bên ngoài.*
  - **AC:**
    - `Given` Employer đang đăng nhập hợp lệ, `When` tạo tài khoản Interviewer với đuôi email công ty (hoặc gửi lời mời có token hạn dùng), `Then` hệ thống lưu thành viên vào `company_members` / `employee_invitations`, mã hóa mật khẩu BCrypt và hiển thị trạng thái `ACTIVE` / `PENDING`.
    - `Given` Người dùng chưa đăng nhập hoặc là `CANDIDATE`, `When` gọi API tạo/mời Interviewer, `Then` Backend trả về `403 Forbidden`.
  - Subtasks:
    - `JN-101` `[Long - BE]` Triển khai entity/repo/service/controller cho `CompanyMember`, `EmployeeInvitation`, `Role.INTERVIEWER` & JWT filter.
    - `JN-102` `[Quân - FE]` Xây dựng `EmployeeManagement.jsx`, `AcceptInvitation.jsx`, `employeeApi.js`, modal tạo tài khoản & phân phối lịch.
    - `JN-103` `[Quang - QA]` Viết & chạy test case phân quyền tạo tài khoản, token lời mời hết hạn/tái sử dụng và cô lập dữ liệu giữa 2 công ty.
    - `JN-104` `[Tuấn - DevOps/DB]` Kiểm tra ràng buộc khóa ngoại, unique constraint, seed dữ liệu thử nghiệm (`DataInitializer`) và chạy trên Docker Compose.

- **`JN-11` (Story — 8 SP, Sprint 1):** *Là Nhà tuyển dụng, tôi muốn tạo, chỉnh sửa, hủy và xem lịch phỏng vấn (danh sách & lịch tháng) có kiểm tra trùng lịch, để điều phối ứng viên và người phỏng vấn chính xác.*
  - **AC:**
    - `Given` Employer chọn ứng viên và Interviewer `ACTIVE` thuộc công ty, `When` tạo lịch `ONSITE` (có địa chỉ) hoặc `ONLINE` (có link họp), `Then` hệ thống lưu lịch, ghi `interview_audit_logs`, gửi thông báo cho Interviewer và ứng viên.
    - `Given` giờ kết thúc nhỏ hơn hoặc bằng giờ bắt đầu (hoặc trùng lịch), `When` bấm lưu, `Then` hệ thống báo lỗi rõ ràng và không lưu bản ghi.
  - Subtasks:
    - `JN-111` `[Long - BE]` Triển khai `Interview`, `InterviewAssignment`, `InterviewAuditLog`, `EmployerInterviewController`, `InterviewManagementService`.
    - `JN-112` `[Quân - FE]` Xây dựng `InterviewManagement.jsx` (List + Calendar), `interviewApi.js`, form tạo/sửa/hủy lịch.
    - `JN-113` `[Quang - QA]` Kiểm thử E2E luồng tạo lịch, trùng lịch, thông báo không gửi lặp và hiển thị đúng ngày/giờ Việt Nam.

- **`JN-12` (Story — 5 SP, Sprint 1):** *Là Người phỏng vấn (`INTERVIEWER`), tôi muốn xác nhận/từ chối lịch được giao và gửi đánh giá sau phỏng vấn (thang điểm 1–5, PASS/CONSIDER/FAIL), để Nhà tuyển dụng ra quyết định tuyển dụng cuối cùng.*
  - **AC:**
    - `Given` Interviewer mở dashboard `/interviewer`, `When` truy cập lịch được phân công, `Then` chỉ thấy các lịch của riêng mình và gửi được đánh giá chính thức hoặc lưu nháp.
    - `Given` Interviewer sửa ID lịch trên URL để truy cập lịch không được giao, `When` gọi API, `Then` Backend từ chối `403 Forbidden`.
  - Subtasks:
    - `JN-121` `[Long - BE]` Triển khai `InterviewFeedback`, `InterviewDecision`, `InterviewerController` và kiểm tra quyền sở hữu ở Backend.
    - `JN-122` `[Quân - FE]` Xây dựng `InterviewerLayout.jsx`, `InterviewerDashboard.jsx`, form chấm điểm 1–5 & hiển thị quyết định tuyển dụng.
    - `JN-123` `[Quang - QA]` Kiểm thử luồng xác nhận, từ chối kèm lý do, lưu nháp vs gửi chính thức và bảo mật chống IDOR.

### Epic 2 — `JN-2`: Thùng rác, Xóa mềm & Audit Log (`Soft Delete`)
- **`JN-20` (Story — 8 SP, Sprint 1):** *Là Nhà tuyển dụng hoặc Ứng viên, tôi muốn dữ liệu khi xóa sẽ chuyển vào Thùng rác (lưu giữ 30 ngày) thay vì mất vĩnh viễn ngay, để có thể khôi phục khi thao tác nhầm.*
  - **AC:**
    - `Given` bản ghi đang hiển thị ở danh sách chính (tin tuyển dụng, đơn ứng tuyển, CV), `When` người dùng có quyền bấm Xóa, `Then` Backend đánh dấu `is_deleted = true`, ghi `deleted_at`, `deleted_by`, `scheduled_purge_at` (+30 ngày) và ẩn khỏi danh sách thường.
    - `Given` Employer của công ty A mở Thùng rác, `When` truy vấn dữ liệu, `Then` tuyệt đối không thấy dữ liệu đã xóa của công ty B.
  - Subtasks:
    - `JN-201` `[Long - BE]` Bổ sung Soft Delete fields/queries trên entities/repositories, `TrashService`, `TrashController`.
    - `JN-202` `[Quân - FE]` Xây dựng `TrashPage.jsx`, `trashApi.js`, tích hợp checkbox xóa hàng loạt ở `AppliedJobs.jsx` và `ReceivedApplications.jsx`.
    - `JN-203` `[Quang - QA]` Kiểm thử xóa mềm, tìm kiếm/thống kê không đếm bản ghi đã xóa, và cô lập thùng rác giữa 2 công ty.

- **`JN-21` (Story — 5 SP, Sprint 1):** *Là Quản trị viên / Nhà tuyển dụng, tôi muốn xem Audit Log không thể chỉnh sửa và tự động dọn dữ liệu quá hạn 30 ngày, để bảo đảm an toàn lịch sử tuyển dụng.*
  - **AC:**
    - `Given` người dùng xóa mềm, khôi phục hoặc xóa vĩnh viễn, `When` giao dịch thành công, `Then` `trash_audit_logs` ghi lại đầy đủ tác nhân, hành động, đối tượng và thời điểm.
    - `Given` bản ghi chưa đủ điều kiện xóa vĩnh viễn hoặc còn dữ liệu nghiệp vụ liên kết, `When` chạy scheduler dọn rác, `Then` hệ thống giữ lại an toàn.
  - Subtasks:
    - `JN-211` `[Long - BE]` Triển khai `TrashAuditLog`, `TrashPurgeScheduler` & `TrashAndSoftDeleteTest.java`.
    - `JN-212` `[Quân - FE]` Hoàn thiện modal xác nhận xóa vĩnh viễn & giao diện xem lịch sử Audit Log trong `TrashPage.jsx`.
    - `JN-213` `[Tuấn - DevOps/DB]` Kiểm tra tác vụ lịch chạy định kỳ trên container Docker và cấu hình timezone `Asia/Ho_Chi_Minh`.

### Epic 3 — `JN-3`: Chất lượng, Bảo mật, Chuẩn hóa & DevOps
- **`JN-30` (Story — 3 SP, Sprint 1):** *Là Người dùng hệ thống, tôi muốn số điện thoại chuẩn 10 số bắt đầu bằng `0` và toàn bộ mốc thời gian đồng nhất múi giờ Việt Nam (UTC+7), để thông tin ứng tuyển và phỏng vấn chính xác.*
  - Subtasks:
    - `JN-301` `[Quân - FE]` Chuẩn hóa validate SĐT 10 số (`0xxxxxxxxx`), định dạng ngày/giờ trên `ApplyModal`, `Register`, `AccountProfile`, `AppliedJobs`, `ReceivedApplications`.
    - `JN-302` `[Long - BE]` Đồng bộ validate SĐT & timezone UTC+7 trên `AuthService`, `ApplicationService`, `application.yml`.
    - `JN-303` `[Quang - QA]` Kiểm thử biên SĐT (9 số, 11 số, không bắt đầu bằng `0`) và đối chiếu ngày nộp đơn giữa Ứng viên & NTD.

- **`JN-31` (Story — 5 SP, Sprint 2):** *Là Nhóm phát triển, tôi muốn thiết lập quy chuẩn Jira–GitHub, template PR/Bug, `.gitignore` gốc và bảo vệ nhánh `main`, để cộng tác ổn định và dễ nghiệm thu.*
  - Subtasks:
    - `JN-311` `[Tuấn - DevOps/SM]` Cập nhật `.gitignore`, `.github/PULL_REQUEST_TEMPLATE.md`, `.github/ISSUE_TEMPLATE/bug_report.md`, `README.md`, cấu hình Ruleset trên `main` và cài app `GitHub for Atlassian`.
    - `JN-312` `[Quang - QA]` Cập nhật `docs/JobNest_TestDesign_Nhom8.xlsx` và `docs/CNPM/JobNest_TestCase_TestReport_Nhom8_110TC.xlsx` khớp với luồng mới.

### Bug mẫu cần theo dõi trên Jira (`Work Type = Bug`)
- **`JN-40` (Bug, High, label: `security`, `backend`):** `[Security] Kiểm tra quyền truy cập API tải CV (/api/applications/*/cv) và xác thực Google ID Token` — Giao **Long**, QA xác nhận **Quang**.
- **`JN-41` (Bug, Medium, label: `datetime`, `ui`):** `[Datetime] Lệch ngày nộp đơn giữa Ứng viên và Nhà tuyển dụng khi chưa đồng bộ múi giờ UTC+7` — Giao **Quân** & **Long**, QA xác nhận **Quang**.
- **`JN-42` (Bug, Low, label: `docs`, `encoding`):** `[Docs] Dòng cuối README.md bị lỗi mã hóa ký tự UTF-16LE` — Giao **Tuấn** (đã sửa trong đợt setup này).

---

## 4. Bộ lọc JQL lưu sẵn trên Jira (PDF tr. 22–24)

Tạo trong mục **Filters → View all work items → Search**, sau đó bấm **Save filter** và chia sẻ quyền **Viewers: Project `JobNest (JN)`**:

1. **Công việc đang chạy trong Sprint hiện tại:**
   ```jql
   project = JN AND sprint in openSprints() ORDER BY rank
   ```
2. **Việc chưa xong của tôi:**
   ```jql
   project = JN AND assignee = currentUser() AND statusCategory != Done
   ```
3. **Lỗi bảo mật đang mở:**
   ```jql
   project = JN AND type = Bug AND labels = security AND statusCategory != Done
   ```
4. **Hạng mục cần QA kiểm thử / chưa xong của Sprint 1:**
   ```jql
   project = JN AND sprint in openSprints() AND statusCategory != Done ORDER BY priority DESC
   ```

---

## 5. Dashboard & Reports trên Jira (PDF tr. 25–29)

Tạo Dashboard tên **`JobNest Sprint Dashboard`** và thêm đúng **4 Gadgets**:
1. **Sprint burndown** (theo dõi Story Points còn lại mỗi ngày trong Sprint).
2. **Sprint health** (tỷ lệ Time elapsed / Work complete / Scope change).
3. **Pie chart** (Filter: *Sprint hiện tại*, Statistic Type: **Status** — hoặc thêm 1 chart theo **Assignee**).
4. **Two Dimensional Filter Statistics** (X: **Status**, Y: **Assignee** — nhìn nhanh ai đang quá tải quá WIP = 2).

Kiểm tra thêm tại **Space → Reports**:
- *Project and team overview*
- *Sprint burndown chart*
- *Velocity* (sau khi hoàn tất ít nhất 1–2 Sprint)

---

## 6. Cấu hình GitHub cho repo `nguyenmanhhoangquann/jobnest` (PDF tr. 31–48)

### 6.1. Thành viên & Nhóm (Teams)
- Mời 3 thành viên còn lại (Long, Quang, Tuấn) vào **Settings → Collaborators** (hoặc chuyển repo vào Organization miễn phí và tạo 3 Teams: `frontend`, `backend`, `qa`).
- Quyền gợi ý:
  - `Quân` (Admin/Owner), `Tuấn` (Maintain), `Long` (Write), `Quang` (Triage/Write để cập nhật docs & test).

### 6.2. Bảo vệ nhánh `main` (Ruleset)
Vào **Settings → Rules → Rulesets → New ruleset → New branch ruleset**:
- **Ruleset Name:** `Protect main`
- **Enforcement status:** `Active`
- **Target branches:** Include default branch (`main`)
- Bật các quy tắc:
  - ✅ Restrict deletions
  - ✅ Block force pushes
  - ✅ Require a pull request before merging → **Required approvals: `1`**
- > **Lưu ý quan trọng (PDF tr. 36):** Với tài khoản **GitHub Free**, Ruleset trên repo **Private** *chưa được thực thi bắt buộc*. Nếu muốn GitHub khóa cứng `main` (không ai push thẳng được), repo cần để **Public** hoặc nâng cấp **GitHub Team**.

### 6.3. Vòng đời nhánh, commit & PR (10 bước — PDF tr. 51)
1. Chọn Story/Task/Bug trên Jira, kéo sang `In Progress`.
2. Cập nhật `main` mới nhất: `git switch main` → `git pull origin main`.
3. Tạo nhánh mới đúng chuẩn: `loai/MA-mo-ta-ngan` (viết thường, không dấu):
   - Tính năng: `feature/JN-10-interviewer-role`
   - Sửa lỗi: `fix/JN-41-utc-timezone-offset`
   - Tài liệu / Quy trình: `chore/JN-31-jira-github-workflow`
4. Code, build & test cục bộ.
5. Commit bắt đầu bằng **key Jira viết HOA**:
   ```bash
   git commit -m "JN-10 feat(interviewer): add employee management and scheduling"
   ```
6. Đẩy nhánh: `git push -u origin feature/JN-10-interviewer-role`.
7. Mở **Pull Request** (`base: main`, `compare: feature/...`), tiêu đề chứa `JN-10`, điền đầy đủ theo [`.github/PULL_REQUEST_TEMPLATE.md`](../.github/PULL_REQUEST_TEMPLATE.md), gắn **Reviewer** (tác giả **không** tự Approve).
8. Reviewer xem tab **Files changed**, bình luận từng dòng, chọn `Approve` hoặc `Request changes`.
9. Merge bằng **Squash and merge** (giữ mã Jira + số PR trong commit cuối), sau đó bấm **Delete branch**.
10. Kéo `main` về máy, xóa nhánh local đã merge, kiểm thử lại và chuyển Work item trên Jira sang `Done`.

---

## 7. Kết nối Jira ↔ GitHub (`GitHub for Atlassian` — PDF tr. 49–50)

1. Trong Jira Cloud, mở Space **`JobNest (JN)`** → mục **Development** ở thanh bên trái.
2. Bấm **Request/Install app** → chọn **GitHub for Atlassian** (yêu cầu quyền Admin trên cả Jira Cloud và repo GitHub).
3. Xác thực tài khoản GitHub và cấp quyền truy cập repo `nguyenmanhhoangquann/jobnest`.
4. Sau khi kết nối, mọi **branch**, **commit** và **PR** có mã viết hoa `JN-XX` sẽ tự động hiển thị ngay trong bảng **Development** của Work item tương ứng trên Jira!
