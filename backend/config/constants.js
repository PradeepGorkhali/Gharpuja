export const ADMIN_EMAIL =
  process.env.ADMIN_EMAIL || 'adhikaripradeep11@gmail.com';

export const RITUAL_SERVICES = [
  'Griha Pravesh',
  'Satyanarayan Katha',
  'Ganesh Puja',
  'Rudrabhishek',
  'Vastu Shanti',
  'Marriage / Vivah',
  'Namkaran',
  'Bratabanda',
  'Paashni',
  'Grahashanti',
  'Mundan Sanskar',
  'Havan / Yagna',
  'Navagraha Shanti',
  'Shraddha / Pitru Puja',
  'Lakshmi Puja',
];

export const DEFAULT_TIME_SLOTS = [
  'Early Morning (6:00 AM - 8:30 AM)',
  'Morning (8:30 AM - 11:30 AM)',
  'Midday (12:00 PM - 3:00 PM)',
  'Evening (4:30 PM - 7:30 PM)',
  'Night / Special Muhurat',
];

export const NEPAL_COORDINATE_BOUNDS = {
  minLatitude: 26.3,
  maxLatitude: 30.5,
  minLongitude: 80,
  maxLongitude: 88.3,
};

export const VALIDATION_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  PHONE_PATTERN: /^[0-9+\-\s()]{7,20}$/,
  DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  FULL_NAME_MIN: 2,
  FULL_NAME_MAX: 100,
  DISPLAY_NAME_MAX: 100,
  ADDRESS_MIN: 5,
  ADDRESS_MAX: 240,
  CEREMONY_ADDRESS_MIN: 3,
  CEREMONY_ADDRESS_MAX: 240,
  PHONE_MIN: 7,
  PHONE_MAX: 20,
  BIO_MAX: 500,
  NOTES_MAX: 500,
  REVIEW_COMMENT_MAX: 500,
  SERVICES_MAX: 15,
  SLOTS_MAX: 8,
  SERVICE_NAME_MAX: 80,
  SLOT_NAME_MAX: 60,
  CAPTION_MAX: 120,
  BLOCK_NOTE_MAX: 120,
  IMAGE_DATA_MAX: 250000,
  NOTIF_TITLE_MAX: 120,
  NOTIF_MESSAGE_MAX: 400,
};
