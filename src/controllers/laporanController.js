const db = require("../config/database");
const { handle } = require("../utils/helpers");

const STOK_QUERY = `
  SELECT
    stok_gudang.*,
    barang.nama_barang,
    gudang.nama_gudang
  FROM stok_gudang
  LEFT JOIN barang ON stok_gudang.barang_id = barang.id
  LEFT JOIN gudang ON stok_gudang.gudang_id = gudang.id
`;

// LAPORAN STOK KRITIS (stok < 10). Selalu array, kosong = [].
exports.getStokKritis = handle("Mengambil stok kritis", async (req, res) => {
  const [rows] = await db.query(
    `${STOK_QUERY} WHERE stok_gudang.stok < 10 ORDER BY stok_gudang.stok ASC`,
  );
  res.json(rows);
});

// LAPORAN STOK MINIMUM (stok <= 5). Selalu array, kosong = [].
exports.getStokMinimum = handle("Mengambil stok minimum", async (req, res) => {
  const [rows] = await db.query(
    `${STOK_QUERY} WHERE stok_gudang.stok <= 5 ORDER BY stok_gudang.stok ASC`,
  );
  res.json(rows);
});
