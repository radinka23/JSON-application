const apiUrl = "products.php";
const categoriesUrl = "categories.php";

let employees = [];
let filteredEmployees = [];
let currentPage = 1;
let rowsPerPage = 10;

let sortField = "";
let sortDirection = "asc";

let departments = [];
let towns = [];
let addresses = [];
let projects = [];

let salaryMinGlobal = 0;
let salaryMaxGlobal = 0;

const tableBody = document.getElementById("employeesTableBody");
const paginationInfo = document.getElementById("paginationInfo");
const pageIndicator = document.getElementById("pageIndicator");
const prevPageBtn = document.getElementById("prevPageBtn");
const nextPageBtn = document.getElementById("nextPageBtn");

const searchName = document.getElementById("searchName");
const filterJobTitle = document.getElementById("filterJobTitle");
const filterDepartment = document.getElementById("filterDepartment");
const filterAddress = document.getElementById("filterAddress");
const filterTown = document.getElementById("filterTown");
const salaryFrom = document.getElementById("salaryFrom");
const salaryTo = document.getElementById("salaryTo");
const salaryMinSlider = document.getElementById("salaryMinSlider");
const salaryMaxSlider = document.getElementById("salaryMaxSlider");
const salaryRangeText = document.getElementById("salaryRangeText");

const addBtn = document.getElementById("addBtn");
const clearBtn = document.getElementById("clearBtn");
const excelBtn = document.getElementById("excelBtn");

const modal = document.getElementById("employeeModal");
const modalTitle = document.getElementById("modalTitle");
const closeModalBtn = document.getElementById("closeModalBtn");
const cancelBtn = document.getElementById("cancelBtn");
const employeeForm = document.getElementById("employeeForm");

const employeeIdInput = document.getElementById("employeeId");
const firstNameInput = document.getElementById("firstName");
const middleNameInput = document.getElementById("middleName");
const lastNameInput = document.getElementById("lastName");
const jobTitleInput = document.getElementById("jobTitle");
const departmentIdInput = document.getElementById("departmentId");
const salaryInput = document.getElementById("salary");
const addressIdInput = document.getElementById("addressId");
const projectIdsInput = document.getElementById("projectIds");

document.addEventListener("DOMContentLoaded", async () => {
    bindEvents();
    await loadCategories();
    await loadEmployees();
});

function bindEvents() {
    [
        searchName,
        filterJobTitle,
        filterDepartment,
        filterAddress,
        filterTown,
        salaryFrom,
        salaryTo
    ].forEach(el => {
        el.addEventListener("input", () => {
            currentPage = 1;
            applyFiltersAndRender();
        });
        el.addEventListener("change", () => {
            currentPage = 1;
            applyFiltersAndRender();
        });
    });

    salaryMinSlider.addEventListener("input", handleSalarySliderChange);
    salaryMaxSlider.addEventListener("input", handleSalarySliderChange);

    addBtn.addEventListener("click", openAddModal);
    clearBtn.addEventListener("click", clearFilters);
    excelBtn.addEventListener("click", exportToCSV);

    closeModalBtn.addEventListener("click", closeModal);
    cancelBtn.addEventListener("click", closeModal);

    prevPageBtn.addEventListener("click", () => {
        if (currentPage > 1) {
            currentPage--;
            renderTable();
        }
    });

    nextPageBtn.addEventListener("click", () => {
        const totalPages = getTotalPages();
        if (currentPage < totalPages) {
            currentPage++;
            renderTable();
        }
    });

    employeeForm.addEventListener("submit", saveEmployee);

    document.querySelectorAll(".sortable").forEach(th => {
        th.addEventListener("click", () => {
            const field = th.dataset.sort;

            if (sortField === field) {
                sortDirection = sortDirection === "asc" ? "desc" : "asc";
            } else {
                sortField = field;
                sortDirection = "asc";
            }

            applyFiltersAndRender();
        });
    });

    window.addEventListener("click", (e) => {
        if (e.target === modal) {
            closeModal();
        }
    });
}

async function loadCategories() {
    try {
        const res = await fetch(categoriesUrl);
        const data = await res.json();

        departments = data.departments || [];
        towns = data.towns || [];
        addresses = data.addresses || [];
        projects = data.projects || [];

        salaryMinGlobal = Number(data.salary?.min_salary || 0);
        salaryMaxGlobal = Number(data.salary?.max_salary || 0);

        fillDepartmentFilters();
        fillTownFilters();
        fillModalSelects();
        setupSalaryControls();
    } catch (error) {
        console.error("Error loading categories:", error);
        alert("Failed to load filters data.");
    }
}

function fillDepartmentFilters() {
    filterDepartment.innerHTML = `<option value="">All departments</option>`;
    departmentIdInput.innerHTML = `<option value="">Select department</option>`;

    departments.forEach(dep => {
        filterDepartment.innerHTML += `<option value="${escapeHtml(dep.name)}">${escapeHtml(dep.name)}</option>`;
        departmentIdInput.innerHTML += `<option value="${dep.department_id}">${escapeHtml(dep.name)}</option>`;
    });
}

