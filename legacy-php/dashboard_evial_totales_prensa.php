<?php
ini_set('display_errors', 1);
error_reporting(E_ALL);
date_default_timezone_set('America/Guatemala');

/* ==========================
   CONEXIÓN ORACLE
========================== */
$user     = "GZAMORA";
$password = "andrea98";
$server   = "(DESCRIPTION=
              (ADDRESS=(PROTOCOL=TCP)(HOST=MUNISCAN.MUNI)(PORT=1521))
              (CONNECT_DATA=(SERVER=dedicated)(SERVICE_NAME=MUNI))
            )";

$conn = oci_connect($user, $password, $server, 'AL32UTF8');

if (!$conn) {
    $e = oci_error();
    die("Error de conexión Oracle: " . $e['message']);
}

/* ==========================
   PARÁMETRO EVENTO
========================== */
$evento   = isset($_GET['evento']) ? trim($_GET['evento']) : '';
$exportar = isset($_GET['exportar']) ? trim($_GET['exportar']) : '';

if ($evento !== '' && !ctype_digit($evento)) {
    die("El parámetro evento debe ser numérico.");
}

/* ==========================
   VARIABLES
========================== */
$resumen = array(
    'TOTAL_INSCRITOS'         => 0,
    'GANARON'                 => 0,
    'NO_GANARON'              => 0,
    'PERSONAS_CON_REMISIONES' => 0,
    'TOTAL_REMISIONES'        => 0,
    'REMISIONES_PAGADAS'      => 0,
    'REMISIONES_NO_PAGADAS'   => 0,
    'MONTO_EXONERADO'         => 0
);

$detalle = array();

