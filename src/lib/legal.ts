// Privacy Policy and Terms of Service text in every interface language. Draft wording until the
// organisation reviews it; the pages show a notice saying so.

import type { Locale } from './i18n';

export const LEGAL_CONTACT = 'techsorcerer24@gmail.com';
/** When the text last changed (shown as "Last updated"). */
export const LEGAL_UPDATED = '2026-12-30';

export type LegalSection = { heading: string; body?: string[]; list?: string[] };
export type LegalDoc = { title: string; intro: string; sections: LegalSection[] };
export type LegalKind = 'privacy' | 'terms';

const privacy: Record<Locale, LegalDoc> = {
  en: {
    title: 'Privacy Policy',
    intro:
      'Daily Vedic Life is a daily spiritual companion run by Bangladesh Agniveer ("we", "us"). This policy explains what information the website and the mobile app collect, why, and the choices you have.',
    sections: [
      {
        heading: 'Information we collect',
        list: [
          'Sign-in details: your email address or mobile phone number, used to send one-time codes (OTP). If you sign in with Google or Apple, we receive your name and email address from them.',
          'Profile: your name, photo (if you add one), language, region, time zone, tradition and display preferences such as theme and text size.',
          'Practice records: your upasona and sandhya logs, daily tracker entries, journal notes, reading progress, saved items, quiz and Sanskrit learning results and certificates.',
          'Membership, donations and payments: the amount, currency, payment method (such as bKash, Nagad, Rocket or bank), the transaction ID and payer account you enter, the date, and any note. Membership records include your member number, dues and payment history.',
          'Community activity: forum posts and replies, event registrations, temple submissions, pandit bookings and questions you ask the learning assistant.',
          'Device and usage data: notification tokens if you turn on push notifications, basic technical logs (IP address, browser or device type) for security, and usage statistics only if you allow analytics.',
        ],
      },
      {
        heading: 'How we use it',
        list: [
          'To sign you in, keep your account secure and prevent abuse.',
          'To provide the features you use: reminders, practice history, progress, certificates and receipts.',
          'To check payments you report against our statements, issue receipts and keep accounts of donations and membership dues.',
          'To send messages you asked for or that concern your membership, such as dues reminders and event updates. Authorised volunteers may contact members by SMS or WhatsApp from their own phones.',
          'To improve the app using aggregated statistics.',
        ],
      },
      {
        heading: 'Sharing',
        body: [
          'We do not sell your personal information. We share it only with service providers that run the app for us (hosting, email and SMS delivery, push notifications, payment and storage services), with authorised organisation staff who need it for their role, or when the law requires it.',
          'Links you choose to share, such as a certificate verification link or a shared list of baby names, can be opened by anyone who has the link.',
        ],
      },
      {
        heading: 'Keeping and deleting your data',
        body: [
          'We keep your information while your account is active. You can edit your profile at any time and ask us to delete your account. Records of donations and payments may be kept for as long as accounting or legal rules require.',
        ],
      },
      {
        heading: 'Security',
        body: ['Data is sent over encrypted connections and access is limited to people who need it. No system is perfectly secure, so please keep your phone and email account safe.'],
      },
      {
        heading: 'Children',
        body: ['The children\'s section is meant to be used with a parent or guardian. Accounts should be created by an adult.'],
      },
      {
        heading: 'Changes',
        body: ['We may update this policy. The date at the top shows the latest version; important changes will be announced in the app.'],
      },
      {
        heading: 'Contact',
        body: [`For questions about privacy or to request access to or deletion of your data, email ${LEGAL_CONTACT}.`],
      },
    ],
  },
  bn: {
    title: 'গোপনীয়তা নীতি',
    intro:
      'Daily Vedic Life বাংলাদেশ অগ্নিবীর ("আমরা") পরিচালিত একটি দৈনিক আধ্যাত্মিক সঙ্গী। এই নীতিতে ওয়েবসাইট ও মোবাইল অ্যাপ কী তথ্য সংগ্রহ করে, কেন করে এবং আপনার কী কী বেছে নেওয়ার সুযোগ আছে তা বলা হয়েছে।',
    sections: [
      {
        heading: 'আমরা কী তথ্য সংগ্রহ করি',
        list: [
          'সাইন-ইনের তথ্য: আপনার ইমেইল ঠিকানা বা মোবাইল নম্বর, যাতে এককালীন কোড (OTP) পাঠানো যায়। Google বা Apple দিয়ে সাইন ইন করলে তাদের কাছ থেকে আপনার নাম ও ইমেইল পাই।',
          'প্রোফাইল: আপনার নাম, ছবি (যোগ করলে), ভাষা, অঞ্চল, সময় অঞ্চল, সম্প্রদায় এবং থিম ও লেখার আকারের মতো পছন্দ।',
          'সাধনার রেকর্ড: উপাসনা ও সন্ধ্যার হিসাব, দৈনিক ট্র্যাকার, জার্নালের নোট, পড়ার অগ্রগতি, সংরক্ষিত বিষয়, কুইজ ও সংস্কৃত শেখার ফল এবং সনদপত্র।',
          'সদস্যপদ, দান ও পেমেন্ট: পরিমাণ, মুদ্রা, পেমেন্টের মাধ্যম (যেমন বিকাশ, নগদ, রকেট বা ব্যাংক), আপনার দেওয়া ট্রানজেকশন আইডি ও প্রেরকের অ্যাকাউন্ট, তারিখ ও কোনো নোট। সদস্যপদের রেকর্ডে সদস্য নম্বর, চাঁদা ও পেমেন্টের ইতিহাস থাকে।',
          'সংগঠনের কাজ: ফোরামের পোস্ট ও উত্তর, অনুষ্ঠানে নিবন্ধন, মন্দিরের তথ্য জমা, পুরোহিত বুকিং এবং শেখার সহায়ককে করা প্রশ্ন।',
          'ডিভাইস ও ব্যবহারের তথ্য: পুশ নোটিফিকেশন চালু করলে তার টোকেন, নিরাপত্তার জন্য সাধারণ প্রযুক্তিগত লগ (IP ঠিকানা, ব্রাউজার বা ডিভাইসের ধরন), এবং আপনি অনুমতি দিলে ব্যবহারের পরিসংখ্যান।',
        ],
      },
      {
        heading: 'আমরা তথ্য কীভাবে ব্যবহার করি',
        list: [
          'আপনাকে সাইন ইন করাতে, অ্যাকাউন্ট নিরাপদ রাখতে ও অপব্যবহার ঠেকাতে।',
          'আপনার ব্যবহৃত সুবিধাগুলো দিতে: রিমাইন্ডার, সাধনার ইতিহাস, অগ্রগতি, সনদপত্র ও রসিদ।',
          'আপনার জানানো পেমেন্ট আমাদের স্টেটমেন্টের সঙ্গে মিলিয়ে দেখতে, রসিদ দিতে এবং দান ও সদস্য চাঁদার হিসাব রাখতে।',
          'আপনার চাওয়া বা সদস্যপদ সংক্রান্ত বার্তা পাঠাতে, যেমন চাঁদার রিমাইন্ডার ও অনুষ্ঠানের খবর। অনুমোদিত স্বেচ্ছাসেবকেরা নিজেদের ফোন থেকে SMS বা WhatsApp-এ সদস্যদের সঙ্গে যোগাযোগ করতে পারেন।',
          'সমষ্টিগত পরিসংখ্যান দেখে অ্যাপটি উন্নত করতে।',
        ],
      },
      {
        heading: 'তথ্য ভাগ করা',
        body: [
          'আমরা আপনার ব্যক্তিগত তথ্য বিক্রি করি না। শুধু যারা আমাদের হয়ে অ্যাপ চালাতে সাহায্য করে (হোস্টিং, ইমেইল ও SMS, পুশ নোটিফিকেশন, পেমেন্ট ও স্টোরেজ সেবা), দায়িত্বের প্রয়োজনে অনুমোদিত সংগঠনকর্মী, অথবা আইন অনুযায়ী প্রয়োজন হলে তা ভাগ করা হয়।',
          'আপনি নিজে যে লিংক শেয়ার করেন, যেমন সনদপত্র যাচাইয়ের লিংক বা শিশুর নামের তালিকা, লিংক থাকা যে কেউ তা খুলতে পারবে।',
        ],
      },
      {
        heading: 'তথ্য রাখা ও মুছে ফেলা',
        body: ['অ্যাকাউন্ট চালু থাকা পর্যন্ত আমরা তথ্য রাখি। আপনি যেকোনো সময় প্রোফাইল বদলাতে এবং অ্যাকাউন্ট মুছে ফেলার অনুরোধ করতে পারেন। হিসাব বা আইনের প্রয়োজনে দান ও পেমেন্টের রেকর্ড নির্দিষ্ট সময় পর্যন্ত রাখা হতে পারে।'],
      },
      {
        heading: 'নিরাপত্তা',
        body: ['তথ্য এনক্রিপ্ট করা সংযোগে পাঠানো হয় এবং কেবল প্রয়োজনীয় ব্যক্তিরাই তা দেখতে পান। কোনো ব্যবস্থাই সম্পূর্ণ নিরাপদ নয়, তাই নিজের ফোন ও ইমেইল অ্যাকাউন্ট সুরক্ষিত রাখুন।'],
      },
      {
        heading: 'শিশু',
        body: ['শিশুদের অংশটি বাবা-মা বা অভিভাবকের সঙ্গে ব্যবহারের জন্য। অ্যাকাউন্ট একজন প্রাপ্তবয়স্কের খোলা উচিত।'],
      },
      {
        heading: 'পরিবর্তন',
        body: ['আমরা এই নীতি হালনাগাদ করতে পারি। ওপরের তারিখে সর্বশেষ সংস্করণ দেখা যায়; গুরুত্বপূর্ণ পরিবর্তন অ্যাপে জানানো হবে।'],
      },
      {
        heading: 'যোগাযোগ',
        body: [`গোপনীয়তা নিয়ে প্রশ্ন থাকলে বা আপনার তথ্য দেখতে কিংবা মুছে ফেলতে চাইলে ইমেইল করুন: ${LEGAL_CONTACT}`],
      },
    ],
  },
  hi: {
    title: 'गोपनीयता नीति',
    intro:
      'Daily Vedic Life बांग्लादेश अग्निवीर ("हम") द्वारा संचालित एक दैनिक आध्यात्मिक साथी है। यह नीति बताती है कि वेबसाइट और मोबाइल ऐप कौन-सी जानकारी लेते हैं, क्यों लेते हैं और आपके पास क्या विकल्प हैं।',
    sections: [
      {
        heading: 'हम कौन-सी जानकारी लेते हैं',
        list: [
          'साइन-इन की जानकारी: आपका ईमेल पता या मोबाइल नंबर, ताकि एक-बार का कोड (OTP) भेजा जा सके। Google या Apple से साइन इन करने पर हमें उनसे आपका नाम और ईमेल मिलता है।',
          'प्रोफ़ाइल: आपका नाम, फ़ोटो (यदि जोड़ें), भाषा, क्षेत्र, समय क्षेत्र, परंपरा और थीम व अक्षर-आकार जैसी पसंद।',
          'साधना के रिकॉर्ड: उपासना और संध्या का लेखा, दैनिक ट्रैकर, जर्नल नोट, पढ़ने की प्रगति, सहेजी गई चीज़ें, क्विज़ और संस्कृत सीखने के परिणाम तथा प्रमाणपत्र।',
          'सदस्यता, दान और भुगतान: राशि, मुद्रा, भुगतान का माध्यम (जैसे bKash, Nagad, Rocket या बैंक), आपके द्वारा दी गई ट्रांज़ैक्शन आईडी और भेजने वाला खाता, तारीख और कोई नोट। सदस्यता रिकॉर्ड में सदस्य संख्या, शुल्क और भुगतान इतिहास रहता है।',
          'सामुदायिक गतिविधि: फ़ोरम पोस्ट और उत्तर, कार्यक्रम पंजीकरण, मंदिर की जानकारी, पंडित बुकिंग और सीखने के सहायक से पूछे गए प्रश्न।',
          'डिवाइस और उपयोग की जानकारी: पुश सूचनाएँ चालू करने पर उनका टोकन, सुरक्षा के लिए सामान्य तकनीकी लॉग (IP पता, ब्राउज़र या डिवाइस का प्रकार), और आपकी अनुमति होने पर ही उपयोग के आँकड़े।',
        ],
      },
      {
        heading: 'हम इसका उपयोग कैसे करते हैं',
        list: [
          'आपको साइन इन कराने, खाता सुरक्षित रखने और दुरुपयोग रोकने के लिए।',
          'आपके द्वारा उपयोग की जाने वाली सुविधाएँ देने के लिए: रिमाइंडर, साधना इतिहास, प्रगति, प्रमाणपत्र और रसीदें।',
          'आपके बताए भुगतान को हमारे स्टेटमेंट से मिलाने, रसीद देने और दान व सदस्यता शुल्क का हिसाब रखने के लिए।',
          'आपके माँगे गए या सदस्यता से जुड़े संदेश भेजने के लिए, जैसे शुल्क रिमाइंडर और कार्यक्रम की खबरें। अधिकृत स्वयंसेवक अपने फ़ोन से SMS या WhatsApp पर सदस्यों से संपर्क कर सकते हैं।',
          'समग्र आँकड़ों से ऐप को बेहतर बनाने के लिए।',
        ],
      },
      {
        heading: 'जानकारी साझा करना',
        body: [
          'हम आपकी निजी जानकारी नहीं बेचते। इसे केवल उन सेवा प्रदाताओं के साथ साझा किया जाता है जो हमारे लिए ऐप चलाते हैं (होस्टिंग, ईमेल और SMS, पुश सूचनाएँ, भुगतान और स्टोरेज), अपनी भूमिका के लिए आवश्यकता वाले अधिकृत संगठन कर्मियों के साथ, या जब कानून इसकी माँग करे।',
          'आप जो लिंक स्वयं साझा करते हैं, जैसे प्रमाणपत्र सत्यापन लिंक या बच्चों के नामों की सूची, उसे लिंक रखने वाला कोई भी खोल सकता है।',
        ],
      },
      {
        heading: 'जानकारी रखना और हटाना',
        body: ['खाता सक्रिय रहने तक हम जानकारी रखते हैं। आप कभी भी प्रोफ़ाइल बदल सकते हैं और खाता हटाने का अनुरोध कर सकते हैं। लेखा या कानूनी नियमों के कारण दान और भुगतान के रिकॉर्ड आवश्यक अवधि तक रखे जा सकते हैं।'],
      },
      {
        heading: 'सुरक्षा',
        body: ['जानकारी एन्क्रिप्टेड कनेक्शन पर भेजी जाती है और केवल ज़रूरत वाले लोग ही इसे देख सकते हैं। कोई भी प्रणाली पूरी तरह सुरक्षित नहीं होती, इसलिए अपना फ़ोन और ईमेल खाता सुरक्षित रखें।'],
      },
      {
        heading: 'बच्चे',
        body: ['बच्चों का भाग माता-पिता या अभिभावक के साथ उपयोग के लिए है। खाता किसी वयस्क को बनाना चाहिए।'],
      },
      {
        heading: 'बदलाव',
        body: ['हम यह नीति अपडेट कर सकते हैं। ऊपर की तारीख नवीनतम संस्करण दिखाती है; महत्वपूर्ण बदलाव ऐप में बताए जाएँगे।'],
      },
      {
        heading: 'संपर्क',
        body: [`गोपनीयता से जुड़े प्रश्नों के लिए या अपनी जानकारी देखने या हटाने का अनुरोध करने के लिए ईमेल करें: ${LEGAL_CONTACT}`],
      },
    ],
  },
};

