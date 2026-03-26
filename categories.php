<?php

require_once "database.php";

header("Content-Type: application/json; charset=utf-8");

try {
    $departments = $pdo->query("
        SELECT department_id, name
        FROM departments
        ORDER BY name
    ")->fetchAll(PDO::FETCH_ASSOC);

    $towns = $pdo->query("
        SELECT town_id, name
        FROM towns
        ORDER BY name
    ")->fetchAll(PDO::FETCH_ASSOC);

    $addresses = $pdo->query("
        SELECT a.address_id, a.address_text, t.name AS town_name
        FROM addresses a
        JOIN towns t ON a.town_id = t.town_id
        ORDER BY a.address_text
    ")->fetchAll(PDO::FETCH_ASSOC);

    $projects = $pdo->query("
        SELECT project_id, name
        FROM projects
        ORDER BY name
    ")->fetchAll(PDO::FETCH_ASSOC);

    $salary = $pdo->query("
        SELECT 
            COALESCE(MIN(salary), 0) AS min_salary,
            COALESCE(MAX(salary), 0) AS max_salary
        FROM employees
    ")->fetch(PDO::FETCH_ASSOC);

    echo json_encode([
        "departments" => $departments,
        "towns" => $towns,
        "addresses" => $addresses,
        "projects" => $projects,
        "salary" => $salary
    ]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        "error" => $e->getMessage()
    ]);
}