/* ==========================
   CONSULTAS
========================== */
if ($evento !== '') {

    /* --------------------------------
       RESUMEN GENERAL
    --------------------------------- */
    $sqlResumen = "
    WITH inscritos AS (
        SELECT
            i.EVENTO,
            i.PERSONA,
            i.ASISTENCIA,
            p.NOMBRES,
            p.APELLIDOS,
            p.DPI,
            p.TELEFONO,
            p.TIPO_PLACA,
            p.PLACA
        FROM TB_INSCRIPCION_EVENTO_EVIAL i
        JOIN TB_PERSONAS_EVIAL p
          ON p.PERSONA = i.PERSONA
        WHERE i.EVENTO = :evento
    ),
    vehiculos_evt AS (
        SELECT
            ins.PERSONA,
            v.TIPO_VEHICULO,
            v.VEHICULO
        FROM inscritos ins
        LEFT JOIN EMT_VEHICULOS v
          ON TRIM(v.VEHI_TIPO_PLACA) = TRIM(ins.TIPO_PLACA)
         AND TRIM(v.PLACA) = TRIM(ins.PLACA)
    ),
    remisiones_base AS (
        SELECT
            ve.PERSONA,
            r.CIUDAD,
            r.SERIE,
            r.REMISION,
            r.STATUS,
            r.ESTATUS_TIPPAGO
        FROM vehiculos_evt ve
        LEFT JOIN EMT_REMISIONES r
          ON r.TIPO_VEHICULO = ve.TIPO_VEHICULO
         AND r.VEHICULO = ve.VEHICULO
        WHERE r.REMISION IS NOT NULL
    ),
    pagos_remision AS (
        SELECT
            c.SERIE,
            c.REMISION,
            SUM(b.VALOR) AS MONTO_PAGADO
        FROM TB_DOCUMENTOS_EMT a
        JOIN TB_DETALLE_DOCUMENTOS_EMT b
          ON a.TIPO_FACTURA = b.TIPO_FACTURA
         AND a.SERIE        = b.SERIE
         AND a.DOCUMENTO    = b.DOCUMENTO
        JOIN EMT_REMISIONES c
          ON b.SERIE_REMISION  = c.SERIE
         AND b.NUMERO_REMISION = c.REMISION
        WHERE a.ESTATUS = 'P'
          AND a.FECHA >= DATE '2025-04-24'
          AND a.FECHA <  DATE '2026-05-01'
          AND c.STATUS = 'N'
          AND c.ESTATUS_TIPPAGO IS NOT NULL
          AND b.SERIE_REMISION IS NOT NULL
          AND b.NUMERO_REMISION IS NOT NULL
          AND (b.TIPO_COBRO, b.COBRO, b.CUENTA_COBRO) IN (
              (2,21,1),(2,24,1),(2,6,1),(2,20,1),
              (17,2,1),(17,1,1),(17,15,1),(17,20,2)
          )
        GROUP BY c.SERIE, c.REMISION
    ),
    remisiones_evt AS (
        SELECT
            rb.PERSONA,
            COUNT(*) AS TOTAL_REMISIONES,
            SUM(CASE
                    WHEN rb.STATUS = 'N'
                     AND rb.ESTATUS_TIPPAGO IS NOT NULL
                    THEN 1 ELSE 0
                END) AS REMISIONES_PAGADAS,
            SUM(CASE
                    WHEN NOT (rb.STATUS = 'N' AND rb.ESTATUS_TIPPAGO IS NOT NULL)
                     AND NVL(rb.STATUS,'X') <> 'A'
                    THEN 1 ELSE 0
                END) AS REMISIONES_NO_PAGADAS,
            SUM(CASE
                    WHEN rb.STATUS = 'N'
                     AND rb.ESTATUS_TIPPAGO IS NOT NULL
                    THEN NVL(pr.MONTO_PAGADO,0)
                    ELSE 0
                END) AS MONTO_PAGADO
        FROM remisiones_base rb
        LEFT JOIN pagos_remision pr
          ON pr.SERIE = rb.SERIE
         AND pr.REMISION = rb.REMISION
        GROUP BY rb.PERSONA
    )
    SELECT
        COUNT(*) AS TOTAL_INSCRITOS,
        SUM(CASE WHEN i.ASISTENCIA IS NOT NULL THEN 1 ELSE 0 END) AS GANARON,
        SUM(CASE WHEN i.ASISTENCIA IS NULL THEN 1 ELSE 0 END) AS NO_GANARON,
        SUM(CASE WHEN NVL(r.TOTAL_REMISIONES,0) > 0 THEN 1 ELSE 0 END) AS PERSONAS_CON_REMISIONES,
        NVL(SUM(NVL(r.TOTAL_REMISIONES,0)),0) AS TOTAL_REMISIONES,
        NVL(SUM(NVL(r.REMISIONES_PAGADAS,0)),0) AS REMISIONES_PAGADAS,
        NVL(SUM(NVL(r.REMISIONES_NO_PAGADAS,0)),0) AS REMISIONES_NO_PAGADAS,
        ROUND(NVL(SUM(NVL(r.MONTO_PAGADO,0) * 1.5),0),2) AS MONTO_EXONERADO
    FROM inscritos i
    LEFT JOIN remisiones_evt r
      ON r.PERSONA = i.PERSONA
    ";

    $stResumen = oci_parse($conn, $sqlResumen);
    oci_bind_by_name($stResumen, ":evento", $evento);

    if (!oci_execute($stResumen)) {
        $e = oci_error($stResumen);
        die("Error en resumen: " . $e['message']);
    }

    $rowResumen = oci_fetch_assoc($stResumen);
    if ($rowResumen) {
        $resumen = $rowResumen;
    }

    /* --------------------------------
       DETALLE POR PERSONA
    --------------------------------- */
    $sqlDetalle = "
    WITH inscritos AS (
        SELECT
            i.EVENTO,
            i.PERSONA,
            i.ASISTENCIA,
            p.NOMBRES,
            p.APELLIDOS,
            p.DPI,
            p.TELEFONO,
            p.TIPO_PLACA,
            p.PLACA
        FROM TB_INSCRIPCION_EVENTO_EVIAL i
        JOIN TB_PERSONAS_EVIAL p
          ON p.PERSONA = i.PERSONA
        WHERE i.EVENTO = :evento
    ),
    vehiculos_evt AS (
        SELECT
            ins.PERSONA,
            v.TIPO_VEHICULO,
            v.VEHICULO
        FROM inscritos ins
        LEFT JOIN EMT_VEHICULOS v
          ON TRIM(v.VEHI_TIPO_PLACA) = TRIM(ins.TIPO_PLACA)
         AND TRIM(v.PLACA) = TRIM(ins.PLACA)
    ),
    remisiones_base AS (
        SELECT
            ve.PERSONA,
            r.CIUDAD,
            r.SERIE,
            r.REMISION,
            r.STATUS,
            r.ESTATUS_TIPPAGO
        FROM vehiculos_evt ve
        LEFT JOIN EMT_REMISIONES r
          ON r.TIPO_VEHICULO = ve.TIPO_VEHICULO
         AND r.VEHICULO = ve.VEHICULO
        WHERE r.REMISION IS NOT NULL
    ),
    pagos_remision AS (
        SELECT
            c.SERIE,
            c.REMISION,
            SUM(b.VALOR) AS MONTO_PAGADO
        FROM TB_DOCUMENTOS_EMT a
        JOIN TB_DETALLE_DOCUMENTOS_EMT b
          ON a.TIPO_FACTURA = b.TIPO_FACTURA
         AND a.SERIE        = b.SERIE
         AND a.DOCUMENTO    = b.DOCUMENTO
        JOIN EMT_REMISIONES c
          ON b.SERIE_REMISION  = c.SERIE
         AND b.NUMERO_REMISION = c.REMISION
        WHERE a.ESTATUS = 'P'
          AND a.FECHA >= DATE '2025-04-24'
          AND a.FECHA <  DATE '2026-05-01'
          AND c.STATUS = 'N'
          AND c.ESTATUS_TIPPAGO IS NOT NULL
          AND b.SERIE_REMISION IS NOT NULL
          AND b.NUMERO_REMISION IS NOT NULL
          AND (b.TIPO_COBRO, b.COBRO, b.CUENTA_COBRO) IN (
              (2,21,1),(2,24,1),(2,6,1),(2,20,1),
              (17,2,1),(17,1,1),(17,15,1),(17,20,2)
          )
        GROUP BY c.SERIE, c.REMISION
    ),
    remisiones_evt AS (
        SELECT
            rb.PERSONA,
            COUNT(*) AS TOTAL_REMISIONES,
            SUM(CASE
                    WHEN rb.STATUS = 'N'
                     AND rb.ESTATUS_TIPPAGO IS NOT NULL
                    THEN 1 ELSE 0
                END) AS REMISIONES_PAGADAS,
            SUM(CASE
                    WHEN NOT (rb.STATUS = 'N' AND rb.ESTATUS_TIPPAGO IS NOT NULL)
                     AND NVL(rb.STATUS,'X') <> 'A'
                    THEN 1 ELSE 0
                END) AS REMISIONES_NO_PAGADAS,
            SUM(CASE
                    WHEN rb.STATUS = 'N'
                     AND rb.ESTATUS_TIPPAGO IS NOT NULL
                    THEN NVL(pr.MONTO_PAGADO,0)
                    ELSE 0
                END) AS MONTO_PAGADO
        FROM remisiones_base rb
        LEFT JOIN pagos_remision pr
          ON pr.SERIE = rb.SERIE
         AND pr.REMISION = rb.REMISION
        GROUP BY rb.PERSONA
    )
    SELECT
        i.PERSONA,
        i.NOMBRES,
        i.APELLIDOS,
        i.DPI,
        i.TELEFONO,
        i.TIPO_PLACA,
        i.PLACA,
        CASE WHEN i.ASISTENCIA IS NOT NULL THEN 'GANO' ELSE 'NO GANO' END AS RESULTADO_CURSO,
        NVL(r.TOTAL_REMISIONES,0) AS TOTAL_REMISIONES,
        NVL(r.REMISIONES_PAGADAS,0) AS REMISIONES_PAGADAS,
        NVL(r.REMISIONES_NO_PAGADAS,0) AS REMISIONES_NO_PAGADAS,
        ROUND(NVL(r.MONTO_PAGADO,0) * 1.5, 2) AS MONTO_EXONERADO
    FROM inscritos i
    LEFT JOIN remisiones_evt r
      ON r.PERSONA = i.PERSONA
    ORDER BY i.APELLIDOS, i.NOMBRES
    ";

    $stDetalle = oci_parse($conn, $sqlDetalle);
    oci_bind_by_name($stDetalle, ":evento", $evento);

    if (!oci_execute($stDetalle)) {
        $e = oci_error($stDetalle);
        die("Error en detalle: " . $e['message']);
    }

    while ($row = oci_fetch_assoc($stDetalle)) {
        $detalle[] = $row;
    }

    if ($exportar === 'S') {
        header("Content-Type: application/vnd.ms-excel; charset=UTF-8");
        header("Content-Disposition: attachment; filename=evento_evial_" . $evento . "_" . date('Ymd_His') . ".xls");
        header("Pragma: no-cache");
        header("Expires: 0");

        echo "<meta charset='UTF-8'>";
        echo "<table border='1'>";

        echo "<tr style='background:#003366;color:#ffffff;font-weight:bold;'>
                <th>Persona</th>
                <th>Nombres</th>
                <th>Apellidos</th>
                <th>DPI</th>
                <th>Teléfono</th>
                <th>Tipo Placa</th>
                <th>Placa</th>
                <th>Resultado Curso</th>
                <th>Total Remisiones</th>
                <th>Remisiones Pagadas</th>
                <th>Remisiones No Pagadas</th>
                <th>Monto Exonerado por Acuerdo de Exoneración</th>
              </tr>";

        foreach ($detalle as $r) {
            echo "<tr>";
            echo "<td>" . htmlspecialchars($r['PERSONA']) . "</td>";
            echo "<td>" . htmlspecialchars($r['NOMBRES']) . "</td>";
            echo "<td>" . htmlspecialchars($r['APELLIDOS']) . "</td>";
            echo "<td>" . htmlspecialchars($r['DPI']) . "</td>";
            echo "<td>" . htmlspecialchars($r['TELEFONO']) . "</td>";
            echo "<td>" . htmlspecialchars($r['TIPO_PLACA']) . "</td>";
            echo "<td>" . htmlspecialchars($r['PLACA']) . "</td>";
            echo "<td>" . htmlspecialchars($r['RESULTADO_CURSO']) . "</td>";
            echo "<td>" . htmlspecialchars($r['TOTAL_REMISIONES']) . "</td>";
            echo "<td>" . htmlspecialchars($r['REMISIONES_PAGADAS']) . "</td>";
            echo "<td>" . htmlspecialchars($r['REMISIONES_NO_PAGADAS']) . "</td>";
            echo "<td>" . number_format($r['MONTO_EXONERADO'], 2) . "</td>";
            echo "</tr>";
        }

        echo "</table>";
        oci_free_statement($stResumen);
        oci_free_statement($stDetalle);
        oci_close($conn);
        exit;
    }

    oci_free_statement($stResumen);
    oci_free_statement($stDetalle);
}

