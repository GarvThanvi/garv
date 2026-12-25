/**
 * Runs in the head. Browsers inside apps (X, Instagram, LinkedIn) aren't allowed to sign in to Gmail and may ignore links
 * that ask for a new tab, so there email opens the mail app and other links open in place.
 */
export const inAppScript = `if(/Twitter|FBA[NV]|Instagram|LinkedInApp|; wv\\)/.test(navigator.userAgent))document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[target=_blank]");if(!a)return;a.target="_self";if(a.hostname=="mail.google.com")a.href="mailto:"+new URL(a.href).searchParams.get("to")},true)`;

/** Opens a new Gmail message in the browser, instead of the device's default mail app. */
export const gmailTo = (email: string) => `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`;
