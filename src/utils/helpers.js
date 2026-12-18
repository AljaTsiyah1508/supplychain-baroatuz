const db = require("../config/database");

// Jalankan fn(conn) di dalam transaksi. Rollback otomatis kalau error.
async function withTransaction(fn) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// barang.stok = total stok di semua gudang
async function syncBarangStok(conn, barangId) {
  await conn.query(
    `UPDATE barang
     SET stok = (SELECT COALESCE(SUM(stok), 0) FROM stok_gudang WHERE barang_id = ?)
     WHERE id = ?`,
    [barangId, barangId],
  );
}

// Tambah stok di gudang (buat baris baru kalau belum ada)
async function tambahStok(conn, barangId, gudangId, qty) {
  const [rows] = await conn.query(
    "SELECT id FROM stok_gudang WHERE barang_id = ? AND gudang_id = ? FOR UPDATE",
    [barangId, gudangId],
  );
  if (rows.length) {
    await conn.query("UPDATE stok_gudang SET stok = stok + ? WHERE id = ?", [
      qty,
      rows[0].id,
    ]);
  } else {
    await conn.query(
      "INSERT INTO stok_gudang (barang_id, gudang_id, stok) VALUES (?, ?, ?)",
      [barangId, gudangId, qty],
    );
  }
}

// Kurangi stok di gudang. Baris dikunci (FOR UPDATE) supaya tidak ada race condition.
async function kurangiStok(conn, barangId, gudangId, qty) {
  const [rows] = await conn.query(
    "SELECT id, stok FROM stok_gudang WHERE barang_id = ? AND gudang_id = ? FOR UPDATE",
    [barangId, gudangId],
  );
  const tersedia = rows.length ? Number(rows[0].stok) : 0;
  if (tersedia < qty) {
    throw new HttpError(400, `Stok tidak mencukupi. Tersedia: ${tersedia}`);
  }
  await conn.query("UPDATE stok_gudang SET stok = stok - ? WHERE id = ?", [
    qty,
    rows[0].id,
  ]);
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Angka bulat > 0, selain itu null
function positiveInt(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// Bungkus handler async: error otomatis jadi response JSON
const handle = (label, fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ message: err.message });
    }
    if (err.code === "ER_ROW_IS_REFERENCED_2") {
      return res
        .status(400)
        .json({ message: "Data masih dipakai di transaksi lain, tidak bisa dihapus" });
    }
    if (err.code === "ER_NO_REFERENCED_ROW_2") {
      return res.status(400).json({ message: "Data referensi tidak ditemukan" });
    }
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Data sudah ada" });
    }
    console.error(`${label} ERROR:`, err);
    res.status(500).json({ message: `Gagal ${label.toLowerCase()}` });
  }
};

module.exports = {
  withTransaction,
  syncBarangStok,
  tambahStok,
  kurangiStok,
  HttpError,
  positiveInt,
  handle,
};
