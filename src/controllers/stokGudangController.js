const db = require("../config/database");
const {
  withTransaction,
  syncBarangStok,
  handle,
  HttpError,
} = require("../utils/helpers");

function parseStok(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) {
    throw new HttpError(400, "Stok harus angka bulat dan tidak negatif");
  }
  return n;
}

// ======================================================
// CREATE STOK GUDANG (stok awal)
// ======================================================
exports.createStokGudang = handle("Menambah stok gudang", async (req, res) => {
  const { barang_id, gudang_id } = req.body;
  if (!barang_id || !gudang_id || req.body.stok == null) {
    throw new HttpError(400, "Semua field wajib diisi");
  }
  const stok = parseStok(req.body.stok);

  await withTransaction(async (conn) => {
    const [exist] = await conn.query(
      "SELECT id FROM stok_gudang WHERE barang_id = ? AND gudang_id = ?",
      [barang_id, gudang_id],
    );
    if (exist.length) {
      throw new HttpError(409, "Stok barang ini di gudang tersebut sudah ada, gunakan edit");
    }
    await conn.query(
      "INSERT INTO stok_gudang (barang_id, gudang_id, stok) VALUES (?, ?, ?)",
      [barang_id, gudang_id, stok],
    );
    await syncBarangStok(conn, barang_id);
  });

  res.json({ message: "Stok gudang berhasil ditambahkan" });
});

// ======================================================
// READ ALL STOK GUDANG
// ======================================================
exports.getStokGudang = handle("Mengambil stok gudang", async (req, res) => {
  const [rows] = await db.query(`
    SELECT
      stok_gudang.*,
      barang.nama_barang,
      gudang.nama_gudang
    FROM stok_gudang
    LEFT JOIN barang ON stok_gudang.barang_id = barang.id
    LEFT JOIN gudang ON stok_gudang.gudang_id = gudang.id
  `);
  res.json(rows);
});

// ======================================================
// UPDATE STOK GUDANG (stock adjustment)
// ======================================================
exports.updateStokGudang = handle("Update stok gudang", async (req, res) => {
  const { id } = req.params;
  const { barang_id, gudang_id } = req.body;
  if (!barang_id || !gudang_id || req.body.stok == null) {
    throw new HttpError(400, "Semua field wajib diisi");
  }
  const stok = parseStok(req.body.stok);

  await withTransaction(async (conn) => {
    const [old] = await conn.query(
      "SELECT barang_id FROM stok_gudang WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!old.length) throw new HttpError(404, "Stok gudang tidak ditemukan");

    await conn.query(
      "UPDATE stok_gudang SET barang_id = ?, gudang_id = ?, stok = ? WHERE id = ?",
      [barang_id, gudang_id, stok, id],
    );

    // Sync barang baru DAN barang lama (kalau barang_id diganti)
    await syncBarangStok(conn, barang_id);
    if (String(old[0].barang_id) !== String(barang_id)) {
      await syncBarangStok(conn, old[0].barang_id);
    }
  });

  res.json({ message: "Stok gudang berhasil diupdate" });
});

// ======================================================
// DELETE STOK GUDANG
// ======================================================
exports.deleteStokGudang = handle("Menghapus stok gudang", async (req, res) => {
  const { id } = req.params;

  await withTransaction(async (conn) => {
    const [rows] = await conn.query(
      "SELECT barang_id FROM stok_gudang WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!rows.length) throw new HttpError(404, "Stok gudang tidak ditemukan");

    await conn.query("DELETE FROM stok_gudang WHERE id = ?", [id]);
    await syncBarangStok(conn, rows[0].barang_id);
  });

  res.json({ message: "Stok gudang berhasil dihapus" });
});
