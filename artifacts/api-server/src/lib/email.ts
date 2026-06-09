import nodemailer from "nodemailer";
import { logger } from "./logger";

interface InvitationData {
  email: string;
  name: string;
  role: string;
  signUpUrl: string;
}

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

export async function sendInvitationEmail(data: InvitationData): Promise<void> {
  const from = process.env["SMTP_FROM"] ?? process.env["SMTP_USER"];

  if (!isSmtpConfigured()) {
    logger.info({ to: data.email }, "SMTP not configured — skipping invitation email");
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
        <p style="margin: 0 0 16px; font-size: 16px;">Hi ${data.name},</p>
        <p style="margin: 0 0 8px; color: #374151; line-height: 1.6;">
          You've been added to the Canada Soccer Coach Developer Hub as <strong>${data.role}</strong>.
        </p>
        <p style="margin: 0 0 24px; color: #374151; line-height: 1.6;">
          Click the button below to set up your account. The link expires in 30 days.
        </p>
        <div style="text-align: center; margin-bottom: 24px;">
          <a href="${data.signUpUrl}"
             style="display: inline-block; background: #CA1515; color: white; text-decoration: none;
                    padding: 12px 28px; border-radius: 6px; font-weight: 600; font-size: 15px;">
            Set up my account
          </a>
        </div>
        <p style="color: #6b7280; font-size: 12px; margin: 0; word-break: break-all;">
          If the button doesn't work, copy this link into your browser:<br/>
          <a href="${data.signUpUrl}" style="color: #CA1515;">${data.signUpUrl}</a>
        </p>
      </div>
    </div>
  `;

  try {
    await transport.sendMail({
      from,
      to: data.email,
      subject: "You've been invited to Canada Soccer Coach Developer Hub",
      html,
    });
    logger.info({ to: data.email }, "Invitation email sent");
  } catch (err) {
    logger.error({ err, to: data.email }, "Failed to send invitation email");
    throw err;
  }
}

export async function sendSignInEmail(data: { email: string; name: string; signInUrl: string }): Promise<void> {
  const from = process.env["SMTP_FROM"] ?? process.env["SMTP_USER"];

  if (!isSmtpConfigured()) {
    logger.info({ to: data.email }, "SMTP not configured — skipping sign-in email");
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
        <p style="margin: 0 0 16px; font-size: 16px;">Hi ${data.name},</p>
        <p style="margin: 0 0 24px; color: #374151; line-height: 1.6;">
          Your account for the Canada Soccer Coach Developer Hub is already set up.
          Click the button below to sign in.
        </p>
        <div style="text-align: center; margin-bottom: 24px;">
          <a href="${data.signInUrl}"
             style="display: inline-block; background: #CA1515; color: white; text-decoration: none;
                    padding: 12px 28px; border-radius: 6px; font-weight: 600; font-size: 15px;">
            Sign in
          </a>
        </div>
        <p style="color: #6b7280; font-size: 12px; margin: 0; word-break: break-all;">
          If the button doesn't work, copy this link:<br/>
          <a href="${data.signInUrl}" style="color: #CA1515;">${data.signInUrl}</a>
        </p>
      </div>
    </div>
  `;

  try {
    await transport.sendMail({
      from,
      to: data.email,
      subject: "Sign in to Canada Soccer Coach Developer Hub",
      html,
    });
    logger.info({ to: data.email }, "Sign-in reminder email sent");
  } catch (err) {
    logger.error({ err, to: data.email }, "Failed to send sign-in email");
    throw err;
  }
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
