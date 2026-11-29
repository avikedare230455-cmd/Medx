const nodemailer = require("nodemailer");
const config = require("../config/env");

let transporter = null;

const getTransporter = () => {
  if (!transporter && config.EMAIL.USER && config.EMAIL.PASS) {
    transporter = nodemailer.createTransport({
      host: config.EMAIL.HOST,
      port: config.EMAIL.PORT,
      secure: config.EMAIL.PORT === 465,
      auth: {
        user: config.EMAIL.USER,
        pass: config.EMAIL.PASS,
      },
    });
  }
  return transporter;
};

const sendEmail = async ({ to, subject, text, html }) => {
  try {
    const mailer = getTransporter();
    if (!mailer) {
      console.log(`[Email Mock/Skip] To: ${to} | Subject: ${subject}`);
      return { success: true, mocked: true };
    }

    const info = await mailer.sendMail({
      from: `"${config.ADMIN.NAME || "Medx Clinic"}" <${config.EMAIL.FROM || config.EMAIL.USER}>`,
      to,
      subject,
      text,
      html,
    });

    console.log(`Email sent to ${to}: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error(`Failed to send email to ${to}:`, error.message);
    return { success: false, error: error.message };
  }
};

const sendBookingNotification = async (booking, action = "created") => {
  if (!booking || !booking.patient || !booking.patient.email) return;

  const patientName = booking.patient.name || "Patient";
  const doctorName = booking.doctor?.name || "Doctor";
  const bookingDate = new Date(booking.date).toLocaleDateString();
  const bookingTime = booking.time;

  let subject = `Medx: Appointment ${action.toUpperCase()} with Dr. ${doctorName}`;
  let text = `Hello ${patientName},\n\nYour appointment with Dr. ${doctorName} on ${bookingDate} at ${bookingTime} is currently ${booking.status}.\n\nThank you for choosing Medx!`;
  let html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
      <h2 style="color: #2c3e50;">Medx Healthcare Appointment</h2>
      <p>Hello <strong>${patientName}</strong>,</p>
      <p>Your appointment details:</p>
      <ul>
        <li><strong>Doctor:</strong> Dr. ${doctorName}</li>
        <li><strong>Date:</strong> ${bookingDate}</li>
        <li><strong>Time:</strong> ${bookingTime}</li>
        <li><strong>Status:</strong> <span style="font-weight: bold; color: #27ae60;">${booking.status}</span></li>
      </ul>
      <p>Thank you for choosing Medx!</p>
    </div>
  `;

  return sendEmail({
    to: booking.patient.email,
    subject,
    text,
    html,
  });
};

module.exports = {
  sendEmail,
  sendBookingNotification,
};