oci_close($conn);

/* ==========================
   DATOS PARA GRÁFICAS
========================== */
$labelsCurso = array('Ganaron', 'No ganaron');
$dataCurso = array(
    (int)$resumen['GANARON'],
    (int)$resumen['NO_GANARON']
);

$labelsRemisiones = array('Pagadas', 'No pagadas');

$totalRemisionesGrafica = (int)$resumen['REMISIONES_PAGADAS'] + (int)$resumen['REMISIONES_NO_PAGADAS'];

if ($totalRemisionesGrafica > 0) {
    $porcentajePagadas = round(((int)$resumen['REMISIONES_PAGADAS'] / $totalRemisionesGrafica) * 100, 2);
    $porcentajeNoPagadas = round(((int)$resumen['REMISIONES_NO_PAGADAS'] / $totalRemisionesGrafica) * 100, 2);
} else {
    $porcentajePagadas = 0;
    $porcentajeNoPagadas = 0;
}

$dataRemisiones = array(
    $porcentajePagadas,
    $porcentajeNoPagadas
);
?>
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Dashboard Evento EVIAL</title>
<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
<script src="https://cdn.jsdelivr.net/npm/chartjs-plugin-datalabels@2"></script>
<style>
body{
    font-family: Arial, sans-serif;
    margin:0;
    background:#f4f6f9;
    color:#222;
}
.header{
    background:#003366;
    color:#fff;
    padding:20px;
    text-align:center;
}
.container{
    width:95%;
    max-width:1500px;
    margin:20px auto;
}
.card{
    background:#fff;
    border-radius:8px;
    box-shadow:0 2px 8px rgba(0,0,0,.12);
    padding:20px;
    margin-bottom:20px;
}
.filtros .row{
    display:flex;
    gap:15px;
    flex-wrap:wrap;
    align-items:end;
}
.filtros .col{
    min-width:220px;
}
label{
    display:block;
    font-weight:bold;
    color:#003366;
    margin-bottom:6px;
}
input[type="number"]{
    width:100%;
    padding:8px;
    border:1px solid #ccc;
    border-radius:4px;
    box-sizing:border-box;
}
button, .btn{
    background:#003366;
    color:#fff;
    border:none;
    padding:10px 16px;
    border-radius:4px;
    cursor:pointer;
    text-decoration:none;
    display:inline-block;
}
button:hover, .btn:hover{
    background:#00509e;
}
.kpis{
    display:flex;
    gap:15px;
    flex-wrap:wrap;
    margin-bottom:20px;
}
.kpi{
    flex:1;
    min-width:180px;
    background:#fff;
    border-top:5px solid #003366;
    border-radius:8px;
    box-shadow:0 2px 8px rgba(0,0,0,.12);
    padding:18px;
    text-align:center;
}
.kpi h3{
    margin:0 0 10px 0;
    color:#003366;
    font-size:16px;
}
.kpi .valor{
    font-size:28px;
    font-weight:bold;
}
.kpi-temas{
    flex:2;
    min-width:320px;
    background:#fff;
    border-top:5px solid #c0392b;
    border-radius:8px;
    box-shadow:0 2px 8px rgba(0,0,0,.12);
    padding:18px;
}
.kpi-temas h3{
    margin:0 0 10px 0;
    color:#003366;
    font-size:16px;
    text-align:center;
}
.kpi-temas ol{
    margin:0;
    padding-left:22px;
    line-height:1.8;
    font-size:15px;
}
.chart-wrap{
    display:flex;
    gap:20px;
    flex-wrap:wrap;
}
.chart-card{
    flex:1;
    min-width:350px;
}
.chart-box{
    position:relative;
    height:340px;
}
.tabla-responsive{
    overflow-x:auto;
}
table{
    width:100%;
    border-collapse:collapse;
    font-size:13px;
}
th, td{
    border:1px solid #dcdcdc;
    padding:8px;
    text-align:center;
}
th{
    background:#003366;
    color:#fff;
}
tr:nth-child(even){
    background:#f8fafc;
}
h2{
    color:#003366;
    margin-top:0;
}
</style>
</head>
<body>

