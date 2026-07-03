const nodemailer = require("nodemailer");
require("dotenv").config();

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) {
    console.warn(
      "[email] SMTP not configured — emails will be logged to console instead of sent."
    );
    return null;
  }
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  return transporter;
}

/**
 * Sends an email. Falls back to console logging if SMTP is not configured,
 * so the rest of the app keeps working in local/dev environments without
 * blocking on email setup.
 */
async function sendEmail({ to, subject, text, html }) {
  const t = getTransporter();
  if (!t) {
    console.log(`[email:mock] To: ${to} | Subject: ${subject}\n${text}`);
    return { mocked: true };
  }
  try {
    const info = await t.sendMail({
      from: process.env.EMAIL_FROM || process.env.SMTP_USER,
      to,
      subject,
      text,
      html: html || `<p>${text}</p>`,
    });
    return info;
  } catch (err) {
    console.error("[email] Failed to send:", err.message);
    // Do not throw — email failures should never break the main request flow.
    return { error: err.message };
  }
}

async function sendStatusChangeEmail({ to, complaintId, category, status, note }) {
  return sendEmail({
    to,
    subject: `Complaint #${complaintId} status updated: ${status}`,
    text: `Your complaint (#${complaintId} - ${category}) status has changed to "${status}".${
      note ? `\n\nNote from admin: ${note}` : ""
    }\n\nLog in to the resident portal to view full history.`,
  });
}

async function sendImportantNoticeEmail({ to, title, content }) {
  return sendEmail({
    to,
    subject: `[Important Notice] ${title}`,
    text: `${content}\n\nThis is an important notice posted on the society notice board.`,
  });
}

module.exports = { sendEmail, sendStatusChangeEmail, sendImportantNoticeEmail };
