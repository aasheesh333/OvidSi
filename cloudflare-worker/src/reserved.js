// Addresses nobody can claim. A page that already had one before the word was listed keeps it.

const words = (text) => text.trim().split(/\s+/);

export const RESERVED = new Set(words(`
  www api app admin site pages page home index root host server worker workers cloudflare
  account accounts login signin signup logout register auth oauth sso user users profile me my dashboard console panel
  pay payment payments paid pro premium checkout billing invoice invoices order orders refund refunds price pricing unlock upgrade
  privacy terms legal contact about help support status docs blog news press careers faq feedback report abuse security delete
  static assets asset cdn img image images media photo photos files file download downloads upload uploads font fonts art
  mail email smtp imap pop pop3 mx ns ns1 ns2 dns webmail send bounce cf-bounce autodiscover autoconfig mta-sts postmaster webmaster hostmaster noreply
  dev staging stage beta alpha test testing preview demo sample example template templates gallery catalog catalogue webhook webhooks
  ovidsi official team staff moderator system android ios play store
`));

/** Words used to trick people into paying or signing in. */
export const MISLEADING = new Set(words(`
  bank banking sbi hdfc icici axis rbi paytm phonepe gpay googlepay upi kyc aadhaar aadhar otp razorpay paypal
  google facebook instagram whatsapp amazon flipkart netflix apple microsoft govt gov police lottery loan crypto bitcoin casino betting
`));

/** Kept short on purpose: whole words only, so that real names are never refused. */
export const RUDE = new Set(words(`
  fuck fucker fucking shit bitch bastard asshole cunt whore slut porn porno xxx nude nudes sexy rape nazi hitler
  nigger nigga faggot chutiya chutia madarchod behenchod bhenchod bhosdike bhosadike gaand harami kutta kutiya randi
`));
