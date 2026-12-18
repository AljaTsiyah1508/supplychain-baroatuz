const db = require("../config/database");
const {
  withTransaction,
  syncBarangStok,
  tambahStok,
  handle,
  HttpError,
} = require("../utils/helpers");

// ─────────────────────────────────────────────
// CREATE BARANG (opsional langsung isi stok awal ke gudang)
// ─────────────────────────────────────────────
exports.createBarang = handle("Menambahkan barang", async (req, res) => {
  const { nama_barang, kategori_id, supplier_id, harga, stok, gudang_id } =
    req.body;

  if (!nama_barang) throw new HttpError(400, "Nama barang wajib diisi");

  const stokAwal = Number(stok) || 0;
  if (stokAwal < 0) throw new HttpError(400, "Stok tidak boleh negatif");
  if (stokAwal > 0 && !gudang_id) {
    throw new HttpError(400, "Pilih gudang untuk stok awal");
  }

  const id = await withTransaction(async (conn) => {
    const [result] = await conn.query(
      `INSERT INTO barang (nama_barang, kategori_id, supplier_id, harga, stok)
       VALUES (?, ?, ?, ?, 0)`,
      [nama_barang, kategori_id || null, supplier_id || null, Number(harga) || 0],
    );
    const newId = result.insertId;

    if (stokAwal > 0) {
      await tambahStok(conn, newId, gudang_id, stokAwal);
      await syncBarangStok(conn, newId);
    }
    return newId;
  });

  res.json({ message: "Barang berhasil ditambahkan", id });
});

// ─────────────────────────────────────────────
// GET ALL BARANG
// ─────────────────────────────────────────────
exports.getBarang = handle("Mengambil data barang", async (req, res) => {
  const [rows] = await db.query(`
    SELECT
      barang.*,
      kategori.nama_kategori,
      COALESCE(s_masuk.nama_supplier, s_barang.nama_supplier) AS nama_supplier
    FROM barang
    LEFT JOIN kategori ON barang.kategori_id = kategori.id
    LEFT JOIN (
      SELECT barang_id, supplier_id
      FROM barang_masuk
      WHERE id IN (SELECT MAX(id) FROM barang_masuk GROUP BY barang_id)
    ) bm_last ON bm_last.barang_id = barang.id
    LEFT JOIN suppliers s_masuk ON bm_last.supplier_id = s_masuk.id
    LEFT JOIN suppliers s_barang ON barang.supplier_id = s_barang.id
    ORDER BY barang.id DESC
  `);
  res.json(rows);
});

// ─────────────────────────────────────────────
// UPDATE BARANG
// Stok TIDAK diubah di sini: stok = total stok_gudang.
// ─────────────────────────────────────────────
exports.updateBarang = handle("Update barang", async (req, res) => {
  const { id } = req.params;
  const { nama_barang, kategori_id, supplier_id, harga } = req.body;

  if (!nama_barang) throw new HttpError(400, "Nama barang wajib diisi");

  const [result] = await db.query(
    `UPDATE barang
     SET nama_barang = ?, kategori_id = ?, supplier_id = ?, harga = ?
     WHERE id = ?`,
    [nama_barang, kategori_id || null, supplier_id || null, Number(harga) || 0, id],
  );

  if (result.affectedRows === 0) {
    throw new HttpError(404, "Barang tidak ditemukan");
  }
  res.json({ message: "Barang berhasil diupdate" });
});

// ─────────────────────────────────────────────
// DELETE BARANG (hapus semua data terkait dalam 1 transaksi)
// ─────────────────────────────────────────────
exports.deleteBarang = handle("Menghapus barang", async (req, res) => {
  const { id } = req.params;

  const deleted = await withTransaction(async (conn) => {
    for (const table of [
      "stok_gudang",
      "barang_masuk",
      "barang_keluar",
      "mutasi_gudang",
      "purchase_order",
    ]) {
      await conn.query(`DELETE FROM ${table} WHERE barang_id = ?`, [id]);
    }
    const [result] = await conn.query("DELETE FROM barang WHERE id = ?", [id]);
    return result.affectedRows;
  });

  if (!deleted) throw new HttpError(404, "Barang tidak ditemukan");
  res.json({ message: "Barang dan semua data terkait berhasil dihapus" });
});
