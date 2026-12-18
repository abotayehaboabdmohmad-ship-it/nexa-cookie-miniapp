/* NetPass clone — editable site content and local key registry. */
window.NETPASS_CONFIG = {
  site: {
    name: "My NetPass",
    online: true,
    theme: "dark",
    storagePrefix: "netpass_clone_v1",
    // Keys accepted by the local clone. Replace or add entries freely.
    // expiresAt mirrors the live card expiry for HILLA38-GMMY-X2Z5-8ABM (01/14/2027).
    keys: {
      "HILLA38-GMMY-X2Z5-8ABM": {
        planDays: 30,
        teir: "Premium 30 Days",
        secretNumber: "HILLA38-GMMY-X2Z5-8ABM",
        securityCode: "860",
        activatedAt: 1797339472388,
        expiresAt: 1799931472388,
        initialUsed: 15
      }
    }
  },
  content: {
    siteName: "My NetPass",
    watchTutorial: "Watch Tutorial",
    siteOnline: "Website Online",
    siteOffline: "Website Offline",
    helpLabel: "Help",
    themeToLight: "Switch to light mode",
    themeToDark: "Switch to dark mode",
    seller: "Seller",
    admin: "Admin",
    pillText: "Premium 30 Days",
    lockedPillText: "PREMIUM 12 MONTHS",
    headingStart: "Unlock Your ",
    headingHighlight: "Premium Access",
    subtitle: "Enter your access key to instantly reveal your secure access card.",
    step1Title: "Enter Access Key",
    step1Description: "Enter the access key provided to you to reveal your access card.",
    cdkKeyLabel: "Access Key",
    cdkKeyPlaceholder: "Enter your access key",
    verifyButtonLabel: "Reveal My Access",
    verifyingLabel: "Verifying...",
    step1FooterNote: "Your access card appears instantly after verification",
    errorEmptyKey: "Please enter your access key.",
    errorVerifyFailed: "We could not verify this access key. Please check it and try again.",
    errorVerifyTitle: "Verification Failed",
    errorNetwork: "Network error. Please check your connection and try again.",
    tryAgain: "Try again",
    myKeysTitle: "My Keys",
    myKeysSubtitle: "Saved on this phone for quick access.",
    openLabel: "Open",
    removeLabel: "Remove",
    daysLeft: "{n} days left",
    hoursLeft: "{n} hours left",
    expiredLabel: "Expired",
    tutorial: "Tutorial",
    tutorialTitleA: "How to use ",
    tutorialTitleB: "your access",
    tutorialSubtitle: "Watch the guide for your phone.",
    iosTitle: "iOS Tutorial",
    iosSub: "iPhone & iPad",
    androidTitle: "Android Tutorial",
    androidSub: "Android phones",
    eduNotice: "For educational purposes only",
    fullScreen: "Full screen",
    shareVideo: "Share video",
    copied: "Copied!",
    linkCopied: "Link copied",
    faqBadge: "FAQ",
    faqTitle: "Frequently asked questions",
    faq: [
      {
        q: "How do I open my card again?",
        a: "Enter the same access key again, or tap it under My Keys on this phone. Your card opens right away."
      },
      {
        q: "When can I claim again after reaching the limit?",
        a: "When you reach your limit, the Claim button shows a countdown. When it reaches zero, you can claim again."
      },
      {
        q: "My link does not work. What should I do?",
        a: "Links expire after a short time. Claim a new link and open it right away. If it still does not work, message our support team."
      },
      {
        q: "How long does my access last?",
        a: "Your access lasts for the plan shown on your card, counted from the first time you opened it. The card shows how much time is left."
      },
      {
        q: "Can I share my access key?",
        a: "No. Anyone with your access key can open your card and use your claims. Keep it private."
      }
    ],
    footerText: "Your access is activated with your access key.",
    // access card
    cardActiveLabel: "Active",
    cardExpiredLabel: "Expired",
    cardSecureAccessLabel: "Secure Access",
    cardSecretLabel: "Your Secret Number",
    cardExpiryLabel: "Expiry Date",
    cardTimeLeftLabel: "Time Left",
    cardLiveLabel: "(Live)",
    cardEndedLabel: "(Ended)",
    cardSecurityLabel: "Security Code",
    cardStatusActive: "Your access is active and secure",
    cardStatusExpired: "Your access has expired",
    cardActiveWord: "active",
    cardExpiredWord: "expired",
    anotherCodeLabel: "Enter another access key",
    dragHint: "Drag the card to spin it 360°",
    copySecretLabel: "Copy secret number",
    planLabel: "{n} Plan",
    premiumBadge: "Premium 12M",
    cardBackBrand: "NETFLIX",
    cardBackSub: "Premium Access Card",
    // claim
    claimTitle: "GET YOUR LOGIN LINK ",
    claimPercent: "100",
    claimButtonLabel: "Claim Now",
    claimNote: "Open your exclusive referral link and get your account ",
    claimLoadingLabel: "Getting link...",
    claimExpiryTitle: "Access expires",
    claimCountdownTemplate: "Ends in {time}",
    claimExpiryEnded: "Expired",
    claimDeviceMobile: "Mobile",
    claimDeviceTv: "TV",
    claimDevicePc: "PC",
    claimCopyLabel: "Copy",
    claimCopiedLabel: "Copied",
    claimOpenLabel: "Open",
    claimReadyLabel: "Ready",
    claimLimitReached: "Claim limit reached",
    claimLeftLabel: "left",
    claimLimitRefillsLabel: "Limit refills in",
    claimRefillSub: "Every 24h from card activation",
    claimDailyLimit: 15,
    claimLinkTtlMs: 900000,
    claimLockNote: "{left} of {limit} claims left before a 24h refill",
    claimOneAtATime: "Claim one device at a time",
    claimExpiredError: "Your access card has expired.",
    claimIcon: "assets/img/icon-3d-web.webp",
    claimDevices: [
      {
        key: "mobile",
        label: "Mobile",
        hint: "Phone & tablet",
        icon: "assets/img/icon-3d-phone.webp",
        video: "public/media/device-mobile.mp4"
      },
      {
        key: "tv",
        label: "TV",
        hint: "Smart TV",
        icon: "assets/img/Hello_world_project.jpeg",
        photo: "cx-photo-tv"
      },
      {
        key: "pc",
        label: "PC",
        hint: "Desktop browser",
        icon: "assets/img/icon-pc-display.jpeg",
        photo: "cx-photo-pc"
      }
    ],
    paymentIssueLabel: "Payment issue tutorial",
    paymentIssueSub: "Watch how to fix payment problems",
    paymentIssueVideo: "public/media/payment-issue.mp4",
    // chat
    chatTitle: "Support Team",
    chatHeaderText: "Online now, we usually reply in minutes",
    chatSub: "Online now, we usually reply in minutes",
    chatAgent: "Elie",
    chatAgentAvatar: "assets/img/Clawd__Coffee.jpeg",
    chatWelcome: "Hi! I'm Elie, here to help with access keys, referral codes, token delivery, or anything else. Send us a message.",
    chatFooter: "Never share passwords. Our staff will never ask for them.",
    chatPlaceholder: "Type your message...",
    chatSend: "Send",
    chatHumanLabel: "Talk to a human",
    chatHumanHint: "Turn on to chat with our team instead of the AI.",
    chatHumanHintOn: "AI is off. Please wait for the team reply.",
    chatChips: [
      "How do I use my access key?",
      "How do I buy access keys?",
      "How do I top up with USDT?"
    ],
    chatAutoReply: "Thanks for your message! Our team will get back to you shortly.",
    // notices
    sellerNoticeTitle: "Seller Panel",
    sellerNoticeBody: "The seller panel is not connected in this local clone.",
    adminNoticeTitle: "Admin Panel",
    adminNoticeBody: "The admin panel is not connected in this local clone.",
    closeLabel: "Close",
    // card action toast
    copiedSecret: "Secret number copied.",
    shareCopied: "Video link copied."
  }
};
