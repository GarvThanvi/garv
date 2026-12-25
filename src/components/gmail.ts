/** Opens a new Gmail message in the browser, instead of the device's default mail app. */
export const gmailTo = (email: string) => `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`;
