/**
 * app.js
 * Frontend logic for the Attendance Management System.
 * Handles navigation, Fetch API CRUD calls, validation, live search/filter/sort,
 * dashboard metrics, loading overlay, alerts, and delete confirmation.
 */

(function () {
    "use strict";

    // Application state
    const state = {
        records: [],
        sortBy: "attendance_date",
        sortOrder: "desc",
        editingId: null,
        pendingDeleteId: null,
        alertTimer: null,
    };

    // Cached DOM elements
    const elements = {};
    let deleteModal = null;

    document.addEventListener("DOMContentLoaded", () => {
        cacheElements();
        initModal();
        setDefaultDate();
        bindEvents();
        loadAttendance();
    });

    function cacheElements() {
        // Navigation & pages
        elements.navLinks = document.querySelectorAll("[data-page-target]");
        elements.pageDashboard = document.getElementById("page-dashboard");
        elements.pageForm = document.getElementById("page-form");
        elements.pageList = document.getElementById("page-list");
        elements.navFormLabel = document.getElementById("navFormLabel");

        // Overlay & Alerts
        elements.loadingOverlay = document.getElementById("loadingOverlay");
        elements.loadingText = document.getElementById("loadingText");
        elements.alertContainer = document.getElementById("alertContainer");

        // Dashboard metrics
        elements.statTotal = document.getElementById("statTotal");
        elements.statPresent = document.getElementById("statPresent");
        elements.statAbsent = document.getElementById("statAbsent");
        elements.statRate = document.getElementById("statRate");
        elements.statDepartments = document.getElementById("statDepartments");
        elements.barPresentCount = document.getElementById("barPresentCount");
        elements.barPresentPct = document.getElementById("barPresentPct");
        elements.barPresent = document.getElementById("barPresent");
        elements.barAbsentCount = document.getElementById("barAbsentCount");
        elements.barAbsentPct = document.getElementById("barAbsentPct");
        elements.barAbsent = document.getElementById("barAbsent");
        elements.departmentSummary = document.getElementById("departmentSummary");
        elements.recentTableBody = document.getElementById("recentTableBody");

        // Form elements
        elements.attendanceForm = document.getElementById("attendanceForm");
        elements.formPageTitle = document.getElementById("formPageTitle");
        elements.formPageSubtitle = document.getElementById("formPageSubtitle");
        elements.formModeBadge = document.getElementById("formModeBadge");
        elements.recordId = document.getElementById("recordId");
        elements.studentId = document.getElementById("studentId");
        elements.studentIdError = document.getElementById("studentIdError");
        elements.studentIdHint = document.getElementById("studentIdHint");
        elements.studentName = document.getElementById("studentName");
        elements.studentNameError = document.getElementById("studentNameError");
        elements.department = document.getElementById("department");
        elements.departmentError = document.getElementById("departmentError");
        elements.attendanceDate = document.getElementById("attendanceDate");
        elements.attendanceDateError = document.getElementById("attendanceDateError");
        elements.statusPresent = document.getElementById("statusPresent");
        elements.statusAbsent = document.getElementById("statusAbsent");
        elements.statusError = document.getElementById("statusError");
        elements.submitFormBtn = document.getElementById("submitFormBtn");
        elements.submitBtnText = document.getElementById("submitBtnText");
        elements.resetFormBtn = document.getElementById("resetFormBtn");
        elements.cancelFormBtn = document.getElementById("cancelFormBtn");

        // List & Filter elements
        elements.searchStudentId = document.getElementById("searchStudentId");
        elements.searchStudentName = document.getElementById("searchStudentName");
        elements.filterDate = document.getElementById("filterDate");
        elements.filterStatus = document.getElementById("filterStatus");
        elements.sortSelect = document.getElementById("sortSelect");
        elements.clearFiltersBtn = document.getElementById("clearFiltersBtn");
        elements.refreshBtn = document.getElementById("refreshBtn");
        elements.dashboardRefreshBtn = document.getElementById("dashboardRefreshBtn");
        elements.totalRecordsBadge = document.getElementById("totalRecordsBadge");
        elements.showingCountText = document.getElementById("showingCountText");
        elements.attendanceTableBody = document.getElementById("attendanceTableBody");
        elements.sortableHeaders = document.querySelectorAll(".sortable-col");

        // Delete Modal
        elements.deleteModalEl = document.getElementById("deleteConfirmModal");
        elements.deleteRecordSummary = document.getElementById("deleteRecordSummary");
        elements.confirmDeleteBtn = document.getElementById("confirmDeleteBtn");
    }

    function initModal() {
        if (window.bootstrap && elements.deleteModalEl) {
            deleteModal = new bootstrap.Modal(elements.deleteModalEl);
        }
    }

    function bindEvents() {
        // Navigation buttons
        document.querySelectorAll("[data-page-target]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const target = btn.getAttribute("data-page-target");
                if (target === "form" && btn.id !== "editTrigger") {
                    resetFormToAddMode();
                }
                showPage(target);
                collapseMobileNavbar();
            });
        });

        const brandLink = document.querySelector("[data-nav='dashboard']");
        if (brandLink) {
            brandLink.addEventListener("click", (e) => {
                e.preventDefault();
                showPage("dashboard");
            });
        }

        // Form events
        elements.attendanceForm.addEventListener("submit", handleFormSubmit);
        elements.resetFormBtn.addEventListener("click", () => {
            if (state.editingId !== null) {
                populateFormForEdit(state.editingId);
            } else {
                resetFormToAddMode();
            }
        });
        elements.cancelFormBtn.addEventListener("click", () => {
            resetFormToAddMode();
            showPage("list");
        });

        // Clear inline validation errors on input
        elements.studentId.addEventListener("input", () => clearFieldError(elements.studentId));
        elements.studentName.addEventListener("input", () => clearFieldError(elements.studentName));
        elements.department.addEventListener("input", () => clearFieldError(elements.department));
        elements.attendanceDate.addEventListener("input", () => clearFieldError(elements.attendanceDate));

        // Search, filter, and sort without page reload
        elements.searchStudentId.addEventListener("input", renderAttendanceTable);
        elements.searchStudentName.addEventListener("input", renderAttendanceTable);
        elements.filterDate.addEventListener("change", renderAttendanceTable);
        elements.filterStatus.addEventListener("change", renderAttendanceTable);
        elements.sortSelect.addEventListener("change", () => {
            const [col, order] = elements.sortSelect.value.split(":");
            state.sortBy = col;
            state.sortOrder = order;
            updateSortIcons();
            renderAttendanceTable();
        });

        elements.sortableHeaders.forEach((th) => {
            th.addEventListener("click", () => {
                const col = th.getAttribute("data-sort-col");
                if (state.sortBy === col) {
                    state.sortOrder = state.sortOrder === "asc" ? "desc" : "asc";
                } else {
                    state.sortBy = col;
                    state.sortOrder = col === "student_id" ? "asc" : "desc";
                }
                elements.sortSelect.value = `${state.sortBy}:${state.sortOrder}`;
                updateSortIcons();
                renderAttendanceTable();
            });
        });

        elements.clearFiltersBtn.addEventListener("click", clearFilters);
        elements.refreshBtn.addEventListener("click", () => loadAttendance(true));
        elements.dashboardRefreshBtn.addEventListener("click", () => loadAttendance(true));

        // Delete confirmation
        elements.confirmDeleteBtn.addEventListener("click", confirmDelete);
    }

    // -----------------------------------------------------------------------
    // Navigation & UI Helpers
    // -----------------------------------------------------------------------

    function showPage(pageName) {
        elements.pageDashboard.classList.toggle("d-none", pageName !== "dashboard");
        elements.pageForm.classList.toggle("d-none", pageName !== "form");
        elements.pageList.classList.toggle("d-none", pageName !== "list");

        document.querySelectorAll(".ams-nav-pills .nav-link").forEach((link) => {
            const isTarget = link.getAttribute("data-page-target") === pageName;
            link.classList.toggle("active", isTarget);
        });

        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function collapseMobileNavbar() {
        const navCollapse = document.getElementById("mainNav");
        if (navCollapse && navCollapse.classList.contains("show") && window.bootstrap) {
            const instance = bootstrap.Collapse.getInstance(navCollapse);
            if (instance) instance.hide();
        }
    }

    function showLoading(show, message = "Loading...") {
        elements.loadingText.textContent = message;
        elements.loadingOverlay.classList.toggle("d-none", !show);
        elements.loadingOverlay.setAttribute("aria-hidden", show ? "false" : "true");
    }

    function showAlert(message, type = "success", details = null) {
        if (state.alertTimer) {
            clearTimeout(state.alertTimer);
            state.alertTimer = null;
        }

        const iconClass =
            type === "success"
                ? "bi-check-circle-fill"
                : type === "warning"
                  ? "bi-exclamation-triangle-fill"
                  : "bi-x-circle-fill";

        let detailsHtml = "";
        if (details && typeof details === "object") {
            const items = Object.values(details)
                .map((msg) => `<li>${escapeHtml(String(msg))}</li>`)
                .join("");
            if (items) detailsHtml = `<ul class="mb-0 mt-1 ps-3 small">${items}</ul>`;
        } else if (typeof details === "string" && details.trim()) {
            detailsHtml = `<div class="small mt-1">${escapeHtml(details)}</div>`;
        }

        elements.alertContainer.innerHTML = `
            <div class="alert alert-${escapeHtml(type)} alert-dismissible fade show d-flex align-items-start gap-2 mb-0" role="alert">
                <i class="bi ${iconClass} mt-1 flex-shrink-0"></i>
                <div class="flex-grow-1">
                    <strong>${escapeHtml(message)}</strong>
                    ${detailsHtml}
                </div>
                <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
            </div>
        `;

        if (type === "success") {
            state.alertTimer = setTimeout(() => {
                elements.alertContainer.innerHTML = "";
            }, 4500);
        }
    }

    function setDefaultDate() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        elements.attendanceDate.value = `${year}-${month}-${day}`;
    }

    function escapeHtml(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function renderStatusBadge(status) {
        const safe = status === "Present" ? "Present" : "Absent";
        const cls = safe === "Present" ? "status-badge-present" : "status-badge-absent";
        return `<span class="status-badge ${cls}"><span class="status-dot"></span>${safe}</span>`;
    }

    // -----------------------------------------------------------------------
    // API Calls (Fetch API)
    // -----------------------------------------------------------------------

    async function loadAttendance(showRefreshToast = false) {
        showLoading(true, "Fetching attendance records...");
        try {
            const response = await fetch("/attendance", {
                method: "GET",
                headers: { Accept: "application/json" },
            });

            const data = await parseResponseJson(response);

            if (!response.ok) {
                throw new Error(data.error || `Failed to load records (HTTP ${response.status})`);
            }

            state.records = Array.isArray(data) ? data : [];
            renderDashboard();
            renderAttendanceTable();

            if (showRefreshToast) {
                showAlert("Attendance records refreshed successfully.", "success");
            }
        } catch (err) {
            showAlert("Unable to fetch attendance records", "danger", err.message);
            renderErrorState();
        } finally {
            showLoading(false);
        }
    }

    async function handleFormSubmit(event) {
        event.preventDefault();

        const isEditing = state.editingId !== null;
        const payload = validateForm(isEditing);
        if (!payload) {
            showAlert("Please fix the validation errors before submitting.", "warning");
            return;
        }

        const url = isEditing ? `/attendance/${state.editingId}` : "/attendance";
        const method = isEditing ? "PUT" : "POST";
        const loadingMsg = isEditing ? "Updating attendance record..." : "Saving attendance record...";

        showLoading(true, loadingMsg);
        elements.submitFormBtn.disabled = true;

        try {
            const response = await fetch(url, {
                method,
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                },
                body: JSON.stringify(payload),
            });

            const data = await parseResponseJson(response);

            if (!response.ok) {
                if (data.details && typeof data.details === "object") {
                    applyServerValidationErrors(data.details);
                }
                showAlert(
                    data.error || `Request failed (HTTP ${response.status})`,
                    "danger",
                    data.details || null
                );
                return;
            }

            showAlert(
                data.message || (isEditing ? "Attendance updated successfully" : "Attendance added successfully"),
                "success"
            );

            resetFormToAddMode();
            await loadAttendance(false);
            showPage("list");
        } catch (err) {
            showAlert("Network error while saving attendance", "danger", err.message);
        } finally {
            elements.submitFormBtn.disabled = false;
            showLoading(false);
        }
    }

    async function startEditRecord(id) {
        showLoading(true, "Loading record details...");
        try {
            const response = await fetch(`/attendance/${id}`, {
                method: "GET",
                headers: { Accept: "application/json" },
            });
            const data = await parseResponseJson(response);

            if (!response.ok) {
                showAlert(data.error || "Could not load record for editing.", "danger");
                return;
            }

            applyRecordToForm(data);
            showPage("form");
        } catch (err) {
            showAlert("Failed to fetch record details", "danger", err.message);
        } finally {
            showLoading(false);
        }
    }

    function openDeleteModal(record) {
        state.pendingDeleteId = record.id;
        elements.deleteRecordSummary.innerHTML = `
            <div><strong>Record ID:</strong> ${escapeHtml(record.id)}</div>
            <div><strong>Student:</strong> ${escapeHtml(record.student_name)} (${escapeHtml(record.student_id)})</div>
            <div><strong>Department:</strong> ${escapeHtml(record.department || "—")}</div>
            <div><strong>Date:</strong> ${escapeHtml(record.attendance_date || "—")} &middot; ${renderStatusBadge(record.status)}</div>
        `;
        if (deleteModal) {
            deleteModal.show();
        } else if (window.confirm(`Delete attendance record for ${record.student_name}?`)) {
            confirmDelete();
        }
    }

    async function confirmDelete() {
        const id = state.pendingDeleteId;
        if (id === null) return;

        if (deleteModal) deleteModal.hide();
        showLoading(true, "Deleting attendance record...");

        try {
            const response = await fetch(`/attendance/${id}`, {
                method: "DELETE",
                headers: { Accept: "application/json" },
            });
            const data = await parseResponseJson(response);

            if (!response.ok) {
                showAlert(data.error || `Failed to delete record (HTTP ${response.status})`, "danger");
                return;
            }

            showAlert(data.message || "Attendance deleted successfully", "success");
            state.pendingDeleteId = null;

            if (state.editingId === id) {
                resetFormToAddMode();
            }

            await loadAttendance(false);
        } catch (err) {
            showAlert("Network error while deleting record", "danger", err.message);
        } finally {
            showLoading(false);
        }
    }

    async function parseResponseJson(response) {
        try {
            return await response.json();
        } catch (_err) {
            return {};
        }
    }

    // -----------------------------------------------------------------------
    // Form Handling & Validation
    // -----------------------------------------------------------------------

    function clearAllValidation() {
        [elements.studentId, elements.studentName, elements.department, elements.attendanceDate].forEach(
            clearFieldError
        );
        elements.statusError.classList.add("d-none");
    }

    function clearFieldError(inputEl) {
        inputEl.classList.remove("is-invalid");
    }

    function setFieldError(inputEl, errorEl, message) {
        inputEl.classList.add("is-invalid");
        if (errorEl) errorEl.textContent = message;
    }

    function validateForm(isEditing) {
        clearAllValidation();
        let valid = true;

        const studentId = elements.studentId.value.trim();
        const studentName = elements.studentName.value.trim();
        const department = elements.department.value.trim();
        const attendanceDate = elements.attendanceDate.value.trim();
        const selectedStatus = document.querySelector("input[name='status']:checked");
        const status = selectedStatus ? selectedStatus.value : "";

        if (!isEditing) {
            if (!studentId) {
                setFieldError(elements.studentId, elements.studentIdError, "Student ID cannot be empty.");
                valid = false;
            } else if (studentId.length > 20) {
                setFieldError(elements.studentId, elements.studentIdError, "Student ID must not exceed 20 characters.");
                valid = false;
            }
        }

        if (!studentName) {
            setFieldError(elements.studentName, elements.studentNameError, "Student Name cannot be empty.");
            valid = false;
        } else if (studentName.length > 100) {
            setFieldError(elements.studentName, elements.studentNameError, "Student Name must not exceed 100 characters.");
            valid = false;
        }

        if (department.length > 100) {
            setFieldError(elements.department, elements.departmentError, "Department must not exceed 100 characters.");
            valid = false;
        }

        if (!attendanceDate) {
            setFieldError(elements.attendanceDate, elements.attendanceDateError, "Attendance Date cannot be empty.");
            valid = false;
        }

        if (status !== "Present" && status !== "Absent") {
            elements.statusError.classList.remove("d-none");
            valid = false;
        }

        if (!valid) return null;

        if (isEditing) {
            return {
                student_name: studentName,
                department,
                attendance_date: attendanceDate,
                status,
            };
        }

        return {
            student_id: studentId,
            student_name: studentName,
            department,
            attendance_date: attendanceDate,
            status,
        };
    }

    function applyServerValidationErrors(details) {
        if (details.student_id) setFieldError(elements.studentId, elements.studentIdError, details.student_id);
        if (details.student_name) setFieldError(elements.studentName, elements.studentNameError, details.student_name);
        if (details.department) setFieldError(elements.department, elements.departmentError, details.department);
        if (details.attendance_date) setFieldError(elements.attendanceDate, elements.attendanceDateError, details.attendance_date);
        if (details.status) {
            elements.statusError.textContent = details.status;
            elements.statusError.classList.remove("d-none");
        }
    }

    function populateFormForEdit(id) {
        const record = state.records.find((r) => r.id === id);
        if (record) applyRecordToForm(record);
    }

    function applyRecordToForm(record) {
        clearAllValidation();
        state.editingId = record.id;
        elements.recordId.value = String(record.id);
        elements.studentId.value = record.student_id || "";
        elements.studentId.readOnly = true;
        elements.studentIdHint.classList.remove("d-none");
        elements.studentName.value = record.student_name || "";
        elements.department.value = record.department || "";
        elements.attendanceDate.value = record.attendance_date || "";

        if (record.status === "Absent") {
            elements.statusAbsent.checked = true;
        } else {
            elements.statusPresent.checked = true;
        }

        elements.formPageTitle.textContent = "Edit Attendance";
        elements.formPageSubtitle.textContent = `Updating record #${record.id} for ${record.student_name}.`;
        elements.formModeBadge.textContent = `Editing #${record.id}`;
        elements.formModeBadge.className = "badge rounded-pill text-bg-warning px-3 py-2";
        elements.submitBtnText.textContent = "Update Attendance";
        elements.navFormLabel.textContent = "Edit Attendance";
    }

    function resetFormToAddMode() {
        clearAllValidation();
        state.editingId = null;
        elements.attendanceForm.reset();
        elements.recordId.value = "";
        elements.studentId.readOnly = false;
        elements.studentIdHint.classList.add("d-none");
        elements.statusPresent.checked = true;
        setDefaultDate();

        elements.formPageTitle.textContent = "Add Attendance";
        elements.formPageSubtitle.textContent = "Record a student's daily attendance status.";
        elements.formModeBadge.textContent = "New Entry";
        elements.formModeBadge.className = "badge rounded-pill text-bg-primary px-3 py-2";
        elements.submitBtnText.textContent = "Save Attendance";
        elements.navFormLabel.textContent = "Attendance Form";
    }

    // -----------------------------------------------------------------------
    // Filtering, Sorting & Rendering
    // -----------------------------------------------------------------------

    function getFilteredAndSortedRecords() {
        const idQuery = elements.searchStudentId.value.trim().toLowerCase();
        const nameQuery = elements.searchStudentName.value.trim().toLowerCase();
        const dateQuery = elements.filterDate.value.trim();
        const statusQuery = elements.filterStatus.value.trim();

        const filtered = state.records.filter((rec) => {
            if (idQuery && !String(rec.student_id || "").toLowerCase().includes(idQuery)) {
                return false;
            }
            if (nameQuery && !String(rec.student_name || "").toLowerCase().includes(nameQuery)) {
                return false;
            }
            if (dateQuery && rec.attendance_date !== dateQuery) {
                return false;
            }
            if (statusQuery && rec.status !== statusQuery) {
                return false;
            }
            return true;
        });

        const direction = state.sortOrder === "asc" ? 1 : -1;
        filtered.sort((a, b) => {
            if (state.sortBy === "student_id") {
                const cmp = String(a.student_id || "").localeCompare(String(b.student_id || ""), undefined, {
                    numeric: true,
                    sensitivity: "base",
                });
                return cmp !== 0 ? cmp * direction : (b.id - a.id);
            }

            // Default: attendance_date
            const dateA = String(a.attendance_date || "");
            const dateB = String(b.attendance_date || "");
            if (dateA !== dateB) {
                return dateA.localeCompare(dateB) * direction;
            }
            return b.id - a.id;
        });

        return filtered;
    }

    function updateSortIcons() {
        elements.sortableHeaders.forEach((th) => {
            const col = th.getAttribute("data-sort-col");
            const icon = document.getElementById(`sortIcon-${col}`);
            if (!icon) return;

            if (col === state.sortBy) {
                th.classList.add("active-sort");
                icon.className =
                    state.sortOrder === "asc"
                        ? "bi bi-arrow-up sort-indicator"
                        : "bi bi-arrow-down sort-indicator";
            } else {
                th.classList.remove("active-sort");
                icon.className = "bi bi-arrow-down-up sort-indicator";
            }
        });
    }

    function clearFilters() {
        elements.searchStudentId.value = "";
        elements.searchStudentName.value = "";
        elements.filterDate.value = "";
        elements.filterStatus.value = "";
        state.sortBy = "attendance_date";
        state.sortOrder = "desc";
        elements.sortSelect.value = "attendance_date:desc";
        updateSortIcons();
        renderAttendanceTable();
    }

    function renderDashboard() {
        const total = state.records.length;
        const present = state.records.filter((r) => r.status === "Present").length;
        const absent = state.records.filter((r) => r.status === "Absent").length;
        const rate = total > 0 ? Math.round((present / total) * 100) : 0;
        const absentRate = total > 0 ? Math.round((absent / total) * 100) : 0;

        elements.statTotal.textContent = String(total);
        elements.statPresent.textContent = String(present);
        elements.statAbsent.textContent = String(absent);
        elements.statRate.textContent = `${rate}%`;

        elements.barPresentCount.textContent = String(present);
        elements.barPresentPct.textContent = `${rate}%`;
        elements.barPresent.style.width = `${rate}%`;

        elements.barAbsentCount.textContent = String(absent);
        elements.barAbsentPct.textContent = `${absentRate}%`;
        elements.barAbsent.style.width = `${absentRate}%`;

        // Department breakdown
        const deptMap = {};
        state.records.forEach((rec) => {
            const dept = (rec.department || "Unassigned").trim() || "Unassigned";
            if (!deptMap[dept]) deptMap[dept] = { total: 0, present: 0 };
            deptMap[dept].total += 1;
            if (rec.status === "Present") deptMap[dept].present += 1;
        });

        const departments = Object.entries(deptMap).sort((a, b) => b[1].total - a[1].total);
        elements.statDepartments.textContent = `${departments.length} ${departments.length === 1 ? "Department" : "Departments"}`;

        if (departments.length === 0) {
            elements.departmentSummary.innerHTML = `<p class="small text-secondary mb-0">No department data available yet.</p>`;
        } else {
            elements.departmentSummary.innerHTML = departments
                .slice(0, 4)
                .map(([dept, stats]) => {
                    const pct = Math.round((stats.present / stats.total) * 100);
                    return `
                        <div>
                            <div class="d-flex justify-content-between small mb-1">
                                <span class="fw-medium text-truncate pe-2">${escapeHtml(dept)}</span>
                                <span class="text-secondary text-nowrap">${stats.present}/${stats.total} present (${pct}%)</span>
                            </div>
                            <div class="ams-progress ams-progress-sm">
                                <div class="progress-bar bg-primary" style="width: ${pct}%"></div>
                            </div>
                        </div>
                    `;
                })
                .join("");
        }

        // Recent 5 records sorted by latest ID
        const recent = [...state.records].sort((a, b) => b.id - a.id).slice(0, 5);
        if (recent.length === 0) {
            elements.recentTableBody.innerHTML = `
                <tr>
                    <td colspan="5">
                        <div class="empty-state py-4">
                            <div class="empty-state-icon"><i class="bi bi-calendar-plus"></i></div>
                            <div class="fw-semibold text-dark">No attendance records yet</div>
                            <div class="small">Click "Add Attendance" to create your first entry.</div>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        elements.recentTableBody.innerHTML = recent
            .map(
                (rec) => `
                <tr>
                    <td><span class="student-id-pill">${escapeHtml(rec.student_id)}</span></td>
                    <td class="fw-medium">${escapeHtml(rec.student_name)}</td>
                    <td class="text-secondary">${escapeHtml(rec.attendance_date || "—")}</td>
                    <td>${renderStatusBadge(rec.status)}</td>
                    <td class="text-end text-nowrap">
                        <button type="button" class="btn btn-outline-primary action-btn me-1" data-action="edit" data-id="${rec.id}" title="Edit record">
                            <i class="bi bi-pencil-square"></i>
                        </button>
                        <button type="button" class="btn btn-outline-danger action-btn" data-action="delete" data-id="${rec.id}" title="Delete record">
                            <i class="bi bi-trash3"></i>
                        </button>
                    </td>
                </tr>
            `
            )
            .join("");

        bindRowActionButtons(elements.recentTableBody);
    }

    function renderAttendanceTable() {
        const total = state.records.length;
        const filtered = getFilteredAndSortedRecords();

        elements.totalRecordsBadge.textContent = `Total Records: ${total}`;
        elements.showingCountText.textContent = `Showing ${filtered.length} of ${total} total ${total === 1 ? "record" : "records"}`;

        if (filtered.length === 0) {
            const hasFilters =
                elements.searchStudentId.value.trim() ||
                elements.searchStudentName.value.trim() ||
                elements.filterDate.value.trim() ||
                elements.filterStatus.value.trim();

            elements.attendanceTableBody.innerHTML = `
                <tr>
                    <td colspan="7">
                        <div class="empty-state">
                            <div class="empty-state-icon">
                                <i class="bi ${hasFilters ? "bi-search" : "bi-inbox"}"></i>
                            </div>
                            <div class="fw-semibold text-dark mb-1">
                                ${hasFilters ? "No matching records found" : "No attendance records available"}
                            </div>
                            <div class="small">
                                ${
                                    hasFilters
                                        ? "Try adjusting or clearing your search and filter criteria."
                                        : 'Click "Add New" to record your first student attendance entry.'
                                }
                            </div>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        elements.attendanceTableBody.innerHTML = filtered
            .map(
                (rec) => `
                <tr>
                    <td class="text-secondary fw-semibold">#${escapeHtml(rec.id)}</td>
                    <td><span class="student-id-pill">${escapeHtml(rec.student_id)}</span></td>
                    <td class="fw-semibold">${escapeHtml(rec.student_name)}</td>
                    <td>${escapeHtml(rec.department || "—")}</td>
                    <td class="text-nowrap">${escapeHtml(rec.attendance_date || "—")}</td>
                    <td>${renderStatusBadge(rec.status)}</td>
                    <td class="text-end text-nowrap">
                        <button type="button" class="btn btn-outline-primary action-btn me-1" data-action="edit" data-id="${rec.id}">
                            <i class="bi bi-pencil-square me-1"></i>Edit
                        </button>
                        <button type="button" class="btn btn-outline-danger action-btn" data-action="delete" data-id="${rec.id}">
                            <i class="bi bi-trash3 me-1"></i>Delete
                        </button>
                    </td>
                </tr>
            `
            )
            .join("");

        bindRowActionButtons(elements.attendanceTableBody);
    }

    function bindRowActionButtons(container) {
        container.querySelectorAll("[data-action='edit']").forEach((btn) => {
            btn.addEventListener("click", () => {
                const id = Number(btn.getAttribute("data-id"));
                startEditRecord(id);
            });
        });

        container.querySelectorAll("[data-action='delete']").forEach((btn) => {
            btn.addEventListener("click", () => {
                const id = Number(btn.getAttribute("data-id"));
                const record = state.records.find((r) => r.id === id);
                if (record) openDeleteModal(record);
            });
        });
    }

    function renderErrorState() {
        const html = `
            <tr>
                <td colspan="7">
                    <div class="empty-state">
                        <div class="empty-state-icon text-danger bg-danger-subtle">
                            <i class="bi bi-database-exclamation"></i>
                        </div>
                        <div class="fw-semibold text-dark mb-1">Unable to load attendance data</div>
                        <div class="small">Check that Flask and MySQL are running, then click Refresh.</div>
                    </div>
                </td>
            </tr>
        `;
        elements.attendanceTableBody.innerHTML = html;
        elements.recentTableBody.innerHTML = html.replace('colspan="7"', 'colspan="5"');
    }
})();
