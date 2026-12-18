const db = require("../config/database");
const { handle, HttpError } = require("../utils/helpers");

// ======================================
// GET ALL KATEGORI
// ======================================
exports.getKategori = handle("Mengambil kategori", async (req, res) => {
  const [rows] = await db.query("SELECT * FROM kategori ORDER BY nama_kategori ASC");
  res.json(rows);
});

// ======================================
// CREATE KATEGORI
// ======================================
exports.createKategori = async (req, res) => {
  const { nama_kategori } = req.body;
  if (!nama_kategori) {
    return res.status(400).json({ message: "Nama kategori wajib diisi" });
  }

  try {
    const [existing] = await db.query(
      "SELECT id FROM kategori WHERE nama_kategori = ? LIMIT 1",
      [nama_kategori],
    );
    // Frontend memakai id ini kalau kategori sudah ada
    if (existing.length > 0) {
      return res
        .status(409)
        .json({ message: "Kategori sudah ada", id: existing[0].id });
    }

    const [result] = await db.query(
      "INSERT INTO kategori (nama_kategori) VALUES (?)",
      [nama_kategori],
    );
    res.status(201).json({
      id: result.insertId,
      nama_kategori,
      message: "Kategori berhasil ditambahkan",
    });
  } catch (err) {
    console.error("CREATE KATEGORI ERROR:", err);
    res.status(500).json({ message: "Gagal tambah kategori" });
  }
};

// ======================================
// UPDATE KATEGORI
// ======================================
exports.updateKategori = handle("Update kategori", async (req, res) => {
  const { nama_kategori } = req.body;
  if (!nama_kategori) throw new HttpError(400, "Nama kategori wajib diisi");

  const [result] = await db.query(
    "UPDATE kategori SET nama_kategori = ? WHERE id = ?",
    [nama_kategori, req.params.id],
  );
  if (result.affectedRows === 0) throw new HttpError(404, "Kategori tidak ditemukan");

  res.json({ message: "Kategori berhasil diupdate" });
});

// ======================================
// DELETE KATEGORI
// ======================================
exports.deleteKategori = handle("Hapus kategori", async (req, res) => {
  const [result] = await db.query("DELETE FROM kategori WHERE id = ?", [req.params.id]);
  if (result.affectedRows === 0) throw new HttpError(404, "Kategori tidak ditemukan");
  res.json({ message: "Kategori berhasil dihapus" });
});
