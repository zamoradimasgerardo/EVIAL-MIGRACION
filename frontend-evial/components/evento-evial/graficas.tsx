'use client';

import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
);

type GraficasProps = {
  curso: {
    labels: string[];
    data: number[];
  };
  remisiones: {
    labels: string[];
    data: number[];
  };
};

export default function GraficasEventoEvial({
  curso,
  remisiones,
}: GraficasProps) {
  const dataCurso = {
    labels: curso.labels,
    datasets: [
      {
        data: curso.data,
        backgroundColor: ['#16a34a', '#dc2626'],
        borderWidth: 1,
      },
    ],
  };

  const dataRemisiones = {
    labels: remisiones.labels,
    datasets: [
      {
        label: 'Porcentaje (%)',
        data: remisiones.data,
        backgroundColor: ['#0f172a', '#f59e0b'],
      },
    ],
  };

  return (
    <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="rounded-lg bg-white p-6 shadow-md">
        <h2 className="mb-4 text-xl font-bold text-slate-800">
          Resultado del curso
        </h2>
        <div className="mx-auto max-w-sm">
          <Doughnut
            data={dataCurso}
            options={{
              responsive: true,
              plugins: {
                legend: {
                  position: 'bottom',
                },
              },
            }}
          />
        </div>
      </div>

      <div className="rounded-lg bg-white p-6 shadow-md">
        <h2 className="mb-4 text-xl font-bold text-slate-800">
          Estado de remisiones (%)
        </h2>
        <Bar
          data={dataRemisiones}
          options={{
            responsive: true,
            scales: {
              y: {
                beginAtZero: true,
                max: 100,
                ticks: {
                  callback: (value) => `${value}%`,
                },
              },
            },
            plugins: {
              legend: {
                display: false,
              },
              tooltip: {
                callbacks: {
                  label: (context) => `${context.parsed.y}%`,
                },
              },
            },
          }}
        />
      </div>
    </div>
  );
}