export const demoSamples = {
  text: [
    {
      label: "Fake KYC + suspension",
      text: "Dear customer, your SBI account will be blocked today. Complete KYC immediately: http://sbi-kyc-verify.top/update. Call 9876543210 if the link does not open.",
      category: "KYC fraud",
    },
    {
      label: "OTP theft call",
      text: "Sir, I am calling from HDFC Bank. Your account is under verification. Please share the 6 digit OTP you received so I can complete the process. Do not disconnect the call.",
      category: "OTP theft",
    },
    {
      label: "UPI collect trap",
      text: "You have received a payment request of Rs 9,999 from Rahul. Approve the request and enter your UPI PIN to receive the money into your account.",
      category: "UPI fraud",
    },
    {
      label: "Courier / customs",
      text: "India Post: Your parcel is held at customs for illegal items. Pay clearance fee Rs 1,250 within 12 hours at http://indiapost-clear.top/pay or a police case will be filed.",
      category: "Courier fraud",
    },
    {
      label: "Hinglish KYC",
      text: "Aapka account 24 ghante mein band ho jayega. Turant KYC update karein is link par: http://kyc-update-bank.top warna account freeze ho jayega.",
      category: "Hinglish KYC",
    },
    {
      label: "Legitimate bank alert",
      text: "Dear customer, Rs 5,000.00 has been debited from A/c XX1234 on 10-12-25 to UPI/Rahul. Available balance Rs 12,300. -SBI",
      category: "Legitimate alert",
    },
    {
      label: "Legitimate OTP notice",
      text: "Your OTP for login is 482913. Do not share it with anyone. -HDFC Bank",
      category: "Legitimate OTP",
    },
  ],
  url: [
    { label: "Lookalike bank domain", url: "http://sbi-kyc-verify.top/update", category: "Suspicious" },
    { label: "Phishing login path", url: "https://hdfc-netbanking-login.xyz/secure/verify", category: "Suspicious" },
    { label: "URL shortener", url: "http://bit.ly/3xample", category: "Shortened" },
    { label: "IP address host", url: "http://192.168.10.24:8080/pay/upi", category: "IP host" },
    { label: "Official bank site", url: "https://www.onlinesbi.sbi/", category: "Official" },
    { label: "Official cybercrime portal", url: "https://cybercrime.gov.in/", category: "Official" },
  ],
};

export const securityTips = [
  {
    title: "Never share an OTP or UPI PIN",
    text: "A UPI PIN is only needed to send money. No bank officer, delivery agent or customer-care agent needs your OTP.",
  },
  {
    title: "Open your bank app, not the link",
    text: "If a message says your account is blocked, open the official app or type the bank's address yourself.",
  },
  {
    title: "Treat urgency as a warning",
    text: "Scammers create deadlines. Slow down when a message says 'within 10 minutes' or 'today only'.",
  },
  {
    title: "Remote access means remote control",
    text: "AnyDesk, TeamViewer or screen sharing gives a stranger your screen. No genuine support agent needs it for a refund.",
  },
  {
    title: "Verify with a known number",
    text: "Call the number on your card or the official website, never the number in the message.",
  },
];

export const demoAudio = {
  src: "/demo/scam-call-demo.wav",
  title: "Synthetic scam call — bank KYC",
  description:
    "A synthetic recording generated for the demo. It claims to be from a bank and asks for an OTP. Not a real call.",
};
