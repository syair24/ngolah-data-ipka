"use client";

import { useMemo, useState } from "react";

import {
  RadialBarChart,
  RadialBar,
  PolarAngleAxis,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

interface ProductionData {
  id: number;

  lebarMaterial: number;

  ukuran: string;

  ketebalan: number;

  beratPiece: number;

  beratTabel: number;

  toleransi: number;

  warna: "Hijau" | "Putih" | "Merah";

  dibuatPada: string;
}

interface ApiGroup {
  id: number;

  tanggal: string;

  tanggalISO: string;

  toleransi: number;

  data: ProductionData[];
}

interface WeightToleranceChartProps {
  data: ApiGroup[];
}

const MONTHS = [
  "Januari",

  "Februari",

  "Maret",

  "April",

  "Mei",

  "Juni",

  "Juli",

  "Agustus",

  "September",

  "Oktober",

  "November",

  "Desember",
];

const COLORS = {
  merah: "#ef4444",

  hijau: "#10b981",

  sesuai: "#8b5cf6",
};

function getYear(value: string) {
  return Number(value.slice(0, 4));
}

function getMonth(value: string) {
  return Number(value.slice(5, 7));
}

export default function WeightToleranceChart({
  data,
}: WeightToleranceChartProps) {
  // The chart animates on its initial render without a remount effect.

  // TANGGAL TERBARU

  const latestDate = useMemo(() => {
    return (
      data

        .map((group) => group.tanggalISO)

        .filter(Boolean)

        .sort((a, b) => b.localeCompare(a))[0] || ""
    );
  }, [data]);

  // TAHUN TERSEDIA

  const availableYears = useMemo(() => {
    const years = data

      .map((group) => getYear(group.tanggalISO))

      .filter((year) => year > 0);

    return Array.from(new Set(years)).sort((a, b) => b - a);
  }, [data]);

  // FILTER BULAN DAN TAHUN

  const [filterSelection, setFilterSelection] = useState(() => ({
    latestDate,

    month: latestDate ? getMonth(latestDate) : 0,

    year: latestDate ? getYear(latestDate) : 0,
  }));

  const selectedMonth =
    filterSelection.latestDate === latestDate
      ? filterSelection.month
      : latestDate
        ? getMonth(latestDate)
        : 0;

  const selectedYear =
    filterSelection.latestDate === latestDate
      ? filterSelection.year
      : latestDate
        ? getYear(latestDate)
        : 0;

  // FILTER DATA BULAN TERPILIH

  const monthlyGroups = useMemo(() => {
    return data.filter((group) => {
      const date = group.tanggalISO;

      if (!date) return false;

      return getMonth(date) === selectedMonth && getYear(date) === selectedYear;
    });
  }, [data, selectedMonth, selectedYear]);

  // HITUNG TOTAL KATEGORI

  const totals = useMemo(() => {
    let merah = 0;

    let hijau = 0;

    let sesuai = 0;

    monthlyGroups.forEach((group) => {
      group.data.forEach((item) => {
        if (item.warna === "Merah") {
          merah++;
        } else if (item.warna === "Hijau") {
          hijau++;
        } else {
          sesuai++;
        }
      });
    });

    return { merah, hijau, sesuai };
  }, [monthlyGroups]);

  const totalMerah = totals.merah;

  const totalHijau = totals.hijau;

  const totalPutih = totals.sesuai;

  const totalData = totalMerah + totalHijau + totalPutih;

  const hasData = totalData > 0;

  // HITUNG PERSENTASE

  const percentageMerah = totalData > 0 ? (totalMerah / totalData) * 100 : 0;

  const percentageHijau = totalData > 0 ? (totalHijau / totalData) * 100 : 0;

  const percentagePutih = totalData > 0 ? (totalPutih / totalData) * 100 : 0;

  // DATA RADIAL BAR

  const radialData = [
    {
      name: "Di atas toleransi",

      value: percentageMerah,

      total: totalMerah,

      fill: COLORS.merah,
    },

    {
      name: "Di bawah toleransi",

      value: percentageHijau,

      total: totalHijau,

      fill: COLORS.hijau,
    },

    {
      name: "Sesuai toleransi",

      value: percentagePutih,

      total: totalPutih,

      fill: COLORS.sesuai,
    },
  ];

  return (
    <div className="mt-0 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      {/* HEADER */}

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">
            Weight Tolerance Analytics
          </h3>

          <p className="mt-1 text-sm text-gray-500">
            Distribusi hasil penimbangan berdasarkan status toleransi
          </p>

          <p className="mt-2 text-xs font-medium text-blue-600">
            Periode: {selectedMonth > 0 ? MONTHS[selectedMonth - 1] : "-"}{" "}
            {selectedYear || "-"}
          </p>
        </div>

        {/* FILTER */}

        <div className="flex items-end gap-2 rounded-xl border border-gray-200 bg-gray-50 p-2.5">
          <div className="w-36">
            <label className="mb-1.5 block text-xs font-medium text-gray-500">
              Bulan
            </label>

            <select
              value={selectedMonth}
              onChange={(event) =>
                setFilterSelection({
                  latestDate,

                  month: Number(event.target.value),

                  year: selectedYear,
                })
              }
              className="h-10 w-full cursor-pointer rounded-lg border border-gray-200 bg-white px-3 text-sm font-medium text-gray-700 outline-none transition hover:border-gray-300 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            >
              {MONTHS.map((month, index) => (
                <option key={month} value={index + 1}>
                  {month}
                </option>
              ))}
            </select>
          </div>

          <div className="w-28">
            <label className="mb-1.5 block text-xs font-medium text-gray-500">
              Tahun
            </label>

            <select
              value={selectedYear}
              onChange={(event) =>
                setFilterSelection({
                  latestDate,

                  month: selectedMonth,

                  year: Number(event.target.value),
                })
              }
              className="h-10 w-full cursor-pointer rounded-lg border border-gray-200 bg-white px-3 text-sm font-medium text-gray-700 outline-none transition hover:border-gray-300 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            >
              {availableYears.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}

              {!availableYears.includes(selectedYear) && selectedYear > 0 && (
                <option value={selectedYear}>{selectedYear}</option>
              )}
            </select>
          </div>
        </div>
      </div>

      {/* EMPTY STATE */}

      {!hasData ? (
        <div className="flex h-96 flex-col items-center justify-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100">
            <span className="text-xl text-gray-400">—</span>
          </div>

          <p className="text-sm font-medium text-gray-600">
            Belum ada data pada bulan yang dipilih.
          </p>

          <p className="mt-1 text-xs text-gray-400">
            Silakan pilih bulan atau tahun lain.
          </p>
        </div>
      ) : (
        <>
          {/* RADIAL BAR + STATISTIK SAMPING */}

          <div className="rounded-2xl border border-gray-100 bg-linear-to-b from-gray-50/80 to-white p-4 sm:p-6">
            <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(280px,0.9fr)_minmax(0,1.5fr)] lg:gap-10">
              {/* BAGIAN KIRI: RADIAL CHART */}

              <div className="flex flex-col items-center">
                <div className="mb-2 text-center">
                  <h4 className="text-sm font-semibold text-gray-800">
                    Distribusi Toleransi
                  </h4>

                  <p className="mt-1 text-xs text-gray-400">
                    Persentase hasil penimbangan
                  </p>
                </div>

                <div className="relative h-70 w-full max-w-85 sm:h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadialBarChart
                      cx="50%"
                      cy="50%"
                      innerRadius="30%"
                      outerRadius="95%"
                      barSize={22}
                      data={radialData}
                      startAngle={90}
                      endAngle={-270}
                    >
                      <PolarAngleAxis
                        type="number"
                        domain={[0, 100]}
                        tick={false}
                      />

                      <RadialBar
                        dataKey="value"
                        background={{ fill: "#f3f4f6" }}
                        cornerRadius={20}
                        isAnimationActive={true}
                        animationDuration={1500}
                        animationEasing="ease-out"
                      />

                      <Tooltip
                        formatter={(value, name, props) => [
                          `${Number(value ?? 0).toFixed(1)}% (${Number(
                            props.payload.total,
                          ).toLocaleString("id-ID")} data)`,

                          name,
                        ]}
                        contentStyle={{
                          backgroundColor: "#ffffff",

                          border: "1px solid #e5e7eb",

                          borderRadius: "12px",

                          boxShadow: "0 8px 25px rgba(0,0,0,0.08)",

                          padding: "12px 14px",

                          fontSize: "12px",
                        }}
                      />
                    </RadialBarChart>
                  </ResponsiveContainer>

                  {/* ANGKA DI TENGAH LINGKARAN */}

                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-gray-400">
                      Total Data
                    </span>

                    <span className="mt-1 text-4xl font-bold tracking-tight text-gray-900">
                      {totalData.toLocaleString("id-ID")}
                    </span>

                    <span className="mt-1 text-xs text-gray-400">
                      Penimbangan
                    </span>

                    <div className="mt-3 h-1 w-10 rounded-full bg-linear-to-r from-red-400 via-emerald-400 to-violet-500" />
                  </div>
                </div>
              </div>

              {/* BAGIAN KANAN: INFORMASI DAN STATISTIK */}

              <div className="min-w-0">
                {/* HEADER */}

                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-base font-semibold text-gray-800">
                      Weight Tolerance Analytics
                    </h4>

                    <p className="mt-1 text-xs text-gray-400">
                      Ringkasan hasil penimbangan berdasarkan kategori
                    </p>
                  </div>

                  <div className="rounded-lg border border-gray-100 bg-white px-3 py-2 shadow-sm">
                    <p className="text-[11px] text-gray-400">Periode</p>

                    <p className="text-xs font-semibold text-gray-700">
                      {selectedMonth > 0 ? MONTHS[selectedMonth - 1] : "-"}{" "}
                      {selectedYear || "-"}
                    </p>
                  </div>
                </div>

                {/* TOTAL DATA */}

                <div className="mb-4 rounded-xl border border-gray-100 bg-white p-4">
                  <p className="text-xs font-medium text-gray-400">
                    Total seluruh penimbangan
                  </p>

                  <div className="mt-1 flex items-end justify-between gap-3">
                    <p className="text-2xl font-bold text-gray-900">
                      {totalData.toLocaleString("id-ID")}

                      <span className="ml-2 text-xs font-normal text-gray-400">
                        data
                      </span>
                    </p>

                    <span className="rounded-lg bg-gray-50 px-2.5 py-1 text-xs font-medium text-gray-500">
                      100% Data
                    </span>
                  </div>
                </div>

                {/* STATISTIK MERAH */}

                <div className="mb-3 flex items-center gap-3 rounded-xl border border-red-100 bg-red-50/70 p-4 transition hover:bg-red-50">
                  <div className="flex h-11 w-1.5 shrink-0 rounded-full bg-red-500" />

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-red-600">
                      Di atas toleransi
                    </p>

                    <p className="mt-1 text-xl font-bold text-red-700">
                      {totalMerah.toLocaleString("id-ID")}
                    </p>
                  </div>

                  <div className="rounded-lg bg-red-100 px-3 py-2">
                    <span className="text-sm font-bold text-red-700">
                      {percentageMerah.toFixed(1)}%
                    </span>
                  </div>
                </div>

                {/* STATISTIK HIJAU */}

                <div className="mb-3 flex items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50/70 p-4 transition hover:bg-emerald-50">
                  <div className="flex h-11 w-1.5 shrink-0 rounded-full bg-emerald-500" />

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-emerald-600">
                      Di bawah toleransi
                    </p>

                    <p className="mt-1 text-xl font-bold text-emerald-700">
                      {totalHijau.toLocaleString("id-ID")}
                    </p>
                  </div>

                  <div className="rounded-lg bg-emerald-100 px-3 py-2">
                    <span className="text-sm font-bold text-emerald-700">
                      {percentageHijau.toFixed(1)}%
                    </span>
                  </div>
                </div>

                {/* STATISTIK SESUAI */}

                <div className="flex items-center gap-3 rounded-xl border border-violet-100 bg-violet-50/70 p-4 transition hover:bg-violet-50">
                  <div className="flex h-11 w-1.5 shrink-0 rounded-full bg-violet-500" />

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-violet-600">
                      Sesuai toleransi
                    </p>

                    <p className="mt-1 text-xl font-bold text-violet-700">
                      {totalPutih.toLocaleString("id-ID")}
                    </p>
                  </div>

                  <div className="rounded-lg bg-violet-100 px-3 py-2">
                    <span className="text-sm font-bold text-violet-700">
                      {percentagePutih.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
