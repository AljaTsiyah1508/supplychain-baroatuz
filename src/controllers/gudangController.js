const db = require("../config/database");
const { handle, HttpError } = require("../utils/helpers");

// ─────────────────────────────────────────────
// CREATE GUDANG
// ─────────────────────────────────────────────
exports.createGudang = handle("Menambah gudang", async (req, res) => {
  const { nama_gudang, lokasi } = req.body;
  const kapasitas = Number(req.body.kapasitas) || 0;

  if (!nama_gudang || !lokasi) throw new HttpError(400, "Semua field wajib diisi");
  if (kapasitas < 0) throw new HttpError(400, "Kapasitas tidak boleh negatif");

  const [result] = await db.query(
    "INSERT INTO gudang (nama_gudang, lokasi, kapasitas) VALUES (?, ?, ?)",
    [nama_gudang, lokasi, kapasitas],
  );

  res.json({
    message: "Gudang berhasil ditambahkan",
    id: result.insertId,
    data: { id: result.insertId, nama_gudang, lokasi, kapasitas },
  });
});

// ─────────────────────────────────────────────
// READ ALL GUDANG
// ─────────────────────────────────────────────
exports.getGudang = handle("Mengambil data gudang", async (req, res) => {
  const [rows] = await db.query("SELECT * FROM gudang ORDER BY id DESC");
  res.json(rows);
});

// ─────────────────────────────────────────────
// UPDATE GUDANG
// ─────────────────────────────────────────────
exports.updateGudang = handle("Update gudang", async (req, res) => {
  const { id } = req.params;
  const { nama_gudang, lokasi } = req.body;
  const kapasitas = Number(req.body.kapasitas) || 0;

  if (!nama_gudang || !lokasi) throw new HttpError(400, "Semua field wajib diisi");
  if (kapasitas < 0) throw new HttpError(400, "Kapasitas tidak boleh negatif");

  const [result] = await db.query(
    "UPDATE gudang SET nama_gudang = ?, lokasi = ?, kapasitas = ? WHERE id = ?",
    [nama_gudang, lokasi, kapasitas, id],
  );
  if (result.affectedRows === 0) throw new HttpError(404, "Gudang tidak ditemukan");

  res.json({ message: "Gudang berhasil diupdate" });
});

// ─────────────────────────────────────────────
// DELETE GUDANG (error FK ditangani di helper handle)
// ─────────────────────────────────────────────
exports.deleteGudang = handle("Menghapus gudang", async (req, res) => {
  const [result] = await db.query("DELETE FROM gudang WHERE id = ?", [req.params.id]);
  if (result.affectedRows === 0) throw new HttpError(404, "Gudang tidak ditemukan");
  res.json({ message: "Gudang berhasil dihapus" });
});
