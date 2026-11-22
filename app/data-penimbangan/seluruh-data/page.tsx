"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import {
  type WeighingItem,
  type ApiGroup,
  formatDecimal,
  formatTanggal,
  normalizeText,
  normalizeNumber,
  getRowColor,
} from "@/lib/seluruhData-helpers";

import ToggleAllDatesButton from "@/components/ToggleAllDatesButton";
import Navbar from "@/components/Navbar";
import Input from "@/components/Input";
import { useSidebar } from "@/app/layout";

type WeighingItemWithNote = WeighingItem & {
  catatan?: string | null;
  batchId?: string | null;
};

type ApiGroupWithNote = Omit<ApiGroup, "data"> & {
  batchId?: string | null;
  data: (ApiGroup["data"][number] & {
    catatan?: string | null;
    batchId?: string | null;
  })[];
};

type DateGroup = {
  key: string;
  tanggal: string;
  items: WeighingItemWithNote[];
  latestTime: number;
  latestId: number;
};

const ITEMS_PER_PAGE = 10;

export default function SeluruhDataPage() {
  const { isSidebarOpen } = useSidebar();

  const [data, setData] = useState<WeighingItemWithNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [filterLebar, setFilterLebar] = useState("");
  const [filterUkuran, setFilterUkuran] = useState("");
  const [filterKetebalan, setFilterKetebalan] = useState("");

  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set());

  // PAGINATION
  const [currentPage, setCurrentPage] = useState(1);

  // =========================================================
  // FETCH DATA
  // =========================================================

  useEffect(() => {
    const controller = new AbortController();

    const fetchData = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch("/api/data-penimbangan", {
          cache: "no-store",
          signal: controller.signal,
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Gagal mengambil data penimbangan.");
        }

        if (!Array.isArray(result)) {
          throw new Error("Format data dari server tidak valid.");
        }

        const flattenedData: WeighingItemWithNote[] = (
          result as ApiGroupWithNote[]
        ).flatMap((group) =>
          group.data.map((item) => ({
            id: item.id,
            tanggal: group.tanggalISO,
            lebarMaterial: Number(item.lebarMaterial),
            ukuran: item.ukuran,
            ketebalan: Number(item.ketebalan),
            beratPiece: Number(item.beratPiece),
            beratTabel: Number(item.beratTabel),
            toleransi: Number(item.toleransi),
            warna: item.warna,
            dibuatPada: item.dibuatPada,
            catatan: item.catatan ?? null,
            batchId: item.batchId ?? group.batchId ?? null,
          })),
        );

        setData(flattenedData);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        setError(
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat mengambil data.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void fetchData();

    return () => controller.abort();
  }, []);

  // =========================================================
  // FILTER DATA
  // =========================================================

  const filteredData = useMemo(() => {
    const normalizedFilterLebar = filterLebar.trim();
    const normalizedFilterUkuran = normalizeText(filterUkuran);
    const normalizedFilterKetebalan = normalizeNumber(filterKetebalan);

    return data.filter((item) => {
      const matchLebar =
        normalizedFilterLebar === "" ||
        String(item.lebarMaterial).includes(normalizedFilterLebar);

      const normalizedUkuran = normalizeText(item.ukuran);

      const matchUkuran =
        normalizedFilterUkuran === "" ||
        normalizedUkuran.includes(normalizedFilterUkuran);

      const normalizedKetebalan = normalizeNumber(item.ketebalan);

      const matchKetebalan =
        filterKetebalan.trim() === "" ||
        normalizedKetebalan.includes(normalizedFilterKetebalan);

      return matchLebar && matchUkuran && matchKetebalan;
    });
  }, [data, filterLebar, filterUkuran, filterKetebalan]);

  // =========================================================
  // GROUP DATA
  // =========================================================

  const groupedData = useMemo(() => {
    const groups = new Map<string, DateGroup>();

    filteredData.forEach((item) => {
      const key = item.batchId
        ? `batch:${item.batchId}`
        : `legacy:${item.tanggal}`;

      const itemTime = item.dibuatPada
        ? new Date(item.dibuatPada).getTime()
        : 0;

      const safeItemTime = Number.isFinite(itemTime) ? itemTime : 0;

      if (!groups.has(key)) {
        groups.set(key, {
          key,
          tanggal: item.tanggal,
          items: [],
          latestTime: safeItemTime,
          latestId: item.id,
        });
      }

      const group = groups.get(key)!;

      group.items.push(item);

      if (
        safeItemTime > group.latestTime ||
        (safeItemTime === group.latestTime && item.id > group.latestId)
      ) {
        group.latestTime = safeItemTime;
        group.latestId = item.id;
      }
    });

    return Array.from(groups.values())
      .map((group) => ({
        ...group,
        items: [...group.items].sort((a, b) => {
          const timeA = a.dibuatPada ? new Date(a.dibuatPada).getTime() : 0;

          const timeB = b.dibuatPada ? new Date(b.dibuatPada).getTime() : 0;

          if (timeA !== timeB) return timeB - timeA;

          return b.id - a.id;
        }),
      }))
      .sort((a, b) => {
        const dateComparison = b.tanggal.localeCompare(a.tanggal);

        if (dateComparison !== 0) return dateComparison;

        if (a.latestTime !== b.latestTime) {
          return b.latestTime - a.latestTime;
        }

        return b.latestId - a.latestId;
      });
  }, [filteredData]);

  // =========================================================
  // PAGINATION - BERDASARKAN CARD / KELOMPOK
  // =========================================================

  const totalData = groupedData.length;

  const totalPages = Math.max(1, Math.ceil(totalData / ITEMS_PER_PAGE));

  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;

  const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, totalData);

  // Maksimal 10 kelompok/card setiap halaman
  const paginatedGroupedData = groupedData.slice(startIndex, endIndex);

  // =========================================================
  // RESET PAGINATION
  // =========================================================

  useEffect(() => {
    setCurrentPage(1);
  }, [filterLebar, filterUkuran, filterKetebalan]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  // =========================================================
  // VISIBLE PAGE NUMBERS
  // =========================================================

  const getVisiblePages = () => {
    const pages: number[] = [];

    for (let page = 1; page <= totalPages; page++) {
      if (
        page === 1 ||
        page === totalPages ||
        Math.abs(page - currentPage) <= 1
      ) {
        pages.push(page);
      }
    }

    return pages;
  };

  // =========================================================
  // TOGGLE DATE
  // =========================================================

  const toggleDate = (key: string) => {
    setExpandedDates((previous) => {
      const next = new Set(previous);

      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }

      return next;
    });
  };

  // =========================================================
  // TOGGLE ALL DATES
  // =========================================================

  const allDatesExpanded =
    paginatedGroupedData.length > 0 &&
    paginatedGroupedData.every((group) => expandedDates.has(group.key));

  const toggleAllDates = () => {
    setExpandedDates((previous) => {
      const next = new Set(previous);

      if (allDatesExpanded) {
        paginatedGroupedData.forEach((group) => {
          next.delete(group.key);
        });
      } else {
        paginatedGroupedData.forEach((group) => {
          next.add(group.key);
        });
      }

      return next;
    });
  };

  // =========================================================
  // RENDER
  // =========================================================

  return (
    <div className="min-h-screen bg-gray-50">
      {/* NAVBAR */}
      <Navbar title="Seluruh Data Penimbangan">
        <ToggleAllDatesButton
          allExpanded={allDatesExpanded}
          disabled={paginatedGroupedData.length === 0}
          onClick={toggleAllDates}
        />
      </Navbar>

      {/* MAIN */}
      <main
        className={`fixed inset-x-0 bottom-0 top-16 overflow-hidden bg-gray-50 p-5 transition-[left] duration-200 ease-in-out ${
          isSidebarOpen ? "left-0 md:left-55" : "left-0 md:left-17.5"
        }`}
      >
        <div className="flex h-full min-h-0 flex-col">
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-gray-200 bg-white">
            {/* AREA TABEL */}
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full table-fixed border-separate border-spacing-0 text-xs">
                <colgroup>
                  <col style={{ width: "7%" }} />
                  <col style={{ width: "17%" }} />
                  <col style={{ width: "14%" }} />
                  <col style={{ width: "14%" }} />
                  <col style={{ width: "16%" }} />
                  <col style={{ width: "16%" }} />
                  <col style={{ width: "16%" }} />
                </colgroup>

                <thead className="sticky top-0 z-20 bg-white">
                  <tr className="bg-white">
                    <th className="border-b border-gray-200 bg-white px-2 py-3 text-center font-semibold text-gray-700">
                      No
                    </th>
                    <th className="border-b border-gray-200 bg-white px-2 py-3 text-center font-semibold text-gray-700">
                      Lebar Material
                    </th>
                    <th className="border-b border-gray-200 bg-white px-2 py-3 text-center font-semibold text-gray-700">
                      Ukuran
                    </th>
                    <th className="border-b border-gray-200 bg-white px-2 py-3 text-center font-semibold text-gray-700">
                      Ketebalan
                    </th>
                    <th className="border-b border-gray-200 bg-white px-2 py-3 text-center font-semibold text-gray-700">
                      Berat Piece
                    </th>
                    <th className="border-b border-gray-200 bg-white px-2 py-3 text-center font-semibold text-gray-700">
                      Berat Tabel
                    </th>
                    <th className="border-b border-gray-200 bg-white px-2 py-3 text-center font-semibold text-gray-700">
                      Toleransi
                    </th>
                  </tr>

                  {/* FILTER */}
                  <tr className="bg-white">
                    <th className="border-b border-gray-200 bg-white px-2 py-2" />

                    <th className="border-b border-gray-200 bg-white px-2 py-2">
                      <Input
                        type="text"
                        value={filterLebar}
                        onChange={(e) => setFilterLebar(e.target.value)}
                        placeholder="Filter..."
                        className="h-7 w-full rounded border border-black bg-white px-2 text-center text-xs font-normal text-black outline-none focus:border-black focus:ring-2 focus:ring-black/20"
                      />
                    </th>

                    <th className="border-b border-gray-200 bg-white px-2 py-2">
                      <Input
                        type="text"
                        value={filterUkuran}
                        onChange={(e) => setFilterUkuran(e.target.value)}
                        placeholder="Filter..."
                        className="h-7 w-full rounded border border-black bg-white px-2 text-center text-xs font-normal text-black outline-none focus:border-black focus:ring-2 focus:ring-black/20"
                      />
                    </th>

                    <th className="border-b border-gray-200 bg-white px-2 py-2">
                      <Input
                        type="text"
                        value={filterKetebalan}
                        onChange={(e) => setFilterKetebalan(e.target.value)}
                        placeholder="Filter..."
                        className="h-7 w-full rounded border border-black bg-white px-2 text-center text-xs font-normal text-black outline-none focus:border-black focus:ring-2 focus:ring-black/20"
                      />
                    </th>

                    <th className="border-b border-gray-200 bg-white px-2 py-2" />
                    <th className="border-b border-gray-200 bg-white px-2 py-2" />
                    <th className="border-b border-gray-200 bg-white px-2 py-2" />
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-10 text-center text-gray-500"
                      >
                        Memuat data penimbangan...
                      </td>
                    </tr>
                  ) : error ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-10 text-center text-red-600"
                      >
                        {error}
                      </td>
                    </tr>
                  ) : paginatedGroupedData.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-10 text-center text-gray-500"
                      >
                        {data.length === 0
                          ? "Belum ada data penimbangan."
                          : "Tidak ada data yang sesuai dengan filter."}
                      </td>
                    </tr>
                  ) : (
                    paginatedGroupedData.map((group) => {
                      const isExpanded = expandedDates.has(group.key);

                      const catatan = group.items
                        .find((item) => item.catatan?.trim())
                        ?.catatan?.trim();

                      return (
                        <Fragment key={group.key}>
                          {/* GRUP TANGGAL / SESI PENYIMPANAN */}
                          <tr>
                            <td
                              colSpan={7}
                              className="border-b border-blue-200 bg-blue-50 p-0"
                            >
                              <button
                                type="button"
                                onClick={() => toggleDate(group.key)}
                                aria-expanded={isExpanded}
                                aria-label={`${isExpanded ? "Tutup" : "Buka"} data tanggal ${formatTanggal(group.tanggal)}`}
                                className="flex w-full flex-wrap items-center justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
                              >
                                <span className="flex min-w-0 items-center gap-2">
                                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-blue-700">
                                    {isExpanded ? "▼" : "▶"}
                                  </span>

                                  <span className="font-semibold text-blue-900">
                                    {formatTanggal(group.tanggal)}
                                  </span>

                                  <span className="shrink-0 rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-medium text-blue-700">
                                    {group.items.length} Data
                                  </span>
                                </span>

                                <span className="flex min-w-0 flex-1 items-start gap-2 rounded-lg border border-blue-200 bg-white px-3 py-2 sm:ml-4 sm:max-w-[60%]">
                                  <span className="shrink-0 text-xs font-semibold text-blue-700">
                                    Catatan:
                                  </span>

                                  <span className="min-w-0 whitespace-pre-wrap wrap-break-word text-xs text-gray-700">
                                    {catatan || "-"}
                                  </span>
                                </span>
                              </button>
                            </td>
                          </tr>

                          {/* BARIS DATA */}
                          {isExpanded &&
                            group.items.map((item, index) => (
                              <tr
                                key={item.id}
                                className={`${getRowColor(item.warna)} hover:brightness-[0.98]`}
                              >
                                <td className="border-b border-gray-100 px-2 py-2 text-center text-gray-700">
                                  {index + 1}
                                </td>

                                <td className="border-b border-gray-100 px-2 py-2 text-center text-gray-700">
                                  {item.lebarMaterial}
                                </td>

                                <td className="border-b border-gray-100 px-2 py-2 text-center text-gray-700">
                                  {item.ukuran}
                                </td>

                                <td className="border-b border-gray-100 px-2 py-2 text-center text-gray-700">
                                  {formatDecimal(item.ketebalan)}
                                </td>

                                <td className="border-b border-gray-100 px-2 py-2 text-center text-gray-700">
                                  {formatDecimal(item.beratPiece)}
                                </td>

                                <td className="border-b border-gray-100 px-2 py-2 text-center text-gray-700">
                                  {formatDecimal(item.beratTabel)}
                                </td>

                                <td className="border-b border-gray-100 px-2 py-2 text-center text-gray-700">
                                  {formatDecimal(item.toleransi)}%
                                </td>
                              </tr>
                            ))}
                        </Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* PAGINATION */}
            <div className="sticky bottom-0 z-20 flex shrink-0 flex-col gap-3 border-t border-gray-200 bg-white px-5 py-4 shadow-[0_-4px_12px_rgba(0,0,0,0.04)] sm:flex-row sm:items-center sm:justify-between">
              {/* INFO DATA */}
              <p className="text-sm text-gray-500">
                Menampilkan{" "}
                <span className="font-semibold text-gray-800">
                  {totalData === 0 ? 0 : startIndex + 1}-{endIndex}
                </span>{" "}
                dari{" "}
                <span className="font-semibold text-gray-800">{totalData}</span>{" "}
                card
              </p>

              <div className="flex items-center justify-center gap-1.5">
                {/* PREVIOUS */}
                <button
                  type="button"
                  onClick={() =>
                    setCurrentPage((prev) => Math.max(1, prev - 1))
                  }
                  disabled={currentPage === 1 || loading}
                  aria-label="Halaman sebelumnya"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-gray-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={18} />
                </button>

                {/* PAGE NUMBERS */}
                {getVisiblePages().map((page, index, pages) => (
                  <div key={page} className="flex items-center gap-1.5">
                    {index > 0 && pages[index - 1] !== page - 1 && (
                      <span className="px-1 text-sm text-gray-400">...</span>
                    )}

                    <button
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      disabled={loading}
                      aria-label={`Halaman ${page}`}
                      aria-current={currentPage === page ? "page" : undefined}
                      className={`flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-sm font-semibold transition ${
                        currentPage === page
                          ? "border border-blue-600 bg-blue-600 text-white shadow-sm"
                          : "border border-gray-200 bg-white text-gray-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600"
                      }`}
                    >
                      {page}
                    </button>
                  </div>
                ))}

                {/* NEXT */}
                <button
                  type="button"
                  onClick={() =>
                    setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                  }
                  disabled={currentPage === totalPages || loading}
                  aria-label="Halaman selanjutnya"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-gray-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