function fillTownFilters() {
    filterTown.innerHTML = `<option value="">All towns</option>`;
    towns.forEach(town => {
        filterTown.innerHTML += `<option value="${escapeHtml(town.name)}">${escapeHtml(town.name)}</option>`;
    });
}

function fillModalSelects() {
    addressIdInput.innerHTML = `<option value="">Select address</option>`;
    addresses.forEach(addr => {
        const text = `${addr.address_text} (${addr.town_name})`;
        addressIdInput.innerHTML += `<option value="${addr.address_id}">${escapeHtml(text)}</option>`;
    });

    projectIdsInput.innerHTML = "";
    projects.forEach(project => {
        projectIdsInput.innerHTML += `<option value="${project.project_id}">${escapeHtml(project.name)}</option>`;
    });
}

function setupSalaryControls() {
    salaryFrom.value = salaryMinGlobal;
    salaryTo.value = salaryMaxGlobal;

    salaryMinSlider.min = salaryMinGlobal;
    salaryMinSlider.max = salaryMaxGlobal;
    salaryMinSlider.value = salaryMinGlobal;

    salaryMaxSlider.min = salaryMinGlobal;
    salaryMaxSlider.max = salaryMaxGlobal;
    salaryMaxSlider.value = salaryMaxGlobal;

    updateSalaryRangeText();
}

function handleSalarySliderChange() {
    let minValue = Number(salaryMinSlider.value);
    let maxValue = Number(salaryMaxSlider.value);

    if (minValue > maxValue) {
        [minValue, maxValue] = [maxValue, minValue];
    }

    salaryFrom.value = minValue;
    salaryTo.value = maxValue;
    salaryMinSlider.value = minValue;
    salaryMaxSlider.value = maxValue;

    updateSalaryRangeText();
    currentPage = 1;
    applyFiltersAndRender();
}

function updateSalaryRangeText() {
    salaryRangeText.textContent = `${salaryFrom.value || 0} - ${salaryTo.value || 0}`;
}

async function loadEmployees() {
    try {
        const res = await fetch(apiUrl);
        employees = await res.json();
        applyFiltersAndRender();
    } catch (error) {
        console.error("Error loading employees:", error);
        tableBody.innerHTML = `<tr><td colspan="9" class="empty-row">Failed to load data.</td></tr>`;
    }
}

function applyFiltersAndRender() {
    let result = [...employees];

    const nameValue = searchName.value.trim().toLowerCase();
    const jobValue = filterJobTitle.value.trim().toLowerCase();
    const depValue = filterDepartment.value.trim().toLowerCase();
    const addressValue = filterAddress.value.trim().toLowerCase();
    const townValue = filterTown.value.trim().toLowerCase();
    const salaryFromValue = Number(salaryFrom.value || salaryMinGlobal);
    const salaryToValue = Number(salaryTo.value || salaryMaxGlobal);

    result = result.filter(emp => {
        const fullName = (emp.full_name || "").toLowerCase();
        const jobTitle = (emp.job_title || "").toLowerCase();
        const departmentName = (emp.department_name || "").toLowerCase();
        const addressText = (emp.address_text || "").toLowerCase();
        const town = (emp.town || "").toLowerCase();
        const salary = Number(emp.salary || 0);

        return (
            fullName.includes(nameValue) &&
            jobTitle.includes(jobValue) &&
            departmentName.includes(depValue) &&
            addressText.includes(addressValue) &&
            town.includes(townValue) &&
            salary >= salaryFromValue &&
            salary <= salaryToValue
        );
    });

    if (sortField) {
        result.sort((a, b) => {
            let valueA = a[sortField];
            let valueB = b[sortField];

            if (sortField === "salary") {
                valueA = Number(valueA);
                valueB = Number(valueB);
            } else {
                valueA = String(valueA || "").toLowerCase();
                valueB = String(valueB || "").toLowerCase();
            }

            if (valueA < valueB) return sortDirection === "asc" ? -1 : 1;
            if (valueA > valueB) return sortDirection === "asc" ? 1 : -1;
            return 0;
        });
    }

    filteredEmployees = result;
    renderTable();
}

