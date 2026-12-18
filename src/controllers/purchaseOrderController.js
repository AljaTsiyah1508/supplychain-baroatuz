const db = require("../config/database");
const {
  withTransaction,
  syncBarangStok,
  tambahStok,
  handle,
  HttpError,
  positiveInt,
} = require("../utils/helpers");

const STATUS_ORDER = ["pending", "approved", "received"];

// Alur PO (status hanya boleh maju satu langkah):
//   pending  → approved : disetujui manager / admin
//   approved → received : barang diterima di gudang oleh gudang / admin
// Pembuat PO (purchasing) tidak boleh menyetujui / menerima PO sendiri.
const TRANSITIONS = {
  "pending>approved": ["admin", "manager"],
  "approved>received": ["admin", "gudang"],
};

// ======================================================
// CREATE PURCHASE ORDER (support barang baru)
// ======================================================
exports.createPurchaseOrder = handle("Membuat purchase order", async (req, res) => {
  const { supplier_id, barang_id, nama_barang, gudang_id } = req.body;
  const qty = positiveInt(req.body.qty);

  if (!supplier_id || !gudang_id) throw new HttpError(400, "Semua field wajib diisi");
  if (!qty) throw new HttpError(400, "Qty harus angka bulat lebih dari 0");
  if (!barang_id && !nama_barang) throw new HttpError(400, "Nama barang wajib diisi");

  await withTransaction(async (conn) => {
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
          "INSERT INTO barang (nama_barang, supplier_id, stok) VALUES (?, ?, 0)",
          [nama_barang, supplier_id],
        );
        id = ins.insertId;
      }
    }

    await conn.query(
      `INSERT INTO purchase_order (supplier_id, barang_id, gudang_id, qty, status)
       VALUES (?, ?, ?, ?, 'pending')`,
      [supplier_id, id, gudang_id, qty],
    );
  });

  res.json({ message: "Purchase Order berhasil dibuat" });
});

// ======================================================
// GET ALL PURCHASE ORDER
// ======================================================
exports.getPurchaseOrder = handle("Mengambil purchase order", async (req, res) => {
  const [rows] = await db.query(`
    SELECT
      purchase_order.*,
      suppliers.nama_supplier,
      barang.nama_barang,
      gudang.nama_gudang
    FROM purchase_order
    LEFT JOIN suppliers ON purchase_order.supplier_id = suppliers.id
    LEFT JOIN barang ON purchase_order.barang_id = barang.id
    LEFT JOIN gudang ON purchase_order.gudang_id = gudang.id
    ORDER BY purchase_order.id DESC
  `);
  res.json(rows);
});

// ======================================================
// UPDATE STATUS PURCHASE ORDER
// received → otomatis buat barang masuk + tambah stok
// ======================================================
exports.updateStatusPurchaseOrder = handle("Update status PO", async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!STATUS_ORDER.includes(status)) throw new HttpError(400, "Status tidak valid");

  const message = await withTransaction(async (conn) => {
    const [rows] = await conn.query(
      "SELECT * FROM purchase_order WHERE id = ? FOR UPDATE",
      [id],
    );
    const po = rows[0];
    if (!po) throw new HttpError(404, "Purchase Order tidak ditemukan");

    if (po.status === "received") {
      throw new HttpError(400, "PO ini sudah diterima, status tidak bisa diubah");
    }
    const allowedRoles = TRANSITIONS[`${po.status}>${status}`];
    if (!allowedRoles) {
      throw new HttpError(
        400,
        po.status === "pending" && status === "received"
          ? "PO harus disetujui (approved) dulu sebelum diterima"
          : `Status tidak bisa diubah dari ${po.status} ke ${status}`,
      );
    }
    if (!allowedRoles.includes(req.user.role)) {
      throw new HttpError(
        403,
        status === "approved"
          ? "Hanya manager atau admin yang bisa menyetujui PO"
          : "Hanya petugas gudang atau admin yang bisa menerima barang",
      );
    }

    await conn.query("UPDATE purchase_order SET status = ? WHERE id = ?", [status, id]);

    if (status !== "received") return "Status Purchase Order berhasil diupdate";

    await conn.query(
      `INSERT INTO barang_masuk
       (barang_id, gudang_id, qty, tanggal, po_id, supplier_id, catatan)
       VALUES (?, ?, ?, NOW(), ?, ?, ?)`,
      [po.barang_id, po.gudang_id, po.qty, po.id, po.supplier_id, `Auto dari PO #${po.id}`],
    );
    await tambahStok(conn, po.barang_id, po.gudang_id, po.qty);
    await syncBarangStok(conn, po.barang_id);
    return "PO diterima & stok berhasil diupdate";
  });

  res.json({ message });
});
