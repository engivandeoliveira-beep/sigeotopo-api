import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import PDFDocument from "pdfkit";
import { nanoid } from "nanoid";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

const OUT_DIR = path.join(__dirname, "relatorios");
if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });
app.use("/relatorios", express.static(OUT_DIR));

app.get("/", (_req, res) => res.send("SIGEOTOPO API online ✅ (use POST /)"));

app.post("/", async (req, res) => {
  try {
    const {
      nomeProjeto = "Sem título",
      localizacao = "",
      areaTotal = "",
      tipoAtividade = "",
      responsavel = "",
      observacoes = "",
      tipos = {},
      formato = "pdf"
    } = req.body || {};

    if (!nomeProjeto) return res.status(400).json({ error: "Campo 'nomeProjeto' é obrigatório." });
    if (formato !== "pdf") return res.status(400).json({ error: "No momento só geramos PDF." });

    const id = nanoid(8);
    const filename = `${(nomeProjeto || "relatorio").replace(/[^\w\-]+/g, "_")}_${id}.pdf`;
    const outPath = path.join(OUT_DIR, filename);

    const doc = new PDFDocument({ margin: 50 });
    const stream = fs.createWriteStream(outPath);
    doc.pipe(stream);

    doc.fontSize(18).text("SIGEOTOPO – Relatório Ambiental", { align: "center" }).moveDown(0.5);
    doc.fontSize(12).fillColor("#555").text(new Date().toLocaleString("pt-BR"), { align: "center" })
      .fillColor("#000").moveDown(1.5);

    doc.fontSize(14).text("Dados Gerais", { underline: true }).moveDown(0.6);
    doc.fontSize(12).text(`Nome do projeto: ${nomeProjeto}`);
    doc.text(`Localização: ${localizacao || "-"}`);
    doc.text(`Área total (ha): ${areaTotal || "-"}`).moveDown();

    doc.fontSize(14).text("Tipo de Relatório", { underline: true }).moveDown(0.6);
    const flags = [
      ["Relatório de Impacto Ambiental (RIMA)", tipos?.rima],
      ["Parecer de Supressão Vegetal", tipos?.supressao],
      ["Relatório de Visita Técnica", tipos?.visita],
      ["Plano de Manejo Simplificado", tipos?.pms]
    ];
    flags.forEach(([label, val]) => doc.fontSize(12).text(`${val ? "☑" : "☐"} ${label}`));
    doc.moveDown();

    doc.fontSize(14).text("Informações do Empreendimento", { underline: true }).moveDown(0.6);
    doc.fontSize(12).text(`Tipo de atividade: ${tipoAtividade || "-"}`);
    doc.text(`Responsável técnico: ${responsavel || "-"}`).moveDown();
    doc.text("Observações adicionais:").moveDown(0.3);
    doc.font("Times-Roman").text(observacoes || "-", { align: "justify" }).font("Helvetica");

    doc.end();

    stream.on("finish", () => {
      const PORT = process.env.PORT || 3000;
      const base =
        process.env.BASE_URL ||
        process.env.RAILWAY_STATIC_URL ||
        process.env.RENDER_EXTERNAL_URL ||
        `http://localhost:${PORT}`;
      const file_url = `${base}/relatorios/${encodeURIComponent(filename)}`;
      res.json({ file_url, filename });
    });

    stream.on("error", err => {
      console.error(err);
      res.status(500).json({ error: "Falha ao escrever o arquivo." });
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erro interno ao gerar o relatório." });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API ouvindo em http://localhost:${PORT}`));