<div class="header">
    <h1>Dashboard Evento Educación Vial</h1>
</div>

<div class="container">

    <div class="card filtros">
        <form method="get">
            <div class="row">
                <div class="col">
                    <label>Evento</label>
                    <input type="number" name="evento" value="<?php echo htmlspecialchars($evento); ?>" required>
                </div>
                <div class="col">
                    <button type="submit">Consultar</button>
                    <?php if ($evento !== '') { ?>
                    <a class="btn" href="?evento=<?php echo urlencode($evento); ?>&exportar=S">Exportar Excel</a>
                    <?php } ?>
                </div>
            </div>
        </form>
    </div>

    <?php if ($evento !== '') { ?>
    <div class="kpis">
        <div class="kpi">
            <h3>Total inscritos</h3>
            <div class="valor"><?php echo number_format($resumen['TOTAL_INSCRITOS']); ?></div>
        </div>
        <div class="kpi">
            <h3>Ganaron curso</h3>
            <div class="valor"><?php echo number_format($resumen['GANARON']); ?></div>
        </div>
        <div class="kpi">
            <h3>No ganaron</h3>
            <div class="valor"><?php echo number_format($resumen['NO_GANARON']); ?></div>
        </div>
        <div class="kpi">
            <h3>Personas con remisiones</h3>
            <div class="valor"><?php echo number_format($resumen['PERSONAS_CON_REMISIONES']); ?></div>
        </div>
        <div class="kpi">
            <h3>Total remisiones</h3>
            <div class="valor"><?php echo number_format($resumen['TOTAL_REMISIONES']); ?></div>
        </div>
        <div class="kpi">
            <h3>Pagadas</h3>
            <div class="valor"><?php echo number_format($resumen['REMISIONES_PAGADAS']); ?></div>
        </div>
        <div class="kpi">
            <h3>No pagadas</h3>
            <div class="valor"><?php echo number_format($resumen['REMISIONES_NO_PAGADAS']); ?></div>
        </div>
        <div class="kpi">
            <h3>Monto exonerado por acuerdo de exoneración</h3>
            <div class="valor">Q <?php echo number_format($resumen['MONTO_EXONERADO'], 2); ?></div>
        </div>

        <div class="kpi-temas">
            <h3>Principales temas reprobados</h3>
            <ol>
                <li>Desconocimiento de señales de tránsito</li>
                <li>Desconocimiento de límites de velocidad</li>
                <li>Documentación mínima del conductor</li>
            </ol>
        </div>
    </div>

    <div class="chart-wrap">
        <div class="card chart-card">
            <h2>Resultado del curso</h2>
            <div class="chart-box">
                <canvas id="grafCurso"></canvas>
            </div>
        </div>

        <div class="card chart-card">
            <h2>Estado de remisiones (%)</h2>
            <div class="chart-box">
                <canvas id="grafRemisiones"></canvas>
            </div>
        </div>
    </div>

    <div class="card">
        <h2>Detalle de personas inscritas</h2>
        <div class="tabla-responsive">
            <table>
                <tr>
                    <th>Persona</th>
                    <th>Nombres</th>
                    <th>Apellidos</th>
                    <th>DPI</th>
                    <th>Teléfono</th>
                    <th>Tipo Placa</th>
                    <th>Placa</th>
                    <th>Resultado Curso</th>
                    <th>Total Remisiones</th>
                    <th>Pagadas</th>
                    <th>No Pagadas</th>
                    <th>Monto Exonerado por Acuerdo de Exoneración</th>
                </tr>
                <?php foreach ($detalle as $r) { ?>
                <tr>
                    <td><?php echo htmlspecialchars($r['PERSONA']); ?></td>
                    <td><?php echo htmlspecialchars($r['NOMBRES']); ?></td>
                    <td><?php echo htmlspecialchars($r['APELLIDOS']); ?></td>
                    <td><?php echo htmlspecialchars($r['DPI']); ?></td>
                    <td><?php echo htmlspecialchars($r['TELEFONO']); ?></td>
                    <td><?php echo htmlspecialchars($r['TIPO_PLACA']); ?></td>
                    <td><?php echo htmlspecialchars($r['PLACA']); ?></td>
                    <td><?php echo htmlspecialchars($r['RESULTADO_CURSO']); ?></td>
                    <td><?php echo htmlspecialchars($r['TOTAL_REMISIONES']); ?></td>
                    <td><?php echo htmlspecialchars($r['REMISIONES_PAGADAS']); ?></td>
                    <td><?php echo htmlspecialchars($r['REMISIONES_NO_PAGADAS']); ?></td>
                    <td>Q <?php echo number_format($r['MONTO_EXONERADO'], 2); ?></td>
                </tr>
                <?php } ?>
            </table>
        </div>
    </div>
    <?php } ?>

