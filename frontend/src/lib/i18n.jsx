import React, { createContext, useContext, useEffect, useState } from 'react';

const STORAGE_KEY = 'gharmapuja_lang';

const SERVICE_NE = {
  'Griha Pravesh': 'गृह प्रवेश',
  'Satyanarayan Katha': 'सत्यनारायण कथा',
  'Ganesh Puja': 'गणेश पूजा',
  Rudrabhishek: 'रुद्राभिषेक',
  'Vastu Shanti': 'वास्तु शान्ति',
  'Marriage / Vivah': 'विवाह कर्म',
  Namkaran: 'नामकरण (न्वारन)',
  Bratabanda: 'व्रतबन्ध',
  Paashni: 'पास्नी',
  Grahashanti: 'ग्रहशान्ति',
  'Mundan Sanskar': 'मुण्डन संस्कार',
  'Havan / Yagna': 'हवन / यज्ञ',
  'Navagraha Shanti': 'नवग्रह शान्ति',
  'Shraddha / Pitru Puja': 'श्राद्ध / पितृ पूजा',
  'Lakshmi Puja': 'लक्ष्मी पूजा',
};

const SLOT_NE = {
  'Early Morning (6:00 AM - 8:30 AM)': 'प्रातःकाल (बिहान ६:०० - ८:३०)',
  'Morning (8:30 AM - 11:30 AM)': 'बिहान (८:३० - ११:३०)',
  'Midday (12:00 PM - 3:00 PM)': 'मध्याह्न (दिउँसो १२:०० - ३:००)',
  'Evening (4:30 PM - 7:30 PM)': 'साँझ (४:३० - ७:३०)',
  'Night / Special Muhurat': 'रात्रि / विशेष मुहूर्त',
};

