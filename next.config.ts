import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pdfkit", "pdf-parse", "bcryptjs", "postgres", "exceljs", "qrcode"],
};

export default nextConfig;
