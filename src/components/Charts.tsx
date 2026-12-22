import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Filler,
  Legend,
  ChartOptions,
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';
import { CurrencyCode } from '../types';
import { formatCurrency } from '../utils/format';
import { RevenuePoint } from '../utils/intelligence';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Filler,
  Legend
);

export const RevenueTrendChart: React.FC<{
  data: RevenuePoint[];
  currency: CurrencyCode;
  height?: number;
}> = ({ data, currency, height = 240 }) => {
  const chartData = {
    labels: data.map((d) => d.label),
    datasets: [
      {
        label: 'Revenue',
        data: data.map((d) => d.revenue),
        borderColor: '#23966B',
        backgroundColor: 'rgba(35, 150, 107, 0.10)',
        borderWidth: 2.5,
        pointRadius: 3,
        pointHoverRadius: 5,
        pointBackgroundColor: '#FFFFFF',
        pointBorderColor: '#23966B',
        pointBorderWidth: 2,
        tension: 0.35,
        fill: true,
      },
    ],
  };

  const options: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#142B25',
        titleColor: '#B8E5C5',
        bodyColor: '#FFFFFF',
        padding: 10,
        cornerRadius: 8,
        displayColors: false,
        callbacks: {
          label: (ctx) => {
            const pt = data[ctx.dataIndex];
            return [
              `Revenue: ${formatCurrency(pt.revenue, currency)}`,
              `Transactions: ${pt.transactions}`,
              `Units sold: ${pt.unitsSold}`,
            ];
          },
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { display: false },
        ticks: { color: '#7A8B84', font: { size: 11 }, maxRotation: 0 },
      },
      y: {
        beginAtZero: true,
        grid: { color: '#ECEEE6' },
        border: { display: false },
        ticks: {
          color: '#7A8B84',
          font: { size: 11 },
          callback: (value) => {
            const num = Number(value);
            if (num >= 1000) return `${(num / 1000).toFixed(num % 1000 === 0 ? 0 : 1)}k`;
            return String(num);
          },
        },
      },
    },
  };

  return (
    <div style={{ height }}>
      <Line data={chartData} options={options} />
    </div>
  );
};

export const HorizontalBarChart: React.FC<{
  labels: string[];
  values: number[];
  color?: string;
  height?: number;
  valueFormatter?: (v: number) => string;
}> = ({ labels, values, color = '#23966B', height = 220, valueFormatter }) => {
  const chartData = {
    labels,
    datasets: [
      {
        data: values,
        backgroundColor: color,
        borderRadius: 6,
        barThickness: 18,
      },
    ],
  };

  const options: ChartOptions<'bar'> = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#142B25',
        padding: 10,
        cornerRadius: 8,
        displayColors: false,
        callbacks: {
          label: (ctx) =>
            valueFormatter ? valueFormatter(Number(ctx.raw)) : `${ctx.raw} units`,
        },
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        grid: { color: '#ECEEE6' },
        border: { display: false },
        ticks: { color: '#7A8B84', font: { size: 11 } },
      },
      y: {
        grid: { display: false },
        border: { display: false },
        ticks: { color: '#142B25', font: { size: 12, weight: 500 } },
      },
    },
  };

  return (
    <div style={{ height }}>
      <Bar data={chartData} options={options} />
    </div>
  );
};

export const VerticalBarChart: React.FC<{
  labels: string[];
  values: number[];
  color?: string;
  height?: number;
  valueFormatter?: (v: number) => string;
}> = ({ labels, values, color = '#23966B', height = 220, valueFormatter }) => {
  const chartData = {
    labels,
    datasets: [
      {
        data: values,
        backgroundColor: color,
        borderRadius: 6,
        maxBarThickness: 40,
      },
    ],
  };

  const options: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#142B25',
        padding: 10,
        cornerRadius: 8,
        displayColors: false,
        callbacks: {
          label: (ctx) =>
            valueFormatter ? valueFormatter(Number(ctx.raw)) : `${ctx.raw}`,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { display: false },
        ticks: { color: '#53645D', font: { size: 11 } },
      },
      y: {
        beginAtZero: true,
        grid: { color: '#ECEEE6' },
        border: { display: false },
        ticks: { color: '#7A8B84', font: { size: 11 } },
      },
    },
  };

  return (
    <div style={{ height }}>
      <Bar data={chartData} options={options} />
    </div>
  );
};
