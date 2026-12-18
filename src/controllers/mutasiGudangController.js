const db = require("../config/database");
const {
  withTransaction,
  tambahStok,
  kurangiStok,
  handle,
  HttpError,
  positiveInt,
} = require("../utils/helpers");

// ======================================
// CREATE MUTASI GUDANG
// ======================================
exports.createMutasiGudang = handle("Mutasi gudang", async (req, res) => {
  const { barang_id, gudang_asal_id, gudang_tujuan_id } = req.body;
  const qty = positiveInt(req.body.qty);

  if (!barang_id || !gudang_asal_id || !gudang_tujuan_id) {
    throw new HttpError(400, "Semua field wajib diisi");
  }
  if (!qty) throw new HttpError(400, "Qty harus angka bulat lebih dari 0");
  if (String(gudang_asal_id) === String(gudang_tujuan_id)) {
    throw new HttpError(400, "Gudang asal dan tujuan tidak boleh sama");
  }

  await withTransaction(async (conn) => {
    await kurangiStok(conn, barang_id, gudang_asal_id, qty);
    await tambahStok(conn, barang_id, gudang_tujuan_id, qty);
    await conn.query(
      "INSERT INTO mutasi_gudang (barang_id, gudang_asal_id, gudang_tujuan_id, qty) VALUES (?, ?, ?, ?)",
      [barang_id, gudang_asal_id, gudang_tujuan_id, qty],
    );
    // Total stok barang tidak berubah (cuma pindah gudang), jadi tidak perlu sync
  });

  res.json({ message: "Mutasi gudang berhasil" });
});

// ======================================
// READ ALL MUTASI
// ======================================
exports.getMutasiGudang = handle("Mengambil data mutasi", async (req, res) => {
  const [rows] = await db.query(`
    SELECT
      mutasi_gudang.*,
      barang.nama_barang,
      gudang_asal.nama_gudang AS nama_gudang_asal,
      gudang_tujuan.nama_gudang AS nama_gudang_tujuan
    FROM mutasi_gudang
    LEFT JOIN barang ON mutasi_gudang.barang_id = barang.id
    LEFT JOIN gudang AS gudang_asal ON mutasi_gudang.gudang_asal_id = gudang_asal.id
    LEFT JOIN gudang AS gudang_tujuan ON mutasi_gudang.gudang_tujuan_id = gudang_tujuan.id
    ORDER BY mutasi_gudang.tanggal DESC, mutasi_gudang.id DESC
  `);
  res.json(rows);
});
