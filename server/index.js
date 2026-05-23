require("dotenv").config();
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const nodemailer = require("nodemailer");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 5000;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:3000" }));
app.use(express.json());

// Multer: store resume in memory (max 5 MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(_, file, cb) {
    const allowed = [".pdf", ".doc", ".docx"];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error("Only PDF, DOC, and DOCX files are allowed."));
  },
});

// ─── Nodemailer Transport ─────────────────────────────────────────────────────
//
//  Option A – Gmail  (SMTP_SERVICE=gmail)
//  Option B – SendGrid (SMTP_HOST=smtp.sendgrid.net, SMTP_USER=apikey, SMTP_PASS=<SG key>)
//  Option C – Any SMTP (set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS)
//
//  For local testing set SMTP_SERVICE=ethereal  →  credentials auto-created.
//
async function createTransport() {
  if (process.env.SMTP_SERVICE === "ethereal") {
    const testAcc = await nodemailer.createTestAccount();
    console.log("📬 Ethereal test account:", testAcc.user);
    return nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      auth: { user: testAcc.user, pass: testAcc.pass },
    });
  }

  if (process.env.SMTP_SERVICE === "gmail") {
    return nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS, // use an App Password, not your real password
      },
    });
  }

  // Generic SMTP (SendGrid, Mailgun, AWS SES, etc.)
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.sendgrid.net",
    port: parseInt(process.env.SMTP_PORT || "587"),
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

// ─── Helper: build HTML email body ───────────────────────────────────────────
function buildHtmlEmail(plainText, senderName, senderEmail) {
  const paragraphs = plainText
    .split(/\n\n+/)
    .map((p) => `<p style="margin:0 0 16px 0;line-height:1.7">${p.replace(/\n/g, "<br/>")}</p>`)
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#f4f2ee;font-family:'Segoe UI',Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ee;padding:40px 0">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 16px rgba(0,0,0,0.08)">
        <!-- Header -->
        <tr>
          <td style="background:#c8420f;padding:28px 40px">
            <table cellpadding="0" cellspacing="0">
              <tr>
                <td style="width:36px;height:36px;background:rgba(255,255,255,0.2);border-radius:8px;text-align:center;vertical-align:middle;font-size:18px;color:#fff;font-weight:700">✉</td>
                <td style="padding-left:12px;font-family:'Segoe UI',Arial,sans-serif;font-size:18px;font-weight:600;color:#ffffff;letter-spacing:-0.02em">MailHire</td>
              </tr>
            </table>
          </td>
        </tr>
        <!-- Body -->
        <tr>
          <td style="padding:36px 40px 28px">
            <p style="margin:0 0 24px;font-size:13px;color:#9a9590;letter-spacing:0.06em;text-transform:uppercase;font-weight:600">Job Application</p>
            <div style="font-size:15px;color:#2c2a28">${paragraphs}</div>
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td style="background:#f9f7f3;padding:20px 40px;border-top:1px solid #e8e3db">
            <p style="margin:0;font-size:12px;color:#a0998f">
              Sent via <strong>MailHire</strong> on behalf of
              <a href="mailto:${senderEmail}" style="color:#c8420f;text-decoration:none">${senderName}</a>
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─── POST /api/send-email ─────────────────────────────────────────────────────
app.post("/api/send-email", upload.single("resume"), async (req, res) => {
  try {
    const { senderName, senderEmail, recruiterEmail, subject, body } = req.body;

    // Validation
    if (!senderName || !senderEmail || !recruiterEmail || !subject || !body) {
      return res.status(400).json({ error: "Missing required fields." });
    }
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRe.test(senderEmail) || !emailRe.test(recruiterEmail)) {
      return res.status(400).json({ error: "Invalid email address." });
    }

    const transport = await createTransport();

    const mailOptions = {
      from: `"${senderName}" <${process.env.SMTP_USER || senderEmail}>`,
      replyTo: senderEmail,
      to: recruiterEmail,
      subject,
      text: body,
      html: buildHtmlEmail(body, senderName, senderEmail),
    };

    // Attach resume if provided
    if (req.file) {
      mailOptions.attachments = [
        {
          filename: req.file.originalname,
          content: req.file.buffer,
          contentType: req.file.mimetype,
        },
      ];
    }

    const info = await transport.sendMail(mailOptions);

    // Ethereal preview URL (dev only)
    const previewUrl = nodemailer.getTestMessageUrl(info);

    console.log(`✅ Email sent → ${recruiterEmail} | MsgID: ${info.messageId}`);
    if (previewUrl) console.log(`🔗 Preview: ${previewUrl}`);

    res.json({
      success: true,
      messageId: info.messageId,
      ...(previewUrl ? { previewUrl } : {}),
    });
  } catch (err) {
    console.error("❌ Send error:", err.message);
    res.status(500).json({ error: err.message || "Failed to send email." });
  }
});

// ─── Health check ─────────────────────────────────────────────────────────────
app.get("/api/health", (_, res) => res.json({ status: "ok" }));

app.listen(PORT, () => {
  console.log(`🚀 MailHire server running on http://localhost:${PORT}`);
  console.log(`📧 SMTP mode: ${process.env.SMTP_SERVICE || "custom SMTP"}`);
});
