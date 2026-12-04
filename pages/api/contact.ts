import type { NextApiRequest, NextApiResponse } from "next";
import nodemailer from "nodemailer";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  // Allow GET request for testing
  if (req.method === "GET") {
    return res.status(200).json({ message: "The route works" });
  }

  // Only allow POST requests
  if (req.method !== "POST") {
    return res.status(405).json({ message: "Method Not Allowed" });
  }

  // Destructure the request body
  const { name, email, subject, message } = req.body;

  // Basic validation to ensure required fields are provided
  if (!name || !email || !subject || !message) {
    return res.status(400).json({ message: "Missing required fields" });
  }

  // Set up the email transporter using Gmail (or another SMTP service)
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  // Verify transporter configuration
  try {
    await transporter.verify(); // Verifies if the transporter can be connected to the service
  } catch (error) {
    console.error("Error verifying transporter:", error);
    return res
      .status(500)
      .json({ message: "Failed to verify email transporter." });
  }

  try {
    // Send email
    await transporter.sendMail({
      from: process.env.EMAIL_USER, // Use your verified email as 'from'
      to: "mosespeter620@gmail.com", // Your email address where the form submissions should be sent
      subject: `Contact Form Submission: ${subject}`,
      text: `Name: ${name}\nEmail: ${email}\nMessage:\n${message}`,
    });

    // If email is sent successfully
    return res.status(200).json({ message: "Email sent successfully!" });
  } catch (error) {
    // Handle error during email sending
    console.error("Error sending email:", error);
    return res.status(500).json({ message: "Failed to send email." });
  }
}
