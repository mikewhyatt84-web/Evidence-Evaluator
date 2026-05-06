import nodemailer from "nodemailer";
import { logger } from "./logger";

interface AssessmentNotificationData {
  evaluatorEmail: string;
  evaluatorName: string;
  subjectName: string;
  frameworkName: string;
  course: string;
  province: string;
  date: string;
  assessmentId: string;
}

function isSmtpConfigured(): boolean {
  return Boolean(
    process.env["SMTP_HOST"] &&
      process.env["SMTP_USER"] &&
      process.env["SMTP_PASS"],
  );
}

function createTransport() {
  return nodemailer.createTransport({
    host: process.env["SMTP_HOST"],
    port: Number(process.env["SMTP_PORT"] ?? 587),
    secure: process.env["SMTP_SECURE"] === "true",
    auth: {
      user: process.env["SMTP_USER"],
      pass: process.env["SMTP_PASS"],
    },
  });
}

export async function sendAssessmentCreatedNotification(
  data: AssessmentNotificationData,
): Promise<void> {
  const from = process.env["SMTP_FROM"] ?? process.env["SMTP_USER"];

  if (!isSmtpConfigured()) {
    logger.info(
      {
        to: data.evaluatorEmail,
        subject: data.subjectName,
        assessmentId: data.assessmentId,
      },
      "SMTP not configured — skipping email notification (set SMTP_HOST, SMTP_USER, SMTP_PASS to enable)",
    );
    return;
  }

  const transport = createTransport();

  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
      <div style="background: #CA1515; padding: 24px 32px; border-radius: 8px 8px 0 0;">
        <h1 style="color: white; margin: 0; font-size: 20px; font-weight: 700;">
          Canada Soccer Coach Developer Hub
        </h1>
      </div>
      <div style="background: #ffffff; padding: 32px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
        <p style="margin: 0 0 16px; font-size: 16px;">Hi ${data.evaluatorName},</p>
        <p style="margin: 0 0 24px; color: #374151; line-height: 1.6;">
          A new assessment has been created and assigned to you as Master Coach Developer.
        </p>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
          <tr>
            <td style="padding: 10px 16px; background: #f9fafb; border: 1px solid #e5e7eb; font-weight: 600; width: 40%; font-size: 14px;">Learning Facilitator / Coach Developer</td>
            <td style="padding: 10px 16px; border: 1px solid #e5e7eb; font-size: 14px;">${data.subjectName}</td>
          </tr>
          <tr>
            <td style="padding: 10px 16px; background: #f9fafb; border: 1px solid #e5e7eb; font-weight: 600; font-size: 14px;">Framework</td>
            <td style="padding: 10px 16px; border: 1px solid #e5e7eb; font-size: 14px;">${data.frameworkName}</td>
          </tr>
          <tr>
            <td style="padding: 10px 16px; background: #f9fafb; border: 1px solid #e5e7eb; font-weight: 600; font-size: 14px;">Course</td>
            <td style="padding: 10px 16px; border: 1px solid #e5e7eb; font-size: 14px;">${data.course || "—"}</td>
          </tr>
          <tr>
            <td style="padding: 10px 16px; background: #f9fafb; border: 1px solid #e5e7eb; font-weight: 600; font-size: 14px;">Province</td>
            <td style="padding: 10px 16px; border: 1px solid #e5e7eb; font-size: 14px;">${data.province || "—"}</td>
          </tr>
          <tr>
            <td style="padding: 10px 16px; background: #f9fafb; border: 1px solid #e5e7eb; font-weight: 600; font-size: 14px;">Observation Date</td>
            <td style="padding: 10px 16px; border: 1px solid #e5e7eb; font-size: 14px;">${data.date}</td>
          </tr>
        </table>

        <p style="color: #6b7280; font-size: 13px; margin: 0;">
          You can view and complete this assessment in the Coach Developer Hub.
        </p>
      </div>
    </div>
  `;

  try {
    await transport.sendMail({
      from,
      to: data.evaluatorEmail,
      subject: `New Assessment: ${data.subjectName} — ${data.frameworkName}`,
      html,
    });
    logger.info(
      { to: data.evaluatorEmail, assessmentId: data.assessmentId },
      "Assessment created notification sent",
    );
  } catch (err) {
    logger.error(
      { err, to: data.evaluatorEmail, assessmentId: data.assessmentId },
      "Failed to send assessment created notification",
    );
  }
}
