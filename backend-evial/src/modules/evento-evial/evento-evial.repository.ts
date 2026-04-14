import { Injectable } from '@nestjs/common';
import { OracleService } from '../../database/oracle/oracle.service';

@Injectable()
export class EventoEvialRepository {
  constructor(private readonly oracleService: OracleService) {}

  async obtenerResumen(evento: number) {
    const sql = `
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
    `;

    const rows = await this.oracleService.query(sql, { evento });
    return rows[0] || null;
  }

async obtenerDetalle(evento: number) {
  const sql = `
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
          AND a.FECHA < DATE '2026-05-01'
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
  `;

  return this.oracleService.query(sql, { evento });
}


}