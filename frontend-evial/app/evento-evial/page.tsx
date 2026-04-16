'use client';

import { useState } from 'react';
import GraficasEventoEvial from '@/components/evento-evial/graficas';

type Resumen = {
  TOTAL_INSCRITOS: number;
  GANARON: number;
  NO_GANARON: number;
  PERSONAS_CON_REMISIONES: number;
  TOTAL_REMISIONES: number;
  REMISIONES_PAGADAS: number;
  REMISIONES_NO_PAGADAS: number;
  MONTO_EXONERADO: number;
};

type Detalle = {
  PERSONA: number;
  NOMBRES: string;
  APELLIDOS: string;
  DPI: number | string;
  TELEFONO: number | string;
  TIPO_PLACA: string;
  PLACA: string;
  RESULTADO_CURSO: string;
  TOTAL_REMISIONES: number;
  REMISIONES_PAGADAS: number;
  REMISIONES_NO_PAGADAS: number;
  MONTO_EXONERADO: number;
};

type DashboardResponse = {
  resumen: Resumen;
  totalDetalle: number;
  detalle: Detalle[];
  graficas: {
    curso: {
      labels: string[];
      data: number[];
    };
    remisiones: {
      labels: string[];
      data: number[];
    };
  };
};

export default function EventoEvialPage() {
  const [evento, setEvento] = useState('');
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function consultar() {
    setError('');
    setData(null);

    if (!evento.trim()) {
      setError('Debe ingresar un número de evento.');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/evento-evial/${evento}/dashboard`,
        {
          cache: 'no-store',
        },
      );

      if (!response.ok) {
        const texto = await response.text();
        throw new Error(`Error ${response.status}: ${texto}`);
      }

      const json: DashboardResponse = await response.json();
      setData(json);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Ocurrió un error al consultar.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  function exportarExcel() {
    if (!evento.trim()) {
      setError('Debe ingresar un número de evento antes de exportar.');
      return;
    }

    window.open(
      `${process.env.NEXT_PUBLIC_API_URL}/evento-evial/${evento}/exportar`,
      '_blank',
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-6">
      <div className="mx-auto max-w-7xl">
        <div className="rounded-lg bg-slate-900 p-6 text-white shadow-md">
          <h1 className="text-3xl font-bold">Dashboard Evento Educación Vial</h1>
        </div>

        <div className="mt-6 rounded-lg bg-white p-6 shadow-md">
          <div className="flex flex-col gap-4 md:flex-row md:items-end">
            <div className="w-full md:max-w-xs">
              <label className="mb-2 block font-semibold text-slate-700">
                Evento
              </label>
              <input
                type="number"
                value={evento}
                onChange={(e) => setEvento(e.target.value)}
                className="w-full rounded border border-slate-300 px-3 py-2 outline-none focus:border-slate-500"
                placeholder="Ingrese evento"
              />
            </div>

            <div className="flex gap-3">
              <button
                onClick={consultar}
                disabled={loading}
                className="rounded bg-slate-900 px-4 py-2 text-white hover:bg-slate-700 disabled:opacity-60"
              >
                {loading ? 'Consultando...' : 'Consultar'}
              </button>

              <button
                onClick={exportarExcel}
                className="rounded bg-green-700 px-4 py-2 text-white hover:bg-green-600"
              >
                Exportar Excel
              </button>
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-red-700">
              {error}
            </div>
          )}
        </div>

        {data && (
          <>
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              <Tarjeta titulo="Total inscritos" valor={data.resumen.TOTAL_INSCRITOS} />
              <Tarjeta titulo="Ganaron curso" valor={data.resumen.GANARON} />
              <Tarjeta titulo="No ganaron" valor={data.resumen.NO_GANARON} />
              <Tarjeta
                titulo="Personas con remisiones"
                valor={data.resumen.PERSONAS_CON_REMISIONES}
              />
              <Tarjeta titulo="Total remisiones" valor={data.resumen.TOTAL_REMISIONES} />
              <Tarjeta titulo="Pagadas" valor={data.resumen.REMISIONES_PAGADAS} />
              <Tarjeta
                titulo="No pagadas"
                valor={data.resumen.REMISIONES_NO_PAGADAS}
              />
              <Tarjeta
                titulo="Monto exonerado"
                valor={`Q ${Number(data.resumen.MONTO_EXONERADO).toLocaleString('es-GT', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}`}
              />
            </div>

            <GraficasEventoEvial
              curso={data.graficas.curso}
              remisiones={data.graficas.remisiones}
            />

            <div className="mt-6 rounded-lg bg-white p-6 shadow-md">
              <h2 className="mb-4 text-xl font-bold text-slate-800">
                Detalle de personas inscritas
              </h2>
              <p className="mb-4 text-sm text-slate-600">
                Total de filas: {data.totalDetalle}
              </p>

              <div className="max-h-[650px] overflow-auto rounded border border-slate-200">
                <table className="min-w-full border-collapse text-sm">
                  <thead className="sticky top-0 z-10 bg-slate-900 text-white">
                    <tr>
                      <th className="border px-3 py-2">Persona</th>
                      <th className="border px-3 py-2">Nombres</th>
                      <th className="border px-3 py-2">Apellidos</th>
                      <th className="border px-3 py-2">DPI</th>
                      <th className="border px-3 py-2">Teléfono</th>
                      <th className="border px-3 py-2">Tipo Placa</th>
                      <th className="border px-3 py-2">Placa</th>
                      <th className="border px-3 py-2">Resultado Curso</th>
                      <th className="border px-3 py-2">Total Remisiones</th>
                      <th className="border px-3 py-2">Pagadas</th>
                      <th className="border px-3 py-2">No Pagadas</th>
                      <th className="border px-3 py-2">Monto Exonerado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.detalle.map((fila) => (
                      <tr
                        key={`${fila.PERSONA}-${fila.PLACA}`}
                        className="even:bg-slate-50"
                      >
                        <td className="border px-3 py-2 text-center">{fila.PERSONA}</td>
                        <td className="border px-3 py-2">{fila.NOMBRES}</td>
                        <td className="border px-3 py-2">{fila.APELLIDOS}</td>
                        <td className="border px-3 py-2">{fila.DPI}</td>
                        <td className="border px-3 py-2">{fila.TELEFONO}</td>
                        <td className="border px-3 py-2 text-center">{fila.TIPO_PLACA}</td>
                        <td className="border px-3 py-2 text-center">{fila.PLACA}</td>
                        <td className="border px-3 py-2 text-center">
                          <span
                            className={`rounded px-2 py-1 text-xs font-semibold ${
                              fila.RESULTADO_CURSO === 'GANO'
                                ? 'bg-green-100 text-green-700'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {fila.RESULTADO_CURSO}
                          </span>
                        </td>
                        <td className="border px-3 py-2 text-center">
                          {fila.TOTAL_REMISIONES}
                        </td>
                        <td className="border px-3 py-2 text-center">
                          {fila.REMISIONES_PAGADAS}
                        </td>
                        <td className="border px-3 py-2 text-center">
                          {fila.REMISIONES_NO_PAGADAS}
                        </td>
                        <td className="border px-3 py-2 text-right">
                          Q{' '}
                          {Number(fila.MONTO_EXONERADO).toLocaleString('es-GT', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function Tarjeta({
  titulo,
  valor,
}: {
  titulo: string;
  valor: number | string;
}) {
  return (
    <div className="rounded-lg border-t-4 border-slate-900 bg-white p-5 shadow-md">
      <h3 className="text-sm font-semibold text-slate-700">{titulo}</h3>
      <div className="mt-3 text-3xl font-bold text-slate-900">{valor}</div>
    </div>
  );
}