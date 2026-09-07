<?php
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/helpers.php';

require_login();
$pdo = db();

$selectedPlant = clean_string($_GET['plant'] ?? 'all');
$selectedYear = (int)($_GET['year'] ?? date('Y'));

if ($selectedYear < 2000 || $selectedYear > 2100) {
    $selectedYear = (int)date('Y');
}

/*
  Do not force dashboard ideas by year.
  But targets still need a year, so we use the latest submitted idea year.
*/
$stmt = $pdo->query("
    SELECT COALESCE(MAX(idea_year), YEAR(CURDATE()))
    FROM ideas
");
$targetYear = (int)$stmt->fetchColumn();
$selectedPlant = clean_string($_GET['plant'] ?? 'all');

$stmtPlants = $pdo->query("
    SELECT plant_code
    FROM plants
    WHERE is_active = 1
      AND plant_code IS NOT NULL
      AND TRIM(plant_code) <> ''
    ORDER BY plant_code ASC
");

$plantsList = $stmtPlants->fetchAll(PDO::FETCH_COLUMN);
$departmentsList = ['SCM', 'P&I', 'QM', 'PROD', 'Maintenance', 'HSEE', 'Financial Management & IT', 'HR','Communication'];

$months = [
    1 => ['key' => 'jan', 'name' => 'January'],
    2 => ['key' => 'feb', 'name' => 'February'],
    3 => ['key' => 'mar', 'name' => 'March'],
    4 => ['key' => 'apr', 'name' => 'April'],
    5 => ['key' => 'may', 'name' => 'May'],
    6 => ['key' => 'jun', 'name' => 'June'],
    7 => ['key' => 'jul', 'name' => 'July'],
    8 => ['key' => 'aug', 'name' => 'August'],
    9 => ['key' => 'sep', 'name' => 'September'],
    10 => ['key' => 'oct', 'name' => 'October'],
    11 => ['key' => 'nov', 'name' => 'November'],
    12 => ['key' => 'dec', 'name' => 'December'],
];

$prodDepartments = "('PROD','PRODUCTION','MAINTENANCE')";

$plantSavingExpr = "
CASE 
  WHEN UPPER(TRIM(department)) IN $prodDepartments 
  THEN COALESCE(final_saving_amount, 0)
  ELSE COALESCE(final_saving_amount, 0) * 0.5
END
";

$departmentSavingExpr = "
CASE
    WHEN UPPER(TRIM(department)) IN $prodDepartments
    THEN 0
    ELSE COALESCE(final_saving_amount, 0) * 0.5
END
";

$plantWhere = '';
$plantParams = [];

if ($selectedPlant !== '' && $selectedPlant !== 'all') {
    $plantWhere = ' AND plant = ? ';
    $plantParams[] = $selectedPlant;
}

/*
  Country dashboard:
  - Achieved saving uses full saving amount.
  Plant / segment dashboard:
  - Uses plant allocation rule.
*/
$monthly = [];


$chartTargetYear = $selectedYear;

if ($selectedPlant !== '' && $selectedPlant !== 'all') {
    // Plant selected: target = sum of real segment targets for that plant
    $stmtTarget = $pdo->prepare("
        SELECT
            COALESCE(SUM(target_year_value), 0) AS yearly_target,
            COALESCE(SUM(stretch_year_value), 0) AS yearly_stretch
        FROM dashboard_targets
        WHERE target_year = ?
          AND target_type = 'segment'
          AND plant = ?
    ");
    $stmtTarget->execute([$targetYear, $selectedPlant]);
} else {
    // Country view: target = sum of all plant segment targets
    $stmtTarget = $pdo->prepare("
        SELECT
            COALESCE(SUM(target_year_value), 0) AS yearly_target,
            COALESCE(SUM(stretch_year_value), 0) AS yearly_stretch
        FROM dashboard_targets
        WHERE target_year = ?
          AND target_type = 'segment'
    ");
    $stmtTarget->execute([$targetYear]);
}

$targetRow = $stmtTarget->fetch();

$monthlyTarget = ((float)($targetRow['yearly_target'] ?? 0)) / 12;
$monthlyStretch = ((float)($targetRow['yearly_stretch'] ?? 0)) / 12;

/* Dashboard targets for selected year */
if ($selectedPlant !== '' && $selectedPlant !== 'all') {
    $stmtTarget = $pdo->prepare("
        SELECT
            COALESCE(SUM(target_year_value), 0) AS yearly_target,
            COALESCE(SUM(stretch_year_value), 0) AS yearly_stretch
        FROM dashboard_targets
        WHERE target_year = ?
          AND target_type = 'segment'
          AND plant = ?
    ");

    $stmtTarget->execute([$selectedYear, $selectedPlant]);
} else {
    $stmtTarget = $pdo->prepare("
        SELECT
            COALESCE(SUM(target_year_value), 0) AS yearly_target,
            COALESCE(SUM(stretch_year_value), 0) AS yearly_stretch
        FROM dashboard_targets
        WHERE target_year = ?
          AND target_type = 'segment'
    ");

    $stmtTarget->execute([$selectedYear]);
}

$targetRow = $stmtTarget->fetch();

$monthlyTarget = ((float)($targetRow['yearly_target'] ?? 0)) / 12;
$monthlyStretch = ((float)($targetRow['yearly_stretch'] ?? 0)) / 12;

$targetsByMonth = [];

foreach ($months as $monthNumber => $info) {
    $targetsByMonth[(int)$monthNumber] = [
        'target_keuro' => $monthlyTarget,
        'stretch_target_keuro' => $monthlyStretch
    ];
}

$monthly = [];

foreach ($months as $monthNumber => $info) {
    if ($selectedPlant !== '' && $selectedPlant !== 'all') {
        $stmt = $pdo->prepare("
            SELECT COALESCE(SUM(a.saving_amount_euro), 0) AS amount
            FROM idea_saving_allocations a
            INNER JOIN ideas i ON i.id = a.idea_id
            WHERE i.month = ?
              AND i.idea_year = ?
              AND a.plant = ?
        ");

        $stmt->execute([
            $info['name'],
            $selectedYear,
            $selectedPlant
        ]);
    } else {
        $stmt = $pdo->prepare("
            SELECT COALESCE(SUM(a.saving_amount_euro), 0) AS amount
            FROM idea_saving_allocations a
            INNER JOIN ideas i ON i.id = a.idea_id
            WHERE i.month = ?
              AND i.idea_year = ?
        ");

        $stmt->execute([
            $info['name'],
            $selectedYear
        ]);
    }

    $achieved = (float)$stmt->fetchColumn();

    $monthly[] = [
        'month_number' => (int)$monthNumber,
        'key' => $info['key'],
        'month' => $info['name'],
        'achieved' => $achieved,
        'target' => $targetsByMonth[(int)$monthNumber]['target_keuro'] ?? 0,
        'stretch_target' => $targetsByMonth[(int)$monthNumber]['stretch_target_keuro'] ?? 0
    ];
}

$summarySql = "
    SELECT
        COUNT(DISTINCT i.id) AS total,
        COUNT(DISTINCT CASE WHEN i.status = 'Closed' THEN i.id END) AS closed_count,
        COALESCE(SUM(a.saving_amount_euro), 0) AS total_saving
    FROM ideas i
    LEFT JOIN idea_saving_allocations a ON a.idea_id = i.id
    WHERE i.idea_year = ?
";

$summaryParams = [$selectedYear];

if ($selectedPlant !== '' && $selectedPlant !== 'all') {
    $summarySql .= " AND i.plant = ?";
    $summaryParams[] = $selectedPlant;
}

$stmt = $pdo->prepare($summarySql);
$stmt->execute($summaryParams);
$summary = $stmt->fetch();

$stmt = $pdo->prepare("
    SELECT
        a.plant,
        COALESCE(SUM(a.saving_amount_euro), 0) AS achieved_ytd,
        COUNT(DISTINCT a.idea_id) AS ideas_count
    FROM idea_saving_allocations a
    INNER JOIN ideas i ON i.id = a.idea_id
    WHERE i.idea_year = ?
      AND a.allocation_type = 'plant'
    GROUP BY a.plant
    ORDER BY achieved_ytd DESC, a.plant ASC
");

$stmt->execute([$selectedYear]);
$plants = $stmt->fetchAll();

$segments = [];
if ($selectedPlant !== '' && $selectedPlant !== 'all') {
    $stmt = $pdo->prepare("
    SELECT 
      COALESCE(NULLIF(i.segment, ''), 'Not specified') AS segment,
      COALESCE(SUM(a.saving_amount_euro), 0) AS achieved_ytd,
      COUNT(DISTINCT a.idea_id) AS ideas_count
    FROM idea_saving_allocations a
    INNER JOIN ideas i ON i.id = a.idea_id
    WHERE a.plant = ?
      AND i.idea_year = ?
      AND a.allocation_type = 'plant'
    GROUP BY COALESCE(NULLIF(i.segment, ''), 'Not specified')
    ORDER BY achieved_ytd DESC, segment ASC
   ");
    $stmt->execute([$selectedPlant, $selectedYear]);
    $segments = $stmt->fetchAll();
}

if ($selectedPlant !== '' && $selectedPlant !== 'all') {
    $stmt = $pdo->prepare("
        SELECT 
          COALESCE(NULLIF(a.department, ''), 'Not specified') AS department,
          COALESCE(SUM(a.saving_amount_euro), 0) AS achieved_ytd,
          COUNT(DISTINCT a.idea_id) AS ideas_count
        FROM idea_saving_allocations a
        INNER JOIN ideas i ON i.id = a.idea_id
        WHERE a.allocation_type = 'department'
          AND a.plant = ?
          AND i.idea_year = ?
        GROUP BY COALESCE(NULLIF(a.department, ''), 'Not specified')
        ORDER BY achieved_ytd DESC, department ASC
    ");
    $stmt->execute([$selectedPlant, $selectedYear]);
} else {
    $stmt = $pdo->prepare("
        SELECT 
          COALESCE(NULLIF(a.department, ''), 'Not specified') AS department,
          COALESCE(SUM(a.saving_amount_euro), 0) AS achieved_ytd,
          COUNT(DISTINCT a.idea_id) AS ideas_count
        FROM idea_saving_allocations a
        INNER JOIN ideas i ON i.id = a.idea_id
        WHERE a.allocation_type = 'department'
          AND i.idea_year = ?
        GROUP BY COALESCE(NULLIF(a.department, ''), 'Not specified')
        ORDER BY achieved_ytd DESC, department ASC
    ");
    $stmt->execute([$selectedYear]);
}

$departments = $stmt->fetchAll();
/* Add yearly targets to plant and segment rows for the chart */
$stmtChartTargetYear = $pdo->query("
    SELECT COALESCE(MAX(target_year), YEAR(CURDATE()))
    FROM dashboard_targets
");
$chartTargetYear = $selectedYear;

$stmtChartTargets = $pdo->prepare("
    SELECT
        plant,
        target_type,
        target_name,
        COALESCE(SUM(target_year_value), 0) AS target_ytd,
        COALESCE(SUM(stretch_year_value), 0) AS stretch_target_ytd
    FROM dashboard_targets
    WHERE target_year = ?
      AND target_type = 'segment'
    GROUP BY plant, target_type, target_name
");
$stmtChartTargets->execute([$chartTargetYear]);
$chartTargets = $stmtChartTargets->fetchAll();

$plantTargetMap = [];
$segmentTargetMap = [];

foreach ($chartTargets as $target) {
    $plantName = $target['plant'];
    $segmentName = $target['target_name'];

    if (!isset($plantTargetMap[$plantName])) {
        $plantTargetMap[$plantName] = [
            'target_ytd' => 0,
            'stretch_target_ytd' => 0
        ];
    }

    $plantTargetMap[$plantName]['target_ytd'] += (float)$target['target_ytd'];
    $plantTargetMap[$plantName]['stretch_target_ytd'] += (float)$target['stretch_target_ytd'];

    if (!isset($segmentTargetMap[$plantName])) {
        $segmentTargetMap[$plantName] = [];
    }

    $segmentTargetMap[$plantName][$segmentName] = [
        'target_ytd' => (float)$target['target_ytd'],
        'stretch_target_ytd' => (float)$target['stretch_target_ytd']
    ];
}

foreach ($plants as &$plantRow) {
    $plantName = $plantRow['plant'] ?? '';

    $plantRow['target_ytd'] = $plantTargetMap[$plantName]['target_ytd'] ?? 0;
    $plantRow['stretch_target_ytd'] = $plantTargetMap[$plantName]['stretch_target_ytd'] ?? 0;
}
unset($plantRow);

foreach ($segments as &$segmentRow) {
    $segmentName = $segmentRow['segment'] ?? '';

    $segmentRow['target_ytd'] = $segmentTargetMap[$selectedPlant][$segmentName]['target_ytd'] ?? 0;
    $segmentRow['stretch_target_ytd'] = $segmentTargetMap[$selectedPlant][$segmentName]['stretch_target_ytd'] ?? 0;
}
unset($segmentRow);
/* Add segments that have targets but no saving yet */
if ($selectedPlant !== '' && $selectedPlant !== 'all' && isset($segmentTargetMap[$selectedPlant])) {
    $existingSegments = [];

    foreach ($segments as $segmentRow) {
        $existingSegments[$segmentRow['segment'] ?? ''] = true;
    }

    foreach ($segmentTargetMap[$selectedPlant] as $segmentName => $targetValues) {
        if (!isset($existingSegments[$segmentName])) {
            $segments[] = [
                'segment' => $segmentName,
                'achieved_ytd' => 0,
                'ideas_count' => 0,
                'target_ytd' => $targetValues['target_ytd'] ?? 0,
                'stretch_target_ytd' => $targetValues['stretch_target_ytd'] ?? 0
            ];
        }
    }
}

usort($plants, function ($a, $b) {
    return ((float)$b['target_ytd']) <=> ((float)$a['target_ytd']);
});

usort($segments, function ($a, $b) {
    return ((float)$b['target_ytd']) <=> ((float)$a['target_ytd']);
});

/* Add yearly department targets for department chart */
$stmtDeptTargetYear = $pdo->query("
    SELECT COALESCE(MAX(target_year), YEAR(CURDATE()))
    FROM dashboard_targets
");
$deptTargetYear = $selectedYear;

$deptTargetSql = "
    SELECT
        target_name,
        COALESCE(SUM(target_year_value), 0) AS target_ytd,
        COALESCE(SUM(stretch_year_value), 0) AS stretch_target_ytd
    FROM dashboard_targets
    WHERE target_year = ?
      AND target_type = 'department'
";

$deptTargetParams = [$deptTargetYear];

if ($selectedPlant !== '' && $selectedPlant !== 'all') {
    $deptTargetSql .= " AND plant = ?";
    $deptTargetParams[] = $selectedPlant;
}

$deptTargetSql .= "
    GROUP BY target_name
";

$stmtDeptTargets = $pdo->prepare($deptTargetSql);
$stmtDeptTargets->execute($deptTargetParams);
$deptTargetRows = $stmtDeptTargets->fetchAll();

$departmentTargetMap = [];

foreach ($deptTargetRows as $target) {
    $name = trim((string)$target['target_name']);

    $departmentTargetMap[$name] = [
        'target_ytd' => (float)$target['target_ytd'],
        'stretch_target_ytd' => (float)$target['stretch_target_ytd']
    ];
}

foreach ($departments as &$departmentRow) {
    $name = trim((string)($departmentRow['department'] ?? ''));

    $departmentRow['target_ytd'] = $departmentTargetMap[$name]['target_ytd'] ?? 0;
    $departmentRow['stretch_target_ytd'] = $departmentTargetMap[$name]['stretch_target_ytd'] ?? 0;
}
unset($departmentRow);

/* Add departments that have targets but no saving yet */
$existingDepartments = [];

foreach ($departments as $departmentRow) {
    $existingDepartments[$departmentRow['department'] ?? ''] = true;
}

foreach ($departmentTargetMap as $departmentName => $targetValues) {
    if (!isset($existingDepartments[$departmentName])) {
        $departments[] = [
            'department' => $departmentName,
            'achieved_ytd' => 0,
            'ideas_count' => 0,
            'target_ytd' => $targetValues['target_ytd'] ?? 0,
            'stretch_target_ytd' => $targetValues['stretch_target_ytd'] ?? 0
        ];
    }
}

usort($departments, function ($a, $b) {
    return ((float)$b['target_ytd']) <=> ((float)$a['target_ytd']);
});

json_response([
    'success' => true,
    'year' => $selectedYear,
    'selectedPlant' => $selectedPlant,
    'plantsList' => $plantsList,
    'departmentsList' => $departmentsList,
    'summary' => $summary,
    'monthly' => $monthly,
    'plants' => $plants,
    'segments' => $segments,
    'departments' => $departments,
]);