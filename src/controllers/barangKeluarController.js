const db = require("../config/database");
const {
  withTransaction,
  syncBarangStok,
  kurangiStok,
  handle,
  HttpError,
  positiveInt,
} = require("../utils/helpers");

// ======================================================
// CREATE BARANG KELUAR + KURANGI STOK
// ======================================================
exports.createBarangKeluar = handle("Insert barang keluar", async (req, res) => {
  const { barang_id, gudang_id, tanggal } = req.body;
  const qty = positiveInt(req.body.qty);

  if (!barang_id || !gudang_id) throw new HttpError(400, "Semua field wajib diisi");
  if (!qty) throw new HttpError(400, "Qty harus angka bulat lebih dari 0");

  await withTransaction(async (conn) => {
    // Cek + kurangi stok (baris dikunci, aman dari request bersamaan)
    await kurangiStok(conn, barang_id, gudang_id, qty);
    await conn.query(
      "INSERT INTO barang_keluar (barang_id, gudang_id, qty, tanggal) VALUES (?, ?, ?, ?)",
      [barang_id, gudang_id, qty, tanggal || new Date().toISOString().slice(0, 10)],
    );
    await syncBarangStok(conn, barang_id);
  });

  res.status(200).json({ message: "Barang keluar berhasil dan stok diperbarui" });
});

// ======================================================
// GET ALL BARANG KELUAR
// ======================================================
exports.getBarangKeluar = handle("Mengambil data barang keluar", async (req, res) => {
  const [rows] = await db.query(`
    SELECT
      barang_keluar.*,
      barang.nama_barang,
      gudang.nama_gudang
    FROM barang_keluar
    LEFT JOIN barang ON barang_keluar.barang_id = barang.id
    LEFT JOIN gudang ON barang_keluar.gudang_id = gudang.id
    ORDER BY barang_keluar.id DESC
  `);
  res.status(200).json(rows);
});
