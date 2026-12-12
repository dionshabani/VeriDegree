import PDFDocument from "pdfkit";
import QRCode from "qrcode";
export async function certificateBytes(record, url, lang = "en") {
  const sq = lang === "sq";
  const qr = await QRCode.toBuffer(url, { width: 200, margin: 1 });
  const doc = new PDFDocument({
    size: "A4",
    layout: "landscape",
    margin: 48,
    info: { Title: `VeriDegree ${record.credentialId}` },
  });
  const chunks = [];
  const completed = new Promise((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  doc.rect(22, 22, 798, 551).lineWidth(1).stroke("#9ab5a9");
  doc
    .fillColor("#123b31")
    .font("Helvetica-Bold")
    .fontSize(20)
    .text("VeriDegree", 48, 48);
  doc
    .font("Helvetica")
    .fontSize(11)
    .text(
      record.demonstration
        ? "DEMONSTRATION ONLY - NOT AN ACADEMIC AWARD"
        : sq
          ? "KREDENCIAL AKADEMIK DIGJITAL"
          : "DIGITAL ACADEMIC CREDENTIAL",
      48,
      82,
    );
  doc.fontSize(14).text(record.payload.issuer.name, 48, 118, { width: 680 });
  doc
    .fontSize(12)
    .fillColor("#5b7167")
    .text(
      sq ? "Ky dokument vërteton se" : "This document certifies that",
      48,
      164,
    );
  doc
    .font("Helvetica-Bold")
    .fontSize(27)
    .fillColor("#123b31")
    .text(record.payload.holder.name, 48, 190, {
      width: 610,
      height: 70,
      ellipsis: true,
    });
  doc
    .font("Helvetica")
    .fontSize(15)
    .text(record.payload.qualification.title, 48, 270, {
      width: 570,
      height: 40,
      ellipsis: true,
    });
  doc.fontSize(13).text(record.payload.qualification.field, 48, 314, {
    width: 570,
    height: 34,
    ellipsis: true,
  });
  doc
    .fontSize(10)
    .text(
      `${sq ? "Data e diplomimit" : "Graduated"}: ${record.payload.graduatedAt}`,
      48,
      355,
    );
  doc.text(
    `${sq ? "Data e lëshimit" : "Issued"}: ${record.payload.issuedAt}`,
    48,
    375,
  );
  doc.text(
    `${sq ? "Statusi në shkarkim" : "Status at download"}: ${record.status.toUpperCase()}`,
    48,
    395,
  );
  doc.image(qr, 668, 330, { width: 115 });
  doc
    .fontSize(9)
    .text(
      sq ? "Skanoni për statusin aktual" : "Scan for current status",
      648,
      452,
      { width: 150, align: "center" },
    );
  doc.fontSize(9).fillColor("#5b7167").text(record.credentialId, 48, 465);
  doc.text(record.tarId, 48, 487, { width: 700 });
  doc
    .fontSize(8)
    .text(
      sq
        ? "Verifikoni statusin aktual në lidhjen e ndarjes. Lidhja mund të skadojë ose çaktivizohet."
        : "Check the current status using the sharing link. The link can expire or be disabled.",
      48,
      530,
      { width: 700 },
    );
  doc.end();
  return completed;
}

export async function certificate(record, url, res, lang = "en") {
  const bytes = await certificateBytes(record, url, lang);
  res
    .type("application/pdf")
    .set(
      "Content-Disposition",
      `attachment; filename="${record.credentialId}.pdf"`,
    )
    .send(bytes);
}
