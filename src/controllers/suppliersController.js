const db = require("../config/database");
const { handle, HttpError } = require("../utils/helpers");

// ─────────────────────────────────────────────
// CREATE SUPPLIER
// ─────────────────────────────────────────────
exports.createSupplier = handle("Menambah supplier", async (req, res) => {
  const { nama_supplier, alamat, telepon } = req.body;
  if (!nama_supplier) throw new HttpError(400, "Nama supplier wajib diisi");

  const [result] = await db.query(
    "INSERT INTO suppliers (nama_supplier, alamat, telepon) VALUES (?, ?, ?)",
    [nama_supplier, alamat || null, telepon || null],
  );

  res.json({
    message: "Supplier berhasil ditambahkan",
    id: result.insertId,
    data: {
      id: result.insertId,
      nama_supplier,
      alamat: alamat || null,
      telepon: telepon || null,
    },
  });
});

// ─────────────────────────────────────────────
// READ ALL SUPPLIER
// ─────────────────────────────────────────────
exports.getSupplier = handle("Mengambil supplier", async (req, res) => {
  const [rows] = await db.query("SELECT * FROM suppliers ORDER BY id DESC");
  res.json(rows);
});

// ─────────────────────────────────────────────
// UPDATE SUPPLIER
// ─────────────────────────────────────────────
exports.updateSupplier = handle("Update supplier", async (req, res) => {
  const { id } = req.params;
  const { nama_supplier, alamat, telepon } = req.body;
  if (!nama_supplier) throw new HttpError(400, "Nama supplier wajib diisi");

  const [result] = await db.query(
    "UPDATE suppliers SET nama_supplier = ?, alamat = ?, telepon = ? WHERE id = ?",
    [nama_supplier, alamat || null, telepon || null, id],
  );
  if (result.affectedRows === 0) throw new HttpError(404, "Supplier tidak ditemukan");

  res.json({ message: "Supplier berhasil diupdate" });
});

// ─────────────────────────────────────────────
// DELETE SUPPLIER
// ─────────────────────────────────────────────
exports.deleteSupplier = handle("Menghapus supplier", async (req, res) => {
  const [result] = await db.query("DELETE FROM suppliers WHERE id = ?", [req.params.id]);
  if (result.affectedRows === 0) throw new HttpError(404, "Supplier tidak ditemukan");
  res.json({ message: "Supplier berhasil dihapus" });
});