function renderTable() {
    const total = filteredEmployees.length;
    const totalPages = getTotalPages();
    if (currentPage > totalPages) currentPage = totalPages || 1;

    const startIndex = (currentPage - 1) * rowsPerPage;
    const endIndex = startIndex + rowsPerPage;
    const pageData = filteredEmployees.slice(startIndex, endIndex);

    if (pageData.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="9" class="empty-row">No employees found.</td></tr>`;
    } else {
        tableBody.innerHTML = pageData.map((emp, index) => `
            <tr>
                <td>${startIndex + index + 1}</td>
                <td>${escapeHtml(emp.full_name || "")}</td>
                <td>${escapeHtml(emp.job_title || "")}</td>
                <td>${escapeHtml(emp.department_name || "")}</td>
                <td>${formatSalary(emp.salary)}</td>
                <td>
                    ${escapeHtml(emp.address_text || "")}
                    ${emp.projects_text ? `<span class="projects-preview">Projects: ${escapeHtml(emp.projects_text)}</span>` : ""}
                </td>
                <td>${escapeHtml(emp.town || "")}</td>
                <td class="action-cell">
                    <button class="btn btn-warning" onclick="editEmployee(${emp.employee_id})">Edit</button>
                </td>
                <td class="action-cell">
                    <button class="btn btn-danger" onclick="deleteEmployee(${emp.employee_id})">Delete</button>
                </td>
            </tr>
        `).join("");
    }

    paginationInfo.textContent = `Page ${currentPage} / ${totalPages || 1} | Showing ${pageData.length} of ${total}`;
    pageIndicator.textContent = `${currentPage} / ${totalPages || 1}`;

    prevPageBtn.disabled = currentPage <= 1;
    nextPageBtn.disabled = currentPage >= totalPages;
}

function getTotalPages() {
    return Math.ceil(filteredEmployees.length / rowsPerPage) || 1;
}

function openAddModal() {
    modalTitle.textContent = "Add Employee";
    employeeForm.reset();
    employeeIdInput.value = "";
    projectIdsInput.querySelectorAll("option").forEach(opt => opt.selected = false);
    modal.classList.remove("hidden");
}

function closeModal() {
    modal.classList.add("hidden");
}

async function editEmployee(id) {
    try {
        const res = await fetch(`${apiUrl}?id=${id}`);
        const emp = await res.json();

        modalTitle.textContent = "Edit Employee";
        employeeIdInput.value = emp.employee_id || "";
        firstNameInput.value = emp.first_name || "";
        middleNameInput.value = emp.middle_name || "";
        lastNameInput.value = emp.last_name || "";
        jobTitleInput.value = emp.job_title || "";
        departmentIdInput.value = emp.department_id || "";
        salaryInput.value = emp.salary || "";
        addressIdInput.value = emp.address_id || "";

        const selectedProjects = Array.isArray(emp.project_ids) ? emp.project_ids.map(String) : [];
        [...projectIdsInput.options].forEach(option => {
            option.selected = selectedProjects.includes(option.value);
        });

        modal.classList.remove("hidden");
    } catch (error) {
        console.error("Error loading employee:", error);
        alert("Failed to load employee.");
    }
}

async function saveEmployee(e) {
    e.preventDefault();

    const payload = {
        first_name: firstNameInput.value.trim(),
        middle_name: middleNameInput.value.trim(),
        last_name: lastNameInput.value.trim(),
        job_title: jobTitleInput.value.trim(),
        department_id: Number(departmentIdInput.value),
        salary: Number(salaryInput.value),
        address_id: Number(addressIdInput.value),
        project_ids: [...projectIdsInput.selectedOptions].map(opt => Number(opt.value))
    };

    if (!payload.first_name || !payload.last_name || !payload.job_title || !payload.department_id || !payload.address_id) {
        alert("Please fill all required fields.");
        return;
    }

    const id = employeeIdInput.value.trim();
    const method = id ? "PUT" : "POST";
    const url = id ? `${apiUrl}?id=${id}` : apiUrl;

    try {
        const res = await fetch(url, {
            method,
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });

        const data = await res.json();

        if (data.status !== "created" && data.status !== "updated") {
            throw new Error("Unexpected response");
        }

        closeModal();
        await loadEmployees();
    } catch (error) {
        console.error("Save error:", error);
        alert("Failed to save employee.");
    }
}

async function deleteEmployee(id) {
    const confirmed = confirm("Are you sure you want to delete this employee?");
    if (!confirmed) return;

    try {
        const res = await fetch(`${apiUrl}?id=${id}`, {
            method: "DELETE"
        });

        const data = await res.json();

        if (data.status !== "deleted") {
            throw new Error("Delete failed");
        }

        await loadEmployees();
    } catch (error) {
        console.error("Delete error:", error);
        alert("Failed to delete employee.");
    }
}

function clearFilters() {
    searchName.value = "";
    filterJobTitle.value = "";
    filterDepartment.value = "";
    filterAddress.value = "";
    filterTown.value = "";

    salaryFrom.value = salaryMinGlobal;
    salaryTo.value = salaryMaxGlobal;
    salaryMinSlider.value = salaryMinGlobal;
    salaryMaxSlider.value = salaryMaxGlobal;

    sortField = "";
    sortDirection = "asc";
    currentPage = 1;

    updateSalaryRangeText();
    applyFiltersAndRender();
}

function exportToCSV() {
    if (!filteredEmployees.length) {
        alert("No data to export.");
        return;
    }

    const headers = ["#", "Full Name", "Job Title", "Department", "Salary", "Address", "Town", "Projects"];
    const rows = filteredEmployees.map((emp, index) => [
        index + 1,
        emp.full_name || "",
        emp.job_title || "",
        emp.department_name || "",
        emp.salary || "",
        emp.address_text || "",
        emp.town || "",
        emp.projects_text || ""
    ]);

    const csvContent = [
        headers,
        ...rows
    ].map(row =>
        row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(",")
    ).join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = "employees.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

function formatSalary(value) {
    return Number(value).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function escapeHtml(text) {
    return String(text)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}