const TRANSLATIONS = {
  en: {
    brandName: 'Purohitbaaje',
    navNearbyMap: 'Nearby Map',
    navVedicPandits: 'Vedic Pandits/Purohits',
    navPujaBookings: 'Profile & Bookings',
    navPanditSeva: 'Pandit/Purohit Seva',
    navAdmin: 'Admin',
    navMobileNearby: 'Nearby',
    navMobilePandits: 'Pandits/Purohits',
    navMobileBookings: 'Profile',
    navMobileSeva: 'Seva',
    navMobileAdmin: 'Admin',
    loading: 'Loading...',
    signInWithGmail: 'Sign In',
    signInTitle: 'Sign in to Purohitbaaje',
    emailAddress: 'Email address',
    passwordLabel: 'Password',
    signInWithEmail: 'Sign in with email',
    orContinueWith: 'or',
    continueWithGoogle: 'Continue with Google',
    panditRegistrationIntro: 'To register as a Pandit/Purohit, contact',
    googleSignupNote: 'New users can sign up with Continue with Google.',
    authInvalidEmail: 'Enter a valid email address.',
    authInvalidCredentials: 'Email or password is incorrect.',
    authAccountDisabled: 'This account has been disabled. Contact the administrator.',
    authTooManyRequests: 'Too many attempts. Please wait and try again.',
    authEmailSignInUnavailable: 'Email and password sign-in is not enabled.',
    authPopupBlocked: 'Allow popups for this site and try Google sign-in again.',
    authSignInFailed: 'Sign-in failed. Please try again.',
    signOut: 'Sign Out',
    openNotifications: 'Open Notifications',
    langSwapLabel: 'नेपाली',
    langSwapAria: 'Switch language to Nepali',

    joinAsPandit: 'Join as Pandit/Purohit',
    manageMyGps: 'Manage My GPS',
    closestLivePandits: 'Closest Live Pandits/Purohits',
    onlineCountSuffix: 'online',
    loadingPandits: 'Loading Pandit/Purohit listings...',
    panditsLoadFailed: 'Pandit/Purohit listings could not be loaded.',
    retry: 'Try again',
    noLivePanditsTitle: 'No Pandit/Purohit broadcasting live GPS yet',
    noLivePanditsDesc:
      'Pandits/Purohits appear here automatically as soon as they register and turn on Live GPS in Pandit/Purohit Seva.',
    registerEnableGps: 'Register & Enable GPS',
    viewAndBook: 'View & Book',
    dismiss: 'Dismiss',
    mapLoadErrorTitle: 'Map view could not be loaded',
    mapLoadErrorDesc:
      'Please verify your network connection or open the Vedic Pandits/Purohits tab to browse nearby Acharyas.',
    mapSearchError: 'Place search failed. Please try again or tap the map to set a location.',
    mapSearchRateLimit: 'Please wait a moment before searching again.',
    mapOutsideNepal: 'This map is limited to Nepal. Choose a location within Nepal.',
    playBhajan: 'Play devotional music',
    pauseBhajan: 'Pause devotional music',
    bhajanUnavailable: 'Audio playback is unavailable.',
    bhajanNoTracks: 'Add bhajan audio files',
    searchPlace: 'Search places',
    panditLiveSingular: 'Pandit/Purohit live',
    panditLivePlural: 'Pandits/Purohits live',
    searchCityPlaceholder: 'Search a Nepal city or temple area...',
    setOnMap: 'Set on Map',
    tapMap: 'Tap Map...',
    myLocation: 'My Location',
    locating: 'Locating...',
    tapMapBanner: 'Tap within Nepal on the map to set your location',
    cancel: 'Cancel',

    shubhAvailability: 'Shubh Availability',
    nepaliAvailabilityCalendar: 'Nepali Availability Calendar',
    liveGps: 'Live GPS',
    verifiedLocation: 'Verified Location',
    away: 'away',
    yrsExperience: 'yrs Vedic experience',
    sacredServicesHeading: 'Sacred Pujas & Rituals Offered',
    ratingSummaryAria: '{rating} out of 5 stars from {count} ratings',
    ratingCountSingular: 'rating',
    ratingCountLabel: 'ratings',
    noRatingsYet: 'No ratings yet',
    customerReviewsHeading: 'Ratings & Reviews',
    noReviewsYet: 'No reviews yet.',
    leaveReview: 'Rate this completed puja',
    rateStarAria: 'Rate {rating} stars',
    ratingRequired: 'Select a star rating before submitting.',
    reviewCommentLabel: 'Comment (optional)',
    reviewCommentPlaceholder: 'Share your experience with this Pandit/Purohit...',
    submitReview: 'Submit Rating',
    submittingReview: 'Submitting...',
    reviewSubmitted: 'Thank you for your review.',
    reviewSubmitFailed: 'Could not submit your rating. Please try again.',
    editReview: 'Edit your review',
    saveReview: 'Save Review',
    savingReview: 'Saving review...',
    preferredShubhSlotsReq: 'Preferred Shubh Muhurat Slots *',
    preferredShubhSlotsHeading: 'Preferred Shubh Muhurat Slots',
    noPreferredShubhSlots: 'No preferred muhurat slots listed.',
    previousGallery: 'Previous Pujas & Ceremonies Gallery',
    loadingPhotos: 'Loading ritual photos...',
    noPhotosYet: 'No previous ritual photos uploaded yet.',
    bookShubhSlot: 'Book Shubh Slot',
    close: 'Close',

    directoryTitle: 'Nearby Vedic Pandits/Purohits',
    directorySubtitle:
      'Sorted by proximity to your current location. Call directly or reserve a Shubh Muhurat for Puja, Havan, or Katha.',
    areYouPanditCta: 'Are you a Pandit/Purohit? Join Pandit/Purohit Seva',
    searchPanditsPlaceholder: 'Search by Pandit/Purohit name, area, or puja...',
    allAreas: 'All Areas',
    within5Km: 'Within 5 km',
    within15Km: 'Within 15 km',
    allPujasRituals: 'All Pujas & Rituals',
    panditSingular: 'Pandit/Purohit',
    panditsPlural: 'Pandits/Purohits',
    availableWord: 'available',
    resetFilters: 'Reset Filters',
    noMatchingPandits: 'No matching Pandits/Purohits found nearby',
    noPanditsPublishedDesc:
      'No Pandits/Purohits have turned on live availability yet. If you are a Pandit/Purohit, sign in with Gmail and enable your GPS availability in Pandit/Purohit Seva.',
    expandFiltersDesc: 'Try clearing your search or expanding the distance filter.',
    registerAsPandit: 'Register as a Pandit/Purohit',
    shubhAvailable: 'Shubh Available',
    listed: 'Listed',
    sacredServicesShort: 'Sacred Services',
    phoneLabel: 'Phone',
    bookSlot: 'Book Slot',
    showOnLiveMap: 'Show on Live Map',

    bookShubhMuhurat: 'ॐ Book Shubh Muhurat',
    withPandit: 'With',
    pujaRequestSent: 'Puja Sankalp Request Sent',
    pujaRequestSentDesc: 'received your request for',
    onDateWord: 'on',
    viewPujaBookings: 'View Puja Bookings',
    signInToBookDesc:
      'Sign in with your Gmail account to book a Shubh Muhurat and track confirmation from',
    signInToContinue: 'Sign in with Gmail to Continue',
    orCallDirectly: 'Or call directly right now:',
    ritualNeeded: 'Ritual / Puja Needed',
    pujaDate: 'Puja Date',
    yourPhone: 'Your Phone Number',
    preferredSlot: 'Preferred Shubh Muhurat Slot',
    ceremonyAddress: 'Ceremony Address',
    ceremonyAddressPlaceholder: 'House / Flat no., Street, Locality',
    sankalpNotesOptional: 'Sankalp / Samagri Notes (Optional)',
    sankalpNotesPlaceholder:
      'e.g., Ask the Pandit/Purohit to bring puja samagri, Gotra or preferred language...',
    sendingRequest: 'Sending Request...',
    confirmPujaRequest: 'Confirm Puja Request',
    errInvalidPhone:
      'Please enter a valid 7–20 digit phone number so the Pandit/Purohit can contact you.',
    errInvalidAddress: 'Please enter your ceremony address (3–240 characters).',
    errInvalidDate: 'Please select a valid ceremony date.',
    errBookingFailed: 'Could not send booking request. Please try again.',

    signedOutBookingsTitle: 'ॐ Your Puja Bookings & Profile',
    signedOutBookingsDesc:
      'Sign in with your Gmail account to view upcoming rituals, edit or delete your bookings and profile data, and receive instant approval notifications.',
    myPujaBookingsTitle: 'My Profile & Puja Bookings',
    myPujaBookingsDesc:
      'Update your profile and manage all puja bookings together on this page.',
    editDeleteProfile: 'Edit / Delete Profile',
    findNearbyPandits: 'Find Nearby Pandits/Purohits',
    myAccountData: 'My Account & Data',
    displayName: 'Display Name',
    defaultPhone: 'Default Phone Number',
    saving: 'Saving...',
    saveProfileChanges: 'Save Profile Changes',
    confirmDeleteAllPrompt: 'Delete all your data permanently?',
    deleting: 'Deleting...',
    confirmDeleteAll: 'Confirm Delete All',
    keepAccount: 'Keep Account',
    deleteMyAccountData: 'Delete My Account Data',
    loadingBookings: 'Loading your puja bookings...',
    noBookingsTitle: 'No puja requests yet',
    noBookingsDesc:
      'Select a Pandit/Purohit on the live map to view their Vedic rituals and book a convenient Shubh Muhurat.',
    openLiveMap: 'Open Live Map',
    panditLabel: 'Pandit/Purohit',
    dateSlotLabel: 'Date & Slot',
    sankalpNotesLabel: 'Sankalp / Notes',
    edit: 'Edit',
    updating: 'Updating...',
    confirmDelete: 'Confirm Delete',
    keep: 'Keep',
    deleteWord: 'Delete',
    editPujaRequest: 'Edit Puja Request',
    saveUpdatedRequest: 'Save Updated Request',
    savingChanges: 'Saving Changes...',
    profileSavedMsg: 'Your profile details were updated.',

    forVerifiedPandits: 'ॐ For Verified Vedic Pandits/Purohits',
    panditHeroTitle:
      'Serve local devotees seeking sacred pujas & spiritual guidance',
    panditHeroDesc:
      'Register using your Gmail account in under a minute. List your Vedic ritual specializations, share photos of previous pujas & havans, enable live GPS when available, and receive direct calls or Shubh Muhurat bookings.',
    signInToRegister: 'Sign in with Gmail to Register',
    adminVerification: 'Admin Verification',
    approvalApproved: 'Approved',
    approvalPending: 'Pending Admin Review',
    approvalRejected: 'Paused / Action Required',
    panditControlCenter: 'ॐ Pandit/Purohit Seva Control Center',
    panditCompleteReg: 'ॐ Complete Pandit/Purohit Registration',
    panditControlDesc:
      'Toggle your live GPS location when you are ready for immediate local pujas and rituals.',
    panditRegDesc:
      'Fill out your contact details and Vedic specializations below to appear on the nearby map.',
    statusShubhAvailable: 'Status: Shubh Available',
    statusUnavailable: 'Status: Unavailable',
    liveGpsOn: 'Live GPS: On',
    enableLiveGps: 'Enable Live GPS',
    saveProfileBeforeGps: 'Save your Pandit/Purohit profile before enabling Live GPS.',
    gpsCoordinatesMustBeNepal: 'Use coordinates within Nepal to appear on this map.',
    gpsOutsideNepal: 'Your current GPS location is outside Nepal and cannot be shown on this map.',
    gpsCapturedSaveProfile: 'Coordinates captured. Save your profile to publish your location.',
    updatePinHere: 'Update Pin to Here',
    purohitDetailsHeading: 'Purohit Details & Vedic Services',
    fullNameReq: 'Full Name *',
    directPhoneReq: 'Direct Phone Number *',
    serviceAddressReq: 'Full Service Address / Mandir Locality *',
    experienceYrs: 'Experience (yrs)',
    shortBioLabel:
      'Short Introduction (Languages, Vedic Shakha & Tradition)',
    specializedServicesReq: 'Specialized Religious Pujas & Services Offered *',
    addCustomServicePlaceholder: 'Add another ritual service...',
    addWord: 'Add',
    latitude: 'Latitude',
    longitude: 'Longitude',
    savingProfile: 'Saving Profile...',
    saveProfileUpdates: 'Save Profile Updates',
    publishPanditProfile: 'Publish Pandit/Purohit Profile',
    deletePanditPrompt: 'Delete Pandit/Purohit profile & all ritual photos?',
    deleteMyPanditProfile: 'Delete My Pandit/Purohit Profile',
    devoteeRequestsTitle: 'Requests from People',
    totalWord: 'total',
    noIncomingRequests:
      'No incoming puja requests yet. Enable Availability & Live GPS so nearby devotees can find you.',
    fromDevotee: 'From',
    decline: 'Decline',
    accept: 'Accept',
    markCompleted: 'Mark Completed',
    confirmWord: 'Confirm',
    previousPhotosTitle: 'Previous Pujas & Rituals Photos',
    previousPhotosDesc:
      'Showcase past pujas, havans, and ceremonies. Edit captions or remove photos anytime.',
    saveProfileFirstPhotos:
      'Save your Pandit/Purohit profile first to upload ritual photos.',
    photoCaptionPlaceholder: 'Short caption (e.g., Morning Havan)',
    uploadingPhoto: 'Compressing & Uploading...',
    uploadRitualPhoto: 'Upload Ritual Photo',
    editRitualPhoto: 'Edit Ritual Photo',
    ritualPujaName: 'Ritual / Puja Name',
    captionLabel: 'Caption',
    savePhotoDetails: 'Save Photo Details',

    notificationsTitle: 'Notifications',
    muteNotificationSound: 'Mute notification sound',
    enableNotificationSound: 'Enable notification sound',
    enablePushNotifications: 'Enable background notifications',
    disablePushNotifications: 'Disable background notifications',
    pushSetupRequired: 'Push notifications need Firebase setup.',
    pushUnsupported: 'Push notifications are not supported here.',
    checkingPushSupport: 'Checking notification support...',
    pushPermissionDenied: 'Notification permission is blocked in browser settings.',
    pushNotificationsFailed: 'Could not update push notifications. Please try again.',
    unreadWord: 'unread',
    markAllRead: 'Mark All Read',
    noNotificationsYet: 'No notifications yet',
    noNotificationsDesc:
      'Booking requests, approvals, and Pandit/Purohit verification updates appear here in real time.',
    justNow: 'Just now',
    unreadBadge: 'Unread',
    viewDetails: 'View Details',
    markRead: 'Mark Read',

    adminRestrictedTitle: 'Admin Access Restricted',
    adminRestrictedDesc: 'Sign in with Gmail as',
    adminConsoleTag: 'ॐ Verified Admin Console',
    adminPanelTitle: 'Purohitbaaje Admin Panel',
    adminPanelSubtitle:
      'Approve Pandit/Purohit profiles, manage user & booking data, and dispatch notifications.',
    addPanditProfile: 'Add Pandit/Purohit',
    panditAccountNotice:
      'This creates a sign-in account and Pandit/Purohit profile. Share the email and password with the Pandit.',
    addUser: 'Add User',
    createUser: 'Create user account',
    passwordOptional: 'Password (leave blank to keep current)',
    passwordLengthError: 'Password must be 8–128 characters.',
    adminDeleteUserPrompt: 'This permanently deletes the login account and linked records.',
    statPandits: 'Pandits/Purohits',
    statPanditPending: 'Pandit/Purohit Pending',
    statUsers: 'Users',
    statPendingPujas: 'Pending Pujas',
    tabSendNotice: 'Send Notice',
    adminSearchPlaceholder: 'Search name, phone, email, or puja...',
    loadingPlatformRecords: 'Loading platform records...',
    approve: 'Approve',
    reject: 'Reject',
    approveBooking: 'Approve Booking',
    sendNotificationTitle: 'Send Notification to Users or Pandits/Purohits',
    recipientLabel: 'Recipient',
    selectRecipient: 'Select recipient...',
    allPanditsOption: 'All Pandits/Purohits',
    allUsersOption: 'All Users',
    titleLabel: 'Title',
    messageLabel: 'Message',
    sendNotificationBtn: 'Send Notification',
    sendingWord: 'Sending...',
    allFilter: 'All',

    todayWord: 'Today',
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    dateBlockedByPandit:
      'The Pandit/Purohit marked this entire date as unavailable. Please choose another date.',
    allSlotsBlockedOnDate:
      'All muhurat slots on this date are blocked. Please choose another date.',
    slotUnavailable: 'Unavailable',
    upcomingUnavailableDates: 'Blocked dates:',
    bsCalendarLabel: 'BS (नेपाली)',
    adCalendarLabel: 'AD',
    pujaDateBs: 'Puja Date (Nepali BS Calendar)',
    profilePhotoLabel: 'Gmail Profile Picture',
    profilePhotoHelp:
      'This picture is retrieved from your Gmail profile.',
    panditPhotoLabel: 'Pandit/Purohit Gmail Profile Picture',
  },
  ne: {
    brandName: 'Purohitbaaje',
    navNearbyMap: 'नजिकको नक्सा',
    navVedicPandits: 'वैदिक पण्डित/पुरोहित',
    navPujaBookings: 'प्रोफाइल र बुकिङ',
    navPanditSeva: 'पण्डित/पुरोहित सेवा',
    navAdmin: 'व्यवस्थापक',
    navMobileNearby: 'नक्सा',
    navMobilePandits: 'पण्डित/पुरोहित',
    navMobileBookings: 'प्रोफाइल',
    navMobileSeva: 'सेवा',
    navMobileAdmin: 'एडमिन',
    loading: 'लोड हुँदैछ...',
    signInWithGmail: 'लगइन',
    signInTitle: 'Purohitbaaje मा लगइन गर्नुहोस्',
    emailAddress: 'इमेल ठेगाना',
    passwordLabel: 'पासवर्ड',
    signInWithEmail: 'इमेलबाट लगइन',
    orContinueWith: 'वा',
    continueWithGoogle: 'Google बाट जारी राख्नुहोस्',
    panditRegistrationIntro: 'पण्डित/पुरोहितका रूपमा दर्ता गर्न यहाँ सम्पर्क गर्नुहोस्:',
    googleSignupNote: 'नयाँ प्रयोगकर्ताले Continue with Google बाट साइन अप गर्न सक्छन्।',
    authInvalidEmail: 'मान्य इमेल ठेगाना लेख्नुहोस्।',
    authInvalidCredentials: 'इमेल वा पासवर्ड मिलेन।',
    authAccountDisabled: 'यो खाता निष्क्रिय छ। व्यवस्थापकलाई सम्पर्क गर्नुहोस्।',
    authTooManyRequests: 'धेरै प्रयास भए। केही समयपछि फेरि प्रयास गर्नुहोस्।',
    authEmailSignInUnavailable: 'इमेल र पासवर्ड लगइन उपलब्ध छैन।',
    authPopupBlocked: 'यस साइटका लागि पपअप अनुमति दिएर Google लगइन पुनः प्रयास गर्नुहोस्।',
    authSignInFailed: 'लगइन हुन सकेन। फेरि प्रयास गर्नुहोस्।',
    signOut: 'लगआउट',
    openNotifications: 'सूचनाहरू हेर्नुहोस्',
    langSwapLabel: 'EN',
    langSwapAria: 'Switch language to English',

    joinAsPandit: 'पण्डित/पुरोहित बन्नुहोस्',
    manageMyGps: 'मेरो GPS व्यवस्थापन',
    closestLivePandits: 'सबैभन्दा नजिकका पण्डित/पुरोहितहरू',
    onlineCountSuffix: 'उपलब्ध',
    loadingPandits: 'पण्डित/पुरोहितको सूची लोड हुँदैछ...',
    panditsLoadFailed: 'पण्डित/पुरोहितको सूची लोड हुन सकेन।',
    retry: 'फेरि प्रयास गर्नुहोस्',
    noLivePanditsTitle: 'अहिले कुनै पण्डित/पुरोहितको लाइभ GPS खुलेको छैन',
    noLivePanditsDesc:
      'पण्डित/पुरोहितहरूले पण्डित/पुरोहित सेवामा दर्ता गरी लाइभ GPS अन गर्ने बित्तिकै यहाँ देखिनेछन्।',
    registerEnableGps: 'दर्ता र GPS अन गर्नुहोस्',
    viewAndBook: 'हेर्नुहोस् र बुक गर्नुहोस्',
    dismiss: 'हटाउनुहोस्',
    mapLoadErrorTitle: 'नक्सा लोड हुन सकेन',
    mapLoadErrorDesc:
      'कृपया इन्टरनेट जाँच गर्नुहोस् वा नजिकका पण्डित/पुरोहित हेर्न वैदिक पण्डित/पुरोहित ट्याब खोल्नुहोस्।',
    mapSearchError: 'स्थान खोज्न सकिएन। पुनः प्रयास गर्नुहोस् वा स्थान छान्न नक्सामा थिच्नुहोस्।',
    mapSearchRateLimit: 'फेरि खोज्नुअघि केही समय पर्खनुहोस्।',
    mapOutsideNepal: 'यो नक्सा नेपालमा सीमित छ। नेपालभित्रको स्थान छान्नुहोस्।',
    playBhajan: 'भजन बजाउनुहोस्',
    pauseBhajan: 'भजन रोक्नुहोस्',
    bhajanUnavailable: 'अडियो चलाउन सकिएन।',
    bhajanNoTracks: 'भजन अडियो फाइल थप्नुहोस्',
    searchPlace: 'स्थान खोज्नुहोस्',
    panditLiveSingular: 'पण्डित/पुरोहित लाइभ',
    panditLivePlural: 'पण्डित/पुरोहित लाइभ',
    searchCityPlaceholder: 'नेपालको शहर वा मन्दिर क्षेत्र खोज्नुहोस्...',
    setOnMap: 'नक्सामा राख्नुहोस्',
    tapMap: 'नक्सामा थिच्नुहोस्...',
    myLocation: 'मेरो स्थान',
    locating: 'खोजिँदै...',
    tapMapBanner: 'आफ्नो स्थान तोक्न नेपालभित्रको नक्सामा थिच्नुहोस्',
    cancel: 'रद्द गर्नुहोस्',

    shubhAvailability: 'शुभ उपलब्धता',
    nepaliAvailabilityCalendar: 'नेपाली उपलब्धता पात्रो',
    liveGps: 'प्रत्यक्ष GPS',
    verifiedLocation: 'प्रमाणित स्थान',
    away: 'टाढा',
    yrsExperience: 'वर्ष वैदिक अनुभव',
    sacredServicesHeading: 'उपलब्ध पूजा तथा वैदिक अनुष्ठानहरू',
    ratingSummaryAria: '{count} रेटिङबाट ५ मध्ये {rating} तारा',
    ratingCountSingular: 'रेटिङ',
    ratingCountLabel: 'रेटिङहरू',
    noRatingsYet: 'अहिलेसम्म रेटिङ छैन',
    customerReviewsHeading: 'रेटिङ र समीक्षा',
    noReviewsYet: 'अहिलेसम्म समीक्षा छैन।',
    leaveReview: 'सम्पन्न पूजाको मूल्याङ्कन गर्नुहोस्',
    rateStarAria: '{rating} तारा दिनुहोस्',
    ratingRequired: 'पठाउनुअघि तारा मूल्याङ्कन छान्नुहोस्।',
    reviewCommentLabel: 'टिप्पणी (ऐच्छिक)',
    reviewCommentPlaceholder: 'यस पण्डित/पुरोहितसँगको आफ्नो अनुभव लेख्नुहोस्...',
    submitReview: 'रेटिङ पठाउनुहोस्',
    submittingReview: 'पठाउँदै...',
    reviewSubmitted: 'समीक्षाका लागि धन्यवाद।',
    reviewSubmitFailed: 'रेटिङ पठाउन सकिएन। कृपया पुनः प्रयास गर्नुहोस्।',
    editReview: 'आफ्नो समीक्षा सच्याउनुहोस्',
    saveReview: 'समीक्षा सुरक्षित गर्नुहोस्',
    savingReview: 'समीक्षा सुरक्षित हुँदैछ...',
    preferredShubhSlotsReq: 'रुचाइएका शुभ मुहूर्त समयहरू *',
    preferredShubhSlotsHeading: 'रुचाइएका शुभ मुहूर्त समयहरू',
    noPreferredShubhSlots: 'शुभ मुहूर्त समय राखिएको छैन।',
    previousGallery: 'विगतका पूजा तथा अनुष्ठानका तस्बिरहरू',
    loadingPhotos: 'तस्बिरहरू लोड हुँदैछन्...',
    noPhotosYet: 'अहिलेसम्म विगतका पूजाका तस्बिरहरू राखिएको छैन।',
    bookShubhSlot: 'शुभ समय बुक गर्नुहोस्',
    close: 'बन्द गर्नुहोस्',

    directoryTitle: 'नजिकका वैदिक पण्डित/पुरोहितहरू',
    directorySubtitle:
      'तपाईंको स्थानको नजिकको दूरी अनुसार क्रमबद्ध। पूजा, हवन वा कथाका लागि सिधै फोन वा शुभ मुहूर्त बुक गर्नुहोस्।',
    areYouPanditCta: 'के तपाईं पण्डित/पुरोहित हुनुहुन्छ? पण्डित/पुरोहित सेवामा जोडिनुहोस्',
    searchPanditsPlaceholder: 'पण्डित/पुरोहितको नाम, स्थान वा पूजा खोज्नुहोस्...',
    allAreas: 'सबै क्षेत्र',
    within5Km: '५ कि.मि. भित्र',
    within15Km: '१५ कि.मि. भित्र',
    allPujasRituals: 'सबै पूजा र अनुष्ठान',
    panditSingular: 'पण्डित/पुरोहित',
    panditsPlural: 'पण्डित/पुरोहितहरू',
    availableWord: 'उपलब्ध',
    resetFilters: 'फिल्टर हटाउनुहोस्',
    noMatchingPandits: 'नजिकै मिल्ने पण्डित/पुरोहित फेला परेनन्',
    noPanditsPublishedDesc:
      'अहिले कुनै पण्डित/पुरोहितले उपलब्धता अन गर्नुभएको छैन। यदि तपाईं पण्डित/पुरोहित हुनुहुन्छ भने Gmail बाट लगइन गरी पण्डित/पुरोहित सेवामा GPS अन गर्नुहोस्।',
    expandFiltersDesc: 'खोजी शब्द हटाउनुहोस् वा दूरी फिल्टर बढाउनुहोस्।',
    registerAsPandit: 'पण्डित/पुरोहितको रूपमा दर्ता गर्नुहोस्',
    shubhAvailable: 'शुभ उपलब्ध',
    listed: 'सूचीकृत',
    sacredServicesShort: 'वैदिक सेवाहरू',
    phoneLabel: 'फोन',
    bookSlot: 'बुक गर्नुहोस्',
    showOnLiveMap: 'लाइभ नक्सामा हेर्नुहोस्',

    bookShubhMuhurat: 'ॐ शुभ मुहूर्त बुकिङ',
    withPandit: 'पण्डित/पुरोहित:',
    pujaRequestSent: 'पूजा संकल्प अनुरोध पठाइयो',
    pujaRequestSentDesc: 'ले तपाईंको अनुरोध प्राप्त गर्नुभएको छ:',
    onDateWord: 'मिति',
    viewPujaBookings: 'मेरा पूजा बुकिङ हेर्नुहोस्',
    signInToBookDesc:
      'शुभ मुहूर्त बुक गर्न र स्वीकृति जानकारी पाउन Gmail बाट लगइन गर्नुहोस्:',
    signInToContinue: 'अगाडि बढ्न Gmail लगइन गर्नुहोस्',
    orCallDirectly: 'वा अहिले नै सिधै फोन गर्नुहोस्:',
    ritualNeeded: 'चाहिने पूजा / अनुष्ठान',
    pujaDate: 'पूजाको मिति',
    yourPhone: 'तपाईंको फोन नम्बर',
    preferredSlot: 'इच्छित शुभ मुहूर्त समय',
    ceremonyAddress: 'पूजा हुने ठेगाना',
    ceremonyAddressPlaceholder: 'घर नं., टोल, मार्ग, शहर',
    sankalpNotesOptional: 'संकल्प / सामग्री नोट (ऐच्छिक)',
    sankalpNotesPlaceholder:
      'जस्तै: पूजा सामग्री पण्डित/पुरोहितले नै ल्याइदिनुपर्ने, गोत्र आदि...',
    sendingRequest: 'अनुरोध पठाउँदै...',
    confirmPujaRequest: 'पूजा अनुरोध पक्का गर्नुहोस्',
    errInvalidPhone:
      'पण्डित/पुरोहितले सम्पर्क गर्न सक्ने ७–२० अंकको सही फोन नम्बर लेख्नुहोस्।',
    errInvalidAddress:
      'कृपया पूजा हुने पूरा ठेगाना (३–२४० अक्षर) लेख्नुहोस्।',
    errInvalidDate: 'कृपया सही पूजा मिति छान्नुहोस्।',
    errBookingFailed:
      'बुकिङ अनुरोध पठाउन सकिएन। कृपया पुनः प्रयास गर्नुहोस्।',

    signedOutBookingsTitle: 'ॐ तपाईंको पूजा बुकिङ र प्रोफाइल',
    signedOutBookingsDesc:
      'आगामी पूजा हेर्न, बुकिङ वा प्रोफाइल विवरण सम्पादन/मेटाउन र स्वीकृति सूचना पाउन Gmail बाट लगइन गर्नुहोस्।',
    myPujaBookingsTitle: 'मेरो प्रोफाइल र पूजा बुकिङ',
    myPujaBookingsDesc:
      'यसै पृष्ठमा आफ्नो प्रोफाइल अद्यावधिक गर्नुहोस् र सबै पूजा बुकिङ व्यवस्थापन गर्नुहोस्।',
    editDeleteProfile: 'प्रोफाइल सच्याउनुहोस् / मेटाउनुहोस्',
    findNearbyPandits: 'नजिकका पण्डित/पुरोहित खोज्नुहोस्',
    myAccountData: 'मेरो खाता र विवरण',
    displayName: 'पूरा नाम',
    defaultPhone: 'सम्पर्क फोन नम्बर',
    saving: 'सुरक्षित हुँदै...',
    saveProfileChanges: 'प्रोफाइल सुरक्षित गर्नुहोस्',
    confirmDeleteAllPrompt: 'तपाईंको सबै विवरण स्थायी रूपमा मेटाउने?',
    deleting: 'मेटिँदैछ...',
    confirmDeleteAll: 'सबै मेटाउनुहोस्',
    keepAccount: 'खाता राख्नुहोस्',
    deleteMyAccountData: 'मेरो खाता विवरण मेटाउनुहोस्',
    loadingBookings: 'तपाईंको पूजा बुकिङ लोड हुँदैछ...',
    noBookingsTitle: 'अहिलेसम्म कुनै पूजा अनुरोध छैन',
    noBookingsDesc:
      'लाइभ नक्साबाट पण्डित/पुरोहित छान्नुहोस् र सुविधाजनक शुभ मुहूर्त बुक गर्नुहोस्।',
    openLiveMap: 'लाइभ नक्सा खोल्नुहोस्',
    panditLabel: 'पण्डित/पुरोहित',
    dateSlotLabel: 'मिति र समय',
    sankalpNotesLabel: 'संकल्प / नोट',
    edit: 'सच्याउनुहोस्',
    updating: 'अद्यावधिक हुँदै...',
    confirmDelete: 'मेटाउने पक्का',
    keep: 'राख्नुहोस्',
    deleteWord: 'मेटाउनुहोस्',
    editPujaRequest: 'पूजा अनुरोध सच्याउनुहोस्',
    saveUpdatedRequest: 'सच्याइएको अनुरोध सुरक्षित गर्नुहोस्',
    savingChanges: 'सुरक्षित हुँदै...',
    profileSavedMsg: 'तपाईंको प्रोफाइल विवरण अद्यावधिक भयो।',

    forVerifiedPandits: 'ॐ वैदिक पण्डित/पुरोहितहरूका लागि',
    panditHeroTitle:
      'नजिकका भक्तजनलाई वैदिक पूजा तथा आध्यात्मिक सेवा प्रदान गर्नुहोस्',
    panditHeroDesc:
      'आफ्नो Gmail खाताबाट १ मिनेटमै दर्ता गर्नुहोस्। पूजाका विशेषता, विगतका अनुष्ठानका तस्बिर राख्नुहोस्, उपलब्ध हुँदा लाइभ GPS खोल्नुहोस् र सिधै फोन वा बुकिङ प्राप्त गर्नुहोस्।',
    signInToRegister: 'दर्ता गर्न Gmail बाट लगइन गर्नुहोस्',
    adminVerification: 'व्यवस्थापक प्रमाणीकरण',
    approvalApproved: 'स्वीकृत',
    approvalPending: 'समीक्षा प्रतीक्षारत',
    approvalRejected: 'रोकिएको / सुधार आवश्यक',
    panditControlCenter: 'ॐ पण्डित/पुरोहित सेवा नियन्त्रण कक्ष',
    panditCompleteReg: 'ॐ पण्डित/पुरोहित दर्ता पूरा गर्नुहोस्',
    panditControlDesc:
      'नजिकै पूजा सेवाका लागि तयार हुँदा आफ्नो लाइभ GPS स्थान अन गर्नुहोस्।',
    panditRegDesc:
      'नक्सामा देखिन तल आफ्नो सम्पर्क विवरण र वैदिक विशेषज्ञता भर्नुहोस्।',
    statusShubhAvailable: 'स्थिति: शुभ उपलब्ध',
    statusUnavailable: 'स्थिति: अनुपलब्ध',
    liveGpsOn: 'लाइभ GPS: अन',
    enableLiveGps: 'लाइभ GPS खोल्नुहोस्',
    saveProfileBeforeGps: 'लाइभ GPS खोल्नुअघि आफ्नो पण्डित/पुरोहित प्रोफाइल सेभ गर्नुहोस्।',
    gpsCoordinatesMustBeNepal: 'यो नक्सामा देखिन नेपालभित्रको स्थान छान्नुहोस्।',
    gpsOutsideNepal: 'तपाईंको हालको GPS स्थान नेपालबाहिर भएकाले यो नक्सामा देखाउन सकिँदैन।',
    gpsCapturedSaveProfile: 'स्थान लिइयो। आफ्नो स्थान देखाउन प्रोफाइल सेभ गर्नुहोस्।',
    updatePinHere: 'यहाँ पिन अपडेट गर्नुहोस्',
    purohitDetailsHeading: 'पुरोहित विवरण र वैदिक सेवाहरू',
    fullNameReq: 'पूरा नाम *',
    directPhoneReq: 'सम्पर्क फोन नम्बर *',
    serviceAddressReq: 'सेवा ठेगाना / मन्दिर क्षेत्र *',
    experienceYrs: 'अनुभव (वर्ष)',
    shortBioLabel: 'छोटो परिचय (भाषा, वैदिक शाखा र परम्परा)',
    specializedServicesReq: 'विशेष धार्मिक पूजा तथा सेवाहरू *',
    addCustomServicePlaceholder: 'थप पूजा सेवा लेख्नुहोस्...',
    addWord: 'थप्नुहोस्',
    latitude: 'अक्षांश (Lat)',
    longitude: 'देशान्तर (Lng)',
    savingProfile: 'प्रोफाइल सुरक्षित हुँदै...',
    saveProfileUpdates: 'प्रोफाइल अपडेट सुरक्षित गर्नुहोस्',
    publishPanditProfile: 'पण्डित/पुरोहित प्रोफाइल प्रकाशित गर्नुहोस्',
    deletePanditPrompt: 'पण्डित/पुरोहित प्रोफाइल र सबै पूजा तस्बिर मेटाउने?',
    deleteMyPanditProfile: 'मेरो पण्डित/पुरोहित प्रोफाइल मेटाउनुहोस्',
    devoteeRequestsTitle: 'मानिसहरूबाट पूजा अनुरोधहरू',
    totalWord: 'जम्मा',
    noIncomingRequests:
      'अहिलेसम्म कुनै पूजा अनुरोध आएको छैन। नजिकका मानिसहरूले देख्न उपलब्धता र लाइभ GPS अन गर्नुहोस्।',
    fromDevotee: 'भक्तजन:',
    decline: 'अस्वीकार',
    accept: 'स्वीकार',
    markCompleted: 'पूजा सम्पन्न',
    confirmWord: 'पक्का',
    previousPhotosTitle: 'विगतका पूजा तथा अनुष्ठानका तस्बिरहरू',
    previousPhotosDesc:
      'विगतका पूजा, हवन र संस्कारका तस्बिर राख्नुहोस्। विवरण सच्याउन वा हटाउन मिल्छ।',
    saveProfileFirstPhotos:
      'तस्बिर अपलोड गर्न पहिले पण्डित/पुरोहित प्रोफाइल सुरक्षित गर्नुहोस्।',
    photoCaptionPlaceholder: 'छोटो विवरण (जस्तै: प्रातः हवन)',
    uploadingPhoto: 'तस्बिर अपलोड हुँदैछ...',
    uploadRitualPhoto: 'पूजा तस्बिर अपलोड गर्नुहोस्',
    editRitualPhoto: 'पूजा तस्बिर सच्याउनुहोस्',
    ritualPujaName: 'पूजा / अनुष्ठानको नाम',
    captionLabel: 'विवरण',
    savePhotoDetails: 'तस्बिर विवरण सुरक्षित गर्नुहोस्',

    notificationsTitle: 'सूचनाहरू',
    muteNotificationSound: 'सूचनाको आवाज बन्द गर्नुहोस्',
    enableNotificationSound: 'सूचनाको आवाज खोल्नुहोस्',
    enablePushNotifications: 'पृष्ठभूमि सूचना खोल्नुहोस्',
    disablePushNotifications: 'पृष्ठभूमि सूचना बन्द गर्नुहोस्',
    pushSetupRequired: 'पुष सूचनाका लागि Firebase सेटअप आवश्यक छ।',
    pushUnsupported: 'यो ब्राउजरमा पुष सूचना समर्थित छैन।',
    checkingPushSupport: 'सूचना समर्थन जाँच हुँदैछ...',
    pushPermissionDenied: 'ब्राउजर सेटिङमा सूचना अनुमति रोकिएको छ।',
    pushNotificationsFailed: 'पुष सूचना परिवर्तन हुन सकेन। पुनः प्रयास गर्नुहोस्।',
    unreadWord: 'नपढिएको',
    markAllRead: 'सबै पढिएको बनाउनुहोस्',
    noNotificationsYet: 'अहिलेसम्म कुनै सूचना छैन',
    noNotificationsDesc:
      'बुकिङ अनुरोध, स्वीकृति र पण्डित/पुरोहित प्रमाणीकरणका सूचनाहरू यहाँ तुरुन्तै देखिनेछन्।',
    justNow: 'भर्खरै',
    unreadBadge: 'नयाँ',
    viewDetails: 'विवरण हेर्नुहोस्',
    markRead: 'पढियो',

    adminRestrictedTitle: 'व्यवस्थापक पहुँच सीमित छ',
    adminRestrictedDesc: 'यस इमेलबाट Gmail लगइन गर्नुहोस्:',
    adminConsoleTag: 'ॐ प्रमाणित व्यवस्थापक कक्ष',
    adminPanelTitle: 'Purohitbaaje व्यवस्थापक प्यानल',
    adminPanelSubtitle:
      'पण्डित प्रोफाइल स्वीकृति, प्रयोगकर्ता/बुकिङ व्यवस्थापन र सूचना पठाउनुहोस्।',
    addPanditProfile: 'पण्डित/पुरोहित थप्नुहोस्',
    panditAccountNotice:
      'यसले लगइन खाता र पण्डित/पुरोहित प्रोफाइल बनाउँछ। इमेल र पासवर्ड पण्डितलाई दिनुहोस्।',
    addUser: 'प्रयोगकर्ता थप्नुहोस्',
    createUser: 'प्रयोगकर्ता खाता बनाउनुहोस्',
    passwordOptional: 'पासवर्ड (नबदल्न खाली छोड्नुहोस्)',
    passwordLengthError: 'पासवर्ड ८–१२८ वर्णको हुनुपर्छ।',
    adminDeleteUserPrompt: 'यसले लगइन खाता र सम्बन्धित विवरण स्थायी रूपमा मेटाउँछ।',
    statPandits: 'पण्डित/पुरोहित',
    statPanditPending: 'प्रतीक्षारत पण्डित/पुरोहित',
    statUsers: 'प्रयोगकर्ता',
    statPendingPujas: 'प्रतीक्षारत पूजा',
    tabSendNotice: 'सूचना पठाउनुहोस्',
    adminSearchPlaceholder: 'नाम, फोन, इमेल वा पूजा खोज्नुहोस्...',
    loadingPlatformRecords: 'सबै विवरण लोड हुँदैछ...',
    approve: 'स्वीकृत गर्नुहोस्',
    reject: 'अस्वीकृत',
    approveBooking: 'बुकिङ स्वीकृत गर्नुहोस्',
    sendNotificationTitle: 'प्रयोगकर्ता वा पण्डितलाई सूचना पठाउनुहोस्',
    recipientLabel: 'प्राप्तकर्ता',
    selectRecipient: 'प्राप्तकर्ता छान्नुहोस्...',
    allPanditsOption: 'सबै पण्डित/पुरोहित',
    allUsersOption: 'सबै प्रयोगकर्ताहरू',
    titleLabel: 'शीर्षक',
    messageLabel: 'सन्देश',
    sendNotificationBtn: 'सूचना पठाउनुहोस्',
    sendingWord: 'पठाउँदै...',
    allFilter: 'सबै',

    todayWord: 'आज',
    prevMonth: 'अघिल्लो महिना',
    nextMonth: 'अर्को महिना',
    dateBlockedByPandit:
      'पण्डितजीले यो पूरा मिति उपलब्ध नहुने भनी बन्द गर्नुभएको छ। कृपया अर्को मिति छान्नुहोस्।',
    allSlotsBlockedOnDate:
      'यस मितिका सबै मुहूर्त समय बन्द छन्। कृपया अर्को मिति छान्नुहोस्।',
    slotUnavailable: 'बन्द',
    upcomingUnavailableDates: 'बन्द मितिहरू:',
    bsCalendarLabel: 'वि.सं. (BS)',
    adCalendarLabel: 'इ.सं. (AD)',
    pujaDateBs: 'पूजा मिति (नेपाली वि.सं. पात्रो)',
    profilePhotoLabel: 'Gmail प्रोफाइल फोटो',
    profilePhotoHelp:
      'यो फोटो तपाईंको Gmail प्रोफाइलबाट लिइएको हो।',
    panditPhotoLabel: 'पण्डित/पुरोहित Gmail प्रोफाइल फोटो',
  },
};

