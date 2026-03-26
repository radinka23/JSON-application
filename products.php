<?php

require_once "database.php";

header("Content-Type: application/json; charset=utf-8");

$method = $_SERVER["REQUEST_METHOD"];

try {
    if ($method === "GET") {
        handleGet($pdo);
    } elseif ($method === "POST") {
        handlePost($pdo);
    } elseif ($method === "PUT") {
        handlePut($pdo);
    } elseif ($method === "DELETE") {
        handleDelete($pdo);
    } else {
        http_response_code(405);
        echo json_encode(["error" => "Method not allowed"]);
    }
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        "error" => $e->getMessage()
    ]);
}

function handleGet(PDO $pdo): void
{
    if (isset($_GET["id"])) {
        $id = (int)$_GET["id"];

        $stmt = $pdo->prepare("
            SELECT 
                employee_id,
                first_name,
                middle_name,
                last_name,
                job_title,
                salary,
                department_id,
                address_id
            FROM employees
            WHERE employee_id = ?
        ");
        $stmt->execute([$id]);
        $employee = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$employee) {
            http_response_code(404);
            echo json_encode(["error" => "Employee not found"]);
            return;
        }

        $projectsStmt = $pdo->prepare("
            SELECT project_id
            FROM employees_projects
            WHERE employee_id = ?
        ");
        $projectsStmt->execute([$id]);
        $projectIds = $projectsStmt->fetchAll(PDO::FETCH_COLUMN);

        $employee["project_ids"] = array_map("intval", $projectIds);

        echo json_encode($employee);
        return;
    }

    $stmt = $pdo->query("
        SELECT 
            e.employee_id,
            CONCAT_WS(' ', e.first_name, e.middle_name, e.last_name) AS full_name,
            e.job_title,
            d.name AS department_name,
            e.salary,
            a.address_text,
            t.name AS town,
            COALESCE(
                GROUP_CONCAT(DISTINCT p.name ORDER BY p.name SEPARATOR ', '),
                ''
            ) AS projects_text
        FROM employees e
        JOIN departments d ON e.department_id = d.department_id
        JOIN addresses a ON e.address_id = a.address_id
        JOIN towns t ON a.town_id = t.town_id
        LEFT JOIN employees_projects ep ON e.employee_id = ep.employee_id
        LEFT JOIN projects p ON ep.project_id = p.project_id
        GROUP BY 
            e.employee_id,
            e.first_name,
            e.middle_name,
            e.last_name,
            e.job_title,
            d.name,
            e.salary,
            a.address_text,
            t.name
        ORDER BY e.employee_id
    ");

    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
    echo json_encode($rows);
}

function handlePost(PDO $pdo): void
{
    $data = getJsonInput();

    validateEmployeeData($data);

    $stmt = $pdo->prepare("
        INSERT INTO employees (
            first_name,
            middle_name,
            last_name,
            job_title,
            department_id,
            salary,
            address_id
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)
    ");

    $stmt->execute([
        $data["first_name"],
        $data["middle_name"] ?? null,
        $data["last_name"],
        $data["job_title"],
        (int)$data["department_id"],
        (float)$data["salary"],
        (int)$data["address_id"]
    ]);

    $employeeId = (int)$pdo->lastInsertId();

    syncEmployeeProjects($pdo, $employeeId, $data["project_ids"] ?? []);

    echo json_encode([
        "status" => "created",
        "employee_id" => $employeeId
    ]);
}

function handlePut(PDO $pdo): void
{
    if (!isset($_GET["id"])) {
        http_response_code(400);
        echo json_encode(["error" => "Missing employee id"]);
        return;
    }

    $id = (int)$_GET["id"];
    $data = getJsonInput();

    validateEmployeeData($data);

    $stmt = $pdo->prepare("
        UPDATE employees
        SET
            first_name = ?,
            middle_name = ?,
            last_name = ?,
            job_title = ?,
            department_id = ?,
            salary = ?,
            address_id = ?
        WHERE employee_id = ?
    ");

    $stmt->execute([
        $data["first_name"],
        $data["middle_name"] ?? null,
        $data["last_name"],
        $data["job_title"],
        (int)$data["department_id"],
        (float)$data["salary"],
        (int)$data["address_id"],
        $id
    ]);

    syncEmployeeProjects($pdo, $id, $data["project_ids"] ?? []);

    echo json_encode([
        "status" => "updated"
    ]);
}

function handleDelete(PDO $pdo): void
{
    if (!isset($_GET["id"])) {
        http_response_code(400);
        echo json_encode(["error" => "Missing employee id"]);
        return;
    }

    $id = (int)$_GET["id"];

    $deleteProjects = $pdo->prepare("
        DELETE FROM employees_projects
        WHERE employee_id = ?
    ");
    $deleteProjects->execute([$id]);

    $deleteEmployee = $pdo->prepare("
        DELETE FROM employees
        WHERE employee_id = ?
    ");
    $deleteEmployee->execute([$id]);

    echo json_encode([
        "status" => "deleted"
    ]);
}

function syncEmployeeProjects(PDO $pdo, int $employeeId, array $projectIds): void
{
    $deleteStmt = $pdo->prepare("
        DELETE FROM employees_projects
        WHERE employee_id = ?
    ");
    $deleteStmt->execute([$employeeId]);

    if (empty($projectIds)) {
        return;
    }

    $insertStmt = $pdo->prepare("
        INSERT INTO employees_projects (employee_id, project_id)
        VALUES (?, ?)
    ");

    foreach ($projectIds as $projectId) {
        $projectId = (int)$projectId;
        if ($projectId > 0) {
            $insertStmt->execute([$employeeId, $projectId]);
        }
    }
}

function getJsonInput(): array
{
    $raw = file_get_contents("php://input");
    $data = json_decode($raw, true);

    if (!is_array($data)) {
        http_response_code(400);
        echo json_encode(["error" => "Invalid JSON"]);
        exit;
    }

    return $data;
}

function validateEmployeeData(array $data): void
{
    $required = ["first_name", "last_name", "job_title", "department_id", "salary", "address_id"];

    foreach ($required as $field) {
        if (!isset($data[$field]) || $data[$field] === "") {
            http_response_code(400);
            echo json_encode(["error" => "Missing field: " . $field]);
            exit;
        }
    }
}