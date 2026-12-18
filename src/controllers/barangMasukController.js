const db = require("../config/database");
const {
  withTransaction,
  syncBarangStok,
  tambahStok,
  handle,
  HttpError,
  positiveInt,
} = require("../utils/helpers");

// ======================================
// CREATE BARANG MASUK + TAMBAH STOK
// ======================================
exports.createBarangMasuk = handle("Insert barang masuk", async (req, res) => {
  const {
    po_id,
    barang_id,
    nama_barang,
    kategori_id,
    gudang_id,
    supplier_id,
    satuan,
    tanggal,
    catatan,
  } = req.body;
  const qty = positiveInt(req.body.qty);

  if (!gudang_id) throw new HttpError(400, "Gudang wajib diisi");
  if (!qty) throw new HttpError(400, "Qty harus angka bulat lebih dari 0");
  if (!barang_id && !nama_barang) throw new HttpError(400, "Barang wajib diisi");

  const tgl = tanggal || new Date().toISOString().slice(0, 10);

  const finalBarangId = await withTransaction(async (conn) => {
    // Cari / buat barang
    let id = barang_id ? Number(barang_id) : null;
    if (!id) {
      const [rows] = await conn.query(
        "SELECT id FROM barang WHERE nama_barang = ? LIMIT 1",
        [nama_barang],
      );
      if (rows.length) {
        id = rows[0].id;
      } else {
        const [ins] = await conn.query(
          "INSERT INTO barang (nama_barang, kategori_id, supplier_id, stok) VALUES (?, ?, ?, 0)",
          [nama_barang, kategori_id || null, supplier_id || null],
        );
        id = ins.insertId;
      }
    }

    // Update kategori/supplier kalau dikirim
    const [upd] = await conn.query(
      `UPDATE barang
       SET kategori_id = COALESCE(?, kategori_id),
           supplier_id = COALESCE(?, supplier_id)
       WHERE id = ?`,
      [kategori_id || null, supplier_id || null, id],
    );
    if (upd.affectedRows === 0) throw new HttpError(404, "Barang tidak ditemukan");

    await conn.query(
      `INSERT INTO barang_masuk
       (po_id, barang_id, gudang_id, supplier_id, qty, satuan, tanggal, catatan)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [po_id || null, id, gudang_id, supplier_id || null, qty, satuan || null, tgl, catatan || null],
    );

    await tambahStok(conn, id, gudang_id, qty);
    await syncBarangStok(conn, id);
    return id;
  });

  res.json({
    message: "Barang masuk berhasil ditambahkan",
    data: {
      barang_id: finalBarangId,
      gudang_id,
      supplier_id: supplier_id || null,
      qty,
    },
  });
});

// ======================================
// GET ALL BARANG MASUK
// ======================================
exports.getBarangMasuk = handle("Mengambil barang masuk", async (req, res) => {
  const [rows] = await db.query(`
    SELECT
      barang_masuk.*,
      barang.nama_barang,
      gudang.nama_gudang,
      suppliers.nama_supplier
    FROM barang_masuk
    LEFT JOIN barang ON barang_masuk.barang_id = barang.id
    LEFT JOIN gudang ON barang_masuk.gudang_id = gudang.id
    LEFT JOIN suppliers ON barang_masuk.supplier_id = suppliers.id
    ORDER BY barang_masuk.id DESC
  `);
  res.json(rows);
});