</div>

<script>
<?php if ($evento !== '') { ?>
Chart.register(ChartDataLabels);

new Chart(document.getElementById('grafCurso'), {
    type: 'doughnut',
    data: {
        labels: <?php echo json_encode($labelsCurso); ?>,
        datasets: [{
            data: <?php echo json_encode($dataCurso); ?>,
            backgroundColor: ['#28a745', '#c0392b']
        }]
    },
    options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            datalabels: {
                formatter: function() {
                    return '';
                }
            }
        }
    }
});

new Chart(document.getElementById('grafRemisiones'), {
    type: 'bar',
    data: {
        labels: <?php echo json_encode($labelsRemisiones); ?>,
        datasets: [{
            label: 'Porcentaje (%)',
            data: <?php echo json_encode($dataRemisiones); ?>,
            backgroundColor: ['#003366', '#f39c12']
        }]
    },
    options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            tooltip: {
                callbacks: {
                    label: function(context) {
                        return context.parsed.y + '%';
                    }
                }
            },
            datalabels: {
                anchor: 'end',
                align: 'top',
                color: '#003366',
                font: {
                    weight: 'bold',
                    size: 14
                },
                formatter: function(value) {
                    return value + '%';
                }
            }
        },
        scales: {
            y: {
                beginAtZero: true,
                max: 100,
                ticks: {
                    callback: function(value) {
                        return value + '%';
                    }
                }
            }
        }
    }
});
<?php } ?>
</script>

</body>
</html>