const STORAGE_KEY = "absensi_guru_almunawir_v1";
const APPS_SCRIPT_URL = ""; // Isi URL Web App Google Apps Script jika sudah siap

const form = document.getElementById("absensiForm");
const tanggalInput = document.getElementById("tanggal");
const namaInput = document.getElementById("namaGuru");
const statusInput = document.getElementById("status");
const noWaInput = document.getElementById("noWa");
const ketInput = document.getElementById("keterangan");
const rekapBody = document.getElementById("rekapBody");
const btnExportCsv = document.getElementById("btnExportCsv");

const todayIso = new Date().toISOString().slice(0, 10);
tanggalInput.value = todayIso;

function loadData() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveData(rows) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
}

function normalizeWa(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("0")) digits = "62" + digits.slice(1);
  return digits;
}

function formatTanggalId(iso) {
  const [y, m, d] = String(iso || "").split("-");
  if (!y || !m || !d) return iso || "";
  return `${d}/${m}/${y}`;
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildWaLink(row) {
  const phone = normalizeWa(row.noWa);
  if (!phone) return '<span style="color:#9ca3af">-</span>';
  const text = encodeURIComponent(
    `Rekap Absensi Guru Al-Munawir\nTanggal: ${formatTanggalId(row.tanggal)}\nNama: ${row.namaGuru}\nStatus: ${row.status}\nKeterangan: ${row.keterangan || "-"}`
  );
  return `<a class="wa-link" target="_blank" rel="noopener" href="https://wa.me/${phone}?text=${text}">Kirim WA</a>`;
}

function renderTable() {
  const rows = loadData();
  if (!rows.length) {
    rekapBody.innerHTML = '<tr><td colspan="5">Belum ada data absensi.</td></tr>';
    return;
  }

  rekapBody.innerHTML = rows
    .map((row) => {
      const cls = `status-${String(row.status || "hadir").toLowerCase()}`;
      return `
        <tr>
          <td>${escapeHtml(formatTanggalId(row.tanggal))}</td>
          <td>${escapeHtml(row.namaGuru)}</td>
          <td><span class="badge ${cls}">${escapeHtml(row.status)}</span></td>
          <td>${escapeHtml(row.keterangan || "-")}</td>
          <td>${buildWaLink(row)}</td>
        </tr>
      `;
    })
    .join("");
}

async function syncToSheets(row) {
  if (!APPS_SCRIPT_URL) return;
  try {
    await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(row)
    });
  } catch (err) {
    console.warn("Gagal sinkron ke Sheets:", err);
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const row = {
    tanggal: tanggalInput.value,
    namaGuru: namaInput.value.trim(),
    status: statusInput.value,
    noWa: normalizeWa(noWaInput.value),
    keterangan: ketInput.value.trim()
  };

  if (!row.tanggal || !row.namaGuru) return;

  const rows = loadData();
  const isDuplicate = rows.some(
    (item) =>
      item.tanggal === row.tanggal &&
      item.namaGuru.toLowerCase() === row.namaGuru.toLowerCase()
  );

  if (isDuplicate) {
    alert("Data absensi guru ini pada tanggal tersebut sudah tercatat.");
    return;
  }

  rows.unshift(row);
  saveData(rows);
  renderTable();
  await syncToSheets(row);

  namaInput.value = "";
  ketInput.value = "";
  namaInput.focus();
});

btnExportCsv.addEventListener("click", () => {
  const rows = loadData();
  const header = ["Tanggal", "Nama Guru", "Status", "No WA", "Keterangan"];
  const lines = [
    header.join(","),
    ...rows.map((r) =>
      [r.tanggal, r.namaGuru, r.status, r.noWa, r.keterangan || ""]
        .map((val) => `"${String(val || "").replace(/"/g, '""')}"`)
        .join(",")
    )
  ];

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `absensi-guru-${todayIso}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

renderTable();