const LanguageContext = createContext({
  lang: 'en',
  setLang: () => {},
  toggleLang: () => {},
  t: TRANSLATIONS.en,
});

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved === 'ne' ? 'ne' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = (next) => setLangState(next);
  const toggleLang = () => setLangState((prev) => (prev === 'en' ? 'ne' : 'en'));

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        t: TRANSLATIONS[lang],
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useI18n() {
  return useContext(LanguageContext);
}

export function translateService(service, lang) {
  if (lang === 'en') return service;
  return SERVICE_NE[service] || service;
}

export function translateSlot(slot, lang) {
  if (lang === 'en') return slot;
  return SLOT_NE[slot] || slot;
}

export function translateBookingStatus(status, lang) {
  if (lang === 'en') {
    const map = {
      pending: 'Pending Confirmation',
      confirmed: 'Confirmed',
      completed: 'Completed',
      cancelled: 'Cancelled',
    };
    return map[status] || status;
  }
  const mapNe = {
    pending: 'स्वीकृति प्रतीक्षारत',
    confirmed: 'स्वीकृत',
    completed: 'सम्पन्न',
    cancelled: 'रद्द',
  };
  return mapNe[status] || status;
}

export function translateApprovalStatus(status, lang) {
  if (lang === 'en') {
    const map = {
      pending: 'Pending',
      approved: 'Approved',
      rejected: 'Rejected',
    };
    return map[status] || status;
  }
  const mapNe = {
    pending: 'प्रतीक्षारत',
    approved: 'स्वीकृत',
    rejected: 'अस्वीकृत',
  };
  return mapNe[status] || status;
}