const terms: Record<Locale, LegalDoc> = {
  en: {
    title: 'Terms of Service',
    intro: 'These terms apply when you use the Daily Vedic Life website and mobile app, provided by Bangladesh Agniveer. By creating an account or using the app you agree to them.',
    sections: [
      {
        heading: 'Your account',
        list: [
          'You sign in with a one-time code sent to your email or phone, or with Google or Apple. Keep access to them secure; you are responsible for activity on your account.',
          'Give accurate information, especially for membership and payments.',
          'Accounts should be created by adults. Children may use the children\'s section with a parent or guardian.',
        ],
      },
      {
        heading: 'Using the app',
        list: [
          'Use the app for personal, non-commercial spiritual practice and learning.',
          'Do not post content that is unlawful, hateful, harassing, misleading or spam, and do not try to disrupt or gain unauthorised access to the service.',
          'Moderators may remove posts or limit accounts that break these rules.',
        ],
      },
      {
        heading: 'Donations and membership dues',
        list: [
          'Donations and dues are paid directly to the organisation\'s accounts (such as bKash, Nagad, Rocket or bank). In the app you report the payment with its transaction ID.',
          'A payment counts once staff find it in the statement; you then receive a receipt. If it cannot be matched it may be rejected with a reason.',
          'Donations are voluntary and generally not refundable, except where a mistake is confirmed by the organisation.',
        ],
      },
      {
        heading: 'Content',
        body: [
          'Texts, audio, video and other material in the app belong to Bangladesh Agniveer or their respective owners and are provided for personal use. You keep ownership of what you post, and allow us to show it within the app.',
          'Learning material and assistant answers are for general guidance and study only; they are not professional, medical or legal advice.',
        ],
      },
      {
        heading: 'Availability and liability',
        body: ['We work to keep the service running but provide it "as is", without guarantees of uninterrupted or error-free operation. To the extent the law allows, we are not liable for indirect losses arising from use of the app.'],
      },
      {
        heading: 'Ending use',
        body: ['You may stop using the app and ask for your account to be deleted at any time. We may suspend accounts that seriously or repeatedly break these terms.'],
      },
      {
        heading: 'Changes',
        body: ['We may update these terms. Continuing to use the app after a change means you accept the updated terms.'],
      },
      {
        heading: 'Contact',
        body: [`Questions about these terms: ${LEGAL_CONTACT}.`],
      },
    ],
  },
  bn: {
    title: 'সেবার শর্তাবলি',
    intro: 'বাংলাদেশ অগ্নিবীর পরিচালিত Daily Vedic Life ওয়েবসাইট ও মোবাইল অ্যাপ ব্যবহারে এই শর্তগুলো প্রযোজ্য। অ্যাকাউন্ট খুলে বা অ্যাপ ব্যবহার করে আপনি এগুলোতে সম্মত হচ্ছেন।',
    sections: [
      {
        heading: 'আপনার অ্যাকাউন্ট',
        list: [
          'আপনার ইমেইল বা ফোনে পাঠানো এককালীন কোড দিয়ে, অথবা Google বা Apple দিয়ে সাইন ইন করবেন। এগুলো সুরক্ষিত রাখুন; আপনার অ্যাকাউন্টের সব কাজের দায় আপনার।',
          'সঠিক তথ্য দিন, বিশেষ করে সদস্যপদ ও পেমেন্টের ক্ষেত্রে।',
          'অ্যাকাউন্ট প্রাপ্তবয়স্কদের খোলা উচিত। শিশুরা বাবা-মা বা অভিভাবকের সঙ্গে শিশুদের অংশ ব্যবহার করতে পারে।',
        ],
      },
      {
        heading: 'অ্যাপের ব্যবহার',
        list: [
          'অ্যাপটি ব্যক্তিগত, অবাণিজ্যিক সাধনা ও শেখার জন্য ব্যবহার করুন।',
          'বেআইনি, ঘৃণামূলক, হয়রানিমূলক, বিভ্রান্তিকর বা স্প্যাম কিছু পোস্ট করবেন না, এবং সেবায় বিঘ্ন ঘটানো বা অননুমোদিত প্রবেশের চেষ্টা করবেন না।',
          'এই নিয়ম ভাঙলে মডারেটররা পোস্ট সরাতে বা অ্যাকাউন্ট সীমিত করতে পারেন।',
        ],
      },
      {
        heading: 'দান ও সদস্য চাঁদা',
        list: [
          'দান ও চাঁদা সরাসরি সংগঠনের অ্যাকাউন্টে (যেমন বিকাশ, নগদ, রকেট বা ব্যাংক) পাঠানো হয়। অ্যাপে আপনি ট্রানজেকশন আইডিসহ পেমেন্টটি জানান।',
          'কর্মীরা স্টেটমেন্টে পেমেন্টটি খুঁজে পেলে তা গণ্য হয় এবং আপনি রসিদ পান। মেলানো না গেলে কারণসহ তা বাতিল হতে পারে।',
          'দান স্বেচ্ছামূলক এবং সাধারণত ফেরতযোগ্য নয়, তবে সংগঠন ভুল নিশ্চিত করলে ব্যতিক্রম হতে পারে।',
        ],
      },
      {
        heading: 'বিষয়বস্তু',
        body: [
          'অ্যাপের লেখা, অডিও, ভিডিও ও অন্যান্য উপকরণ বাংলাদেশ অগ্নিবীর বা সংশ্লিষ্ট মালিকদের এবং ব্যক্তিগত ব্যবহারের জন্য দেওয়া। আপনার পোস্টের মালিকানা আপনার, তবে অ্যাপের ভেতরে তা দেখানোর অনুমতি আমাদের দিচ্ছেন।',
          'শেখার উপকরণ ও সহায়কের উত্তর কেবল সাধারণ নির্দেশনা ও অধ্যয়নের জন্য; এগুলো পেশাদার, চিকিৎসা বা আইনি পরামর্শ নয়।',
        ],
      },
      {
        heading: 'সেবার প্রাপ্যতা ও দায়',
        body: ['আমরা সেবা চালু রাখতে চেষ্টা করি, তবে তা "যেমন আছে" ভিত্তিতে দেওয়া হয়; নিরবচ্ছিন্ন বা ত্রুটিমুক্ত হওয়ার নিশ্চয়তা নেই। আইন যতটা অনুমতি দেয়, অ্যাপ ব্যবহারের ফলে পরোক্ষ ক্ষতির দায় আমাদের নয়।'],
      },
      {
        heading: 'ব্যবহার বন্ধ করা',
        body: ['আপনি যেকোনো সময় অ্যাপ ব্যবহার বন্ধ করে অ্যাকাউন্ট মুছে ফেলার অনুরোধ করতে পারেন। গুরুতর বা বারবার শর্ত ভাঙলে আমরা অ্যাকাউন্ট স্থগিত করতে পারি।'],
      },
      {
        heading: 'পরিবর্তন',
        body: ['আমরা এই শর্তাবলি হালনাগাদ করতে পারি। পরিবর্তনের পরও অ্যাপ ব্যবহার করলে আপনি নতুন শর্ত মেনে নিচ্ছেন।'],
      },
      {
        heading: 'যোগাযোগ',
        body: [`এই শর্তাবলি নিয়ে প্রশ্ন: ${LEGAL_CONTACT}`],
      },
    ],
  },
  hi: {
    title: 'सेवा की शर्तें',
    intro: 'बांग्लादेश अग्निवीर द्वारा प्रदान की गई Daily Vedic Life वेबसाइट और मोबाइल ऐप के उपयोग पर ये शर्तें लागू होती हैं। खाता बनाकर या ऐप का उपयोग करके आप इनसे सहमत होते हैं।',
    sections: [
      {
        heading: 'आपका खाता',
        list: [
          'आप अपने ईमेल या फ़ोन पर भेजे गए एक-बार के कोड से, या Google या Apple से साइन इन करते हैं। इन्हें सुरक्षित रखें; आपके खाते की गतिविधि की ज़िम्मेदारी आपकी है।',
          'सही जानकारी दें, विशेषकर सदस्यता और भुगतान के लिए।',
          'खाते वयस्कों को बनाने चाहिए। बच्चे माता-पिता या अभिभावक के साथ बच्चों का भाग उपयोग कर सकते हैं।',
        ],
      },
      {
        heading: 'ऐप का उपयोग',
        list: [
          'ऐप का उपयोग व्यक्तिगत, गैर-व्यावसायिक साधना और सीखने के लिए करें।',
          'गैरकानूनी, घृणास्पद, उत्पीड़क, भ्रामक या स्पैम सामग्री पोस्ट न करें, और सेवा में बाधा डालने या अनधिकृत पहुँच का प्रयास न करें।',
          'इन नियमों को तोड़ने पर मॉडरेटर पोस्ट हटा सकते हैं या खाते सीमित कर सकते हैं।',
        ],
      },
      {
        heading: 'दान और सदस्यता शुल्क',
        list: [
          'दान और शुल्क सीधे संगठन के खातों (जैसे bKash, Nagad, Rocket या बैंक) में भेजे जाते हैं। ऐप में आप ट्रांज़ैक्शन आईडी के साथ भुगतान की सूचना देते हैं।',
          'कर्मी स्टेटमेंट में भुगतान मिलने पर उसे गिनते हैं और आपको रसीद मिलती है। मेल न खाने पर कारण सहित उसे अस्वीकार किया जा सकता है।',
          'दान स्वैच्छिक है और सामान्यतः वापस नहीं होता, सिवाय तब जब संगठन किसी गलती की पुष्टि करे।',
        ],
      },
      {
        heading: 'सामग्री',
        body: [
          'ऐप के पाठ, ऑडियो, वीडियो और अन्य सामग्री बांग्लादेश अग्निवीर या उनके संबंधित स्वामियों की है और व्यक्तिगत उपयोग के लिए दी गई है। आप अपनी पोस्ट के स्वामी रहते हैं और हमें उसे ऐप में दिखाने की अनुमति देते हैं।',
          'सीखने की सामग्री और सहायक के उत्तर केवल सामान्य मार्गदर्शन और अध्ययन के लिए हैं; ये पेशेवर, चिकित्सा या कानूनी सलाह नहीं हैं।',
        ],
      },
      {
        heading: 'उपलब्धता और दायित्व',
        body: ['हम सेवा चालू रखने का प्रयास करते हैं, पर इसे "जैसी है" के आधार पर देते हैं; निर्बाध या त्रुटि-रहित संचालन की कोई गारंटी नहीं है। कानून जहाँ तक अनुमति देता है, ऐप के उपयोग से होने वाली अप्रत्यक्ष हानि के लिए हम ज़िम्मेदार नहीं हैं।'],
      },
      {
        heading: 'उपयोग बंद करना',
        body: ['आप कभी भी ऐप का उपयोग बंद कर सकते हैं और खाता हटाने का अनुरोध कर सकते हैं। गंभीर या बार-बार शर्तें तोड़ने पर हम खाता निलंबित कर सकते हैं।'],
      },
      {
        heading: 'बदलाव',
        body: ['हम ये शर्तें अपडेट कर सकते हैं। बदलाव के बाद भी ऐप का उपयोग करने का अर्थ है कि आप नई शर्तें स्वीकार करते हैं।'],
      },
      {
        heading: 'संपर्क',
        body: [`इन शर्तों के बारे में प्रश्न: ${LEGAL_CONTACT}`],
      },
    ],
  },
};

export const LEGAL: Record<LegalKind, Record<Locale, LegalDoc>> = { privacy, terms };

export const legalDoc = (kind: LegalKind, locale: Locale): LegalDoc => LEGAL[kind][locale] ?? LEGAL[kind].bn;
