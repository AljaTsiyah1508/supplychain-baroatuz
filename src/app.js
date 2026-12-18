require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const barangRoutes = require("./routes/barangRoutes");
const supplierRoutes = require("./routes/suppliersRoutes");
const gudangRoutes = require("./routes/gudangRoutes");
const stokGudangRoutes = require("./routes/stokGudangRoutes");
const barangMasukRoutes = require("./routes/barangMasukRoutes");
const barangKeluarRoutes = require("./routes/barangKeluarRoutes");
const mutasiGudangRoutes = require("./routes/mutasiGudangRoutes");
const purchaseOrderRoutes = require("./routes/purchaseOrderRoutes");
const riwayatRoutes = require("./routes/riwayatRoutes");
const laporanRoutes = require("./routes/laporanRoutes");
const kategoriRoutes = require("./routes/kategoriRoutes");

if (!process.env.JWT_SECRET) {
  console.error("❌ JWT_SECRET belum diisi di .env");
  process.exit(1);
}

const app = express();
const swaggerUi = require("swagger-ui-express");
const swaggerSpec = require("./swagger");

app.use(cors());
app.use(express.json());

// Serve frontend static files
app.use(express.static(path.join(__dirname, "../frontend")));

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/login.html"));
});

app.use("/auth", authRoutes);
app.use("/user", userRoutes);
app.use("/barang", barangRoutes);
app.use("/gudang", gudangRoutes);
app.use("/supplier", supplierRoutes);
app.use("/stok-gudang", stokGudangRoutes);
app.use("/barang-masuk", barangMasukRoutes);
app.use("/barang-keluar", barangKeluarRoutes);
app.use("/mutasi-gudang", mutasiGudangRoutes);
app.use("/purchase-order", purchaseOrderRoutes);
app.use("/riwayat", riwayatRoutes);
app.use("/laporan", laporanRoutes);
app.use("/kategori", kategoriRoutes);

// Endpoint tidak ditemukan
app.use((req, res) => {
  res.status(404).json({ message: "Endpoint tidak ditemukan" });
});

// JSON body rusak / error lain yang tidak tertangani
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Format JSON tidak valid" });
  }
  console.error("UNHANDLED ERROR:", err);
  res.status(500).json({ message: "Server error" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});