export function translateNotificationType(type, lang) {
  if (lang === 'en') {
    const map = {
      booking_request: 'New Request',
      booking_approved: 'Approved',
      booking_declined: 'Declined',
      booking_completed: 'Completed',
      booking_cancelled: 'Cancelled',
      booking_updated: 'Updated',
      pandit_pending_approval: 'Pandit/Purohit Review',
      pandit_approved: 'Verified',
      pandit_rejected: 'Action Needed',
      admin_notice: 'Admin Notice',
    };
    return map[type] || 'Update';
  }
  const mapNe = {
    booking_request: 'नयाँ अनुरोध',
    booking_approved: 'स्वीकृत',
    booking_declined: 'अस्वीकृत',
    booking_completed: 'सम्पन्न',
    booking_cancelled: 'रद्द',
    booking_updated: 'अद्यावधिक',
    pandit_pending_approval: 'पण्डित/पुरोहित समीक्षा',
    pandit_approved: 'प्रमाणित',
    pandit_rejected: 'सुधार आवश्यक',
    admin_notice: 'प्रशासन सूचना',
  };
  return mapNe[type] || 'सूचना';
}

const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTHS_NE = [
  'जनवरी',
  'फेब्रुअरी',
  'मार्च',
  'अप्रिल',
  'मे',
  'जुन',
  'जुलाई',
  'अगस्ट',
  'सेप्टेम्बर',
  'अक्टोबर',
  'नोभेम्बर',
  'डिसेम्बर',
];

export function getMonthYearLabel(year, monthIndex, lang) {
  const m = lang === 'ne' ? MONTHS_NE[monthIndex] : MONTHS_EN[monthIndex];
  return `${m} ${year}`;
}

export function getWeekdayLabels(lang) {
  if (lang === 'ne') {
    return ['आइत', 'सोम', 'मंगल', 'बुध', 'बिहि', 'शुक्र', 'शनि'];
  }
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
}
