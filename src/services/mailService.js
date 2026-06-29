import nodemailer from "nodemailer";
import { HttpError } from "../utils/httpError.js";

const isGraphConfigured = () =>
  Boolean(
    process.env.MS_TENANT_ID?.trim() &&
      process.env.MS_CLIENT_ID?.trim() &&
      process.env.MS_CLIENT_SECRET?.trim() &&
      process.env.MS_SENDER_EMAIL?.trim()
  );

const getMissingEnv = (keys) =>
  keys.filter((key) => !process.env[key] || !process.env[key].trim());

const getTransportConfig = () => {
  const missingEnv = getMissingEnv([
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_USER",
    "SMTP_PASS",
    "SMTP_FROM",
  ]);

  if (missingEnv.length > 0) {
    throw new HttpError(
      500,
      `Missing email configuration: ${missingEnv.join(", ")}`
    );
  }

  return {
    host: process.env.SMTP_HOST.trim(),
    port: Number(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER.trim(),
      pass: process.env.SMTP_PASS.replace(/\s/g, ""),
    },
  };
};

const getGraphAccessToken = async () => {
  const tokenUrl = `https://login.microsoftonline.com/${process.env.MS_TENANT_ID.trim()}/oauth2/v2.0/token`;
  const body = new URLSearchParams({
    client_id: process.env.MS_CLIENT_ID.trim(),
    client_secret: process.env.MS_CLIENT_SECRET.trim(),
    scope: "https://graph.microsoft.com/.default",
    grant_type: "client_credentials",
  });

  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || !data.access_token) {
    throw new HttpError(
      500,
      data.error_description || "Failed to get Microsoft Graph access token."
    );
  }

  return data.access_token;
};

const sendWithGraph = async ({ to, otp }) => {
  const accessToken = await getGraphAccessToken();
  const sender = process.env.MS_SENDER_EMAIL.trim();
  const sendMailUrl = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(
    sender
  )}/sendMail`;

  const response = await fetch(sendMailUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: {
        subject: "NEO Admin Password Reset OTP",
        body: {
          contentType: "HTML",
          content: `
            <div style="font-family: Arial, sans-serif;">
              <h2>Password Reset OTP</h2>
              <p>Your Neo admin password reset OTP is:</p>
              <h1 style="letter-spacing: 4px;">${otp}</h1>
              <p>This OTP expires in 10 minutes.</p>
            </div>
          `,
        },
        toRecipients: [
          {
            emailAddress: {
              address: to,
            },
          },
        ],
      },
      saveToSentItems: true,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    console.error("Microsoft Graph sendMail error:", errorBody);
    throw new HttpError(500, "Failed to send OTP email with Microsoft Graph.");
  }

  return { messageId: "microsoft-graph-sendmail" };
};

const sendWithSmtp = async ({ to, otp }) => {
  const transporter = nodemailer.createTransport(getTransportConfig());

  await transporter.verify();
  console.log("SMTP connection verified");

  const info = await transporter.sendMail({
    from: process.env.SMTP_FROM.trim(),
    to,
    subject: "NEO Admin Password Reset OTP",
    text: `Your NEO admin password reset OTP is ${otp}. It expires in 10 minutes.`,
    html: `
      <div style="font-family: Arial, sans-serif;">
        <h2>Password Reset OTP</h2>
        <p>Your Neo admin password reset OTP is:</p>
        <h1 style="letter-spacing: 4px;">${otp}</h1>
        <p>This OTP expires in 10 minutes.</p>
      </div>
    `,
  });

  console.log("Email sent:", info.messageId);
  return info;
};

export const sendAdminPasswordOtp = async ({ to, otp }) => {
  try {
    if (isGraphConfigured()) {
      return await sendWithGraph({ to, otp });
    }

    return await sendWithSmtp({ to, otp });
  } catch (error) {
    if (error instanceof HttpError) {
      throw error;
    }

    console.error("Email send error:", error);

    if (error?.response?.includes("5.7.139")) {
      throw new HttpError(
        500,
        "Outlook rejected SMTP login because basic authentication is disabled for this account. Configure Microsoft Graph env vars instead of SMTP password login."
      );
    }

    if (error?.code === "EAUTH" || error?.responseCode === 535) {
      throw new HttpError(
        500,
        "Email login failed. Use the full email address as SMTP_USER and the account password or app password as SMTP_PASS."
      );
    }

    throw new HttpError(500, "Failed to send OTP email.");
  }
};
