/**
 * Seed data for initial application state.
 * Used by repositories to populate localStorage on first load.
 */

import type {
  Category,
  Asset,
  Booking,
  MaintenanceLog,
  Customer,
  Payment,
  AppNotification,
} from '@/types';

export const SEED_CATEGORIES: Category[] = [
  {
    id: 'cinema',
    title: 'Cinema Cameras',
    description: 'Premium digital cinema cameras and accessories for professional film production.',
    itemCount: 24,
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuAtxYjUaXaw7kqw98tB8TLk_1aNJabOz1yn3MqfHcTOMbdMOq2CLh1cyp0HXfhMOd5q68fH6fyg2ge2zAFfOLKNR1j5I_MLRnO5KZR5RoqMxLD21E_iI6orn4NTM99N-ow2yM4ABDgOlNf-BXUuYBwhwgf8u-nyxnknY70TNE6U3E1TG2uEk7_WdVAOQbkUF5z_BlsfWeTcxpWA0ZE9kaJsEyuy4s3Zp_qHW63WkRCI1Cu31WUTNii',
  },
  {
    id: 'lighting',
    title: 'Lighting Kits',
    description: 'Comprehensive lighting solutions ranging from compact LEDs to heavy-duty HMIs.',
    itemCount: 45,
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuAZ0URCVuvyzh7S9YLroRsSkuonEEGUh8fj446GCCZHU2fBWKWegIZS_8zuBLxqEUsp8VrZr3ee5Y5N9-F9272bgnlarxJzLzw9r2nvOYN03eo5z4reNo1qeAuTrE_UPNz0bjwQFxC9wnSKo6fbq7t3LSRJBnsLFi0pI3cfU2ze15KDuu556SFbtbgJSuXiWdfsjmbHuycS3q7Gk1alEBjxZFsiVuqp-mwJZsVJ1BqqTCtSihaAcJ_C',
  },
  {
    id: 'grip',
    title: 'Grip & Support',
    description: 'Tripods, C-stands, sliders, and essential mounting hardware for stable shots.',
    itemCount: 82,
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuB4zcJaZiPMMhmcn3RRtq6A8tGZDmYSKl2Tx6zF7uE9F47PTjmekkN89RMSJ13bzj9uVx6myF42Nanm2rAukRdPpuKEEFVPk-VOn_webWTVul9zITLQuW8dwONiO4xgmbbaN4At0fyyeL8soWF5FhCOYcvJ-X7DnYQnn0bW8iTG6QBo4yBuC6kDuy1HKoj1xLtX0z6x4AqLrUqPOhAzIiEJ8Wq9akZI0aV75YEsOLA4X9dzOnf8eVHI',
  },
  {
    id: 'audio',
    title: 'Audio Gear',
    description: 'Microphones, mixers, boom poles, and wireless audio systems.',
    itemCount: 31,
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuAANKEobNPf3-r8YyOUdRX-36QF9ml7QDVY3lWXjkKcVS5awlRWU1LKsNq-N2FG8S7ewSqeH1YpYGz9c8y57FRlPIWBqNrH8kFpMbXPxLAmx1sqk6yfW6EBFBnejYRVYA1UaNW5ulSc8mnJmU9i7RPokA44HEYX9ZklQxI9bPjv6lSbqRnmzFTcFhqWA9hZbEAVVYVt3nDWFpNs193V3J_C4zzIWDtqtn27UjCaDLVzKzaD20szwOd8',
  },
];

export const SEED_ASSETS: Asset[] = [
  {
    id: 'CAM-7829',
    name: 'Sony FX3 Cinema',
    category: 'Cinema Cameras',
    sku: 'CAM-7829',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuCWUO4Swk1nmsAWkYXbfRJPo-EKdu7z3ZmyC4FRbD2ywMahLWD-ys2Q0Vg7Anc8RbhgISppfjDZ9u4qZJey_aBioHFNe7S7Yd19c1S6mtzKgXDykICoybQrcAwctm9kTamhW6zaQu1VHMX_ipgxZZpssU4hjwQnPrpr0629NSFnfZcLCUlT-oCQcCmwxrK3aEwq9Y5hZrZyZdTJmSL0S8Y5WBT1WSP5quXmlFs1iyynWJmnoj_vX6fk',
    rate: 150,
    replacementValue: 3900,
    healthScore: 98,
    status: 'Available',
    utilization: 84,
  },
  {
    id: 'FUR-1044',
    name: 'Eames Lounge Replica',
    category: 'Furniture',
    sku: 'FUR-1044',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuC09OMt7Skb7OH-S2aAYY1M2Jd86L66mKzjohrbKxykohnviraR79b1sz0VEoQn9qftQmX-RSolOWQu6JBhwqFpBl9oUYwkNNDWLgQyo17QOOhjU6HrNcsB3vYdsWRVOnFhaTSlMM8UspNzo3dYdiIDi-1qBSKOPFTNxIhoEJuTZe9L5c38ewLR7xbccKAgQAdxSJrDS6feONoAsahQw-enI7tEYg4gLntr4VB4Cz5D5jom1oE39cEp',
    rate: 45,
    replacementValue: 1200,
    healthScore: 92,
    status: 'Rented',
    utilization: 78,
  },
  {
    id: 'CON-9921',
    name: 'Honda 6500W Generator',
    category: 'Construction',
    sku: 'CON-9921',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuDb4B1hwPl8mdQesQIvyvBMa7z2vh3y0fwHIJVuEDqq119uJ2LumIC0b5gtx7vHO1-RhDWd5ZJ4VFhRJmAE-MUiX-BO0gsawWnJMqUOhbRH1322Oau5VCgJYenrxV8Pg27NI5sxWrv1ffuwZp02m6YLpqDulerccvhcuOIoszCdDBX1m0B0T9_P89mwDk_6g7vTSJL7IzC0LypKVZO7LkXA7qhKcQLlmo4Seyf7355BKoLNXtamX2gG',
    rate: 65,
    replacementValue: 2500,
    healthScore: 65,
    status: 'Maintenance',
    utilization: 40,
  },
  {
    id: 'CAM-7840',
    name: 'Aputure 300d Kit',
    category: 'Lighting Kits',
    sku: 'CAM-7840',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuAUJwQcmAicavqzbHpj69C0Qxp5xi9iy7A-5TFCAmzGEeuRzsG81FqAxi043gH19qS9P9fjNeDgLCkZiyAglZrGX7TsPGsupfLjP3K3tUssBl3NJHwUArCvyFOn9ZWGs0QQ5GcVnS54zAzwD1JLz0diQaWZp3o9rfDIGO22oCjfZHx6nIHGJag3fcqBv0dFtjrKmXJVtoCnTZ1eSpgfVh4P4y2FlUlTe2MjEtoX5hM4un3slCs2I2qM',
    rate: 85,
    replacementValue: 1800,
    healthScore: 100,
    status: 'Available',
    utilization: 92,
  },
  {
    id: 'CAM-A74-001',
    name: 'Sony A7IV Camera',
    category: 'Cinema Cameras',
    sku: 'CAM-A74-001',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuD7m0xIoWKTSSZuuwwAv3b8mUpte7V-i1YckLR4SPYt_YLgqyjw3wPaWT4pV5-LMuOr6Exm4FnR2ttfhNeEDjKsqw48Pq8gyfI2D-dcqqTuYVgUZ-Cu-ChYZvCcEAKK5JZY7cA4n2fHr6HO4yNofctZ7BrOE712mRyZYyXUWSUdUMb3kag311u69ghtg7TujSw-gireYakxcFhj-f0ZMNdQuTDM0OCSH5X3FdRYFlKJUx9W8R6swReozxuOKFGZftsK2SOgMFaoqHzK0Q',
    rate: 85,
    replacementValue: 2500,
    healthScore: 92,
    status: 'Available',
    utilization: 78,
  },
];

export const SEED_BOOKINGS: Booking[] = [
  {
    id: 'B-2001',
    customerName: 'Sarah Jenkins',
    customerEmail: 'sarah.j@residential.net',
    customerAvatar:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuDDQScfmIEjDaMYloO30CD79q3eNKb0xrSY72IeRk_vHdNFMvp16v3IGKrNGcuTSe2kp_qg_TDAqUrZ_KYdcmREH_ixthta7j5f7EKaMlF5thH6kpYYMkkg4dB2aV2v9ae_GYwPaVx-9mnp8eL3dHxWamXn3LoYWA8W5gP8WyXLqktmjb93QM7O0FxgmtxFSIRB0iy-mR_ssFT2f9w11-ZYCYsTJgx7nS5XbonwkLszFdjY1GM9Np_h',
    customerTier: 'Premium',
    assetName: 'Sony FX3 Cinema',
    assetId: 'CAM-7829',
    startDate: 'Oct 15, 2024',
    endDate: 'Oct 22, 2024',
    status: 'Ready for Pickup',
    details: 'Premium concierge service requested upon arrival. Keyless entry instructions sent.',
    total: 1250,
    deliveryType: 'Pickup',
    insuranceType: 'Premium',
  },
  {
    id: 'B-2002',
    customerName: 'Michael Chang',
    customerEmail: 'm.chang@corporate.com',
    customerAvatar:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuBr_ORzYE84s-5Yte9vUKTDr7YTmVqQY6eXUhRDh5iviGFCCIbc7XoANw_g1cgu1cnBoFC702-ycJppuRq6Y-c8nLSnDpc4TiFnNs3WNEnIw3hR3U483bGfHo9xVfCnfKQ0V8oJ7kW-zSfTGj-zRkIS_q1r4LCxoxNX9xDX6opMQlDAQk1WH9JRpehYKzfpOk-GQuT-dLX5cqtR5zx2nlMUkKqwCupZWi8uNU-2T6xynNSNDF6tZsDu',
    customerTier: 'Standard',
    assetName: 'Aputure 300d Kit',
    assetId: 'CAM-7840',
    startDate: 'Oct 18, 2024',
    endDate: 'Nov 05, 2024',
    status: 'Overdue Payment',
    details: 'Awaiting final deposit confirmation. Follow-up email scheduled for today.',
    total: 3400,
    deliveryType: 'Delivery',
    insuranceType: 'Basic',
  },
  {
    id: 'B-2003',
    customerName: 'Elena & David',
    customerEmail: 'elena.david@lifestyle.com',
    customerAvatar:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuBzOisOVyXFT9TN29FAx8kiTeF5i1bWT6GyuXPsztZqAVkaFqnBZTfxuH9wCi1GY6FSYr3v9S_wqEh69C543Qgxqeo45Lp4gTPlcfOk8GXxfqNXROTN8_XFB9dSnEGot0apQSaEnofvpifRpNqG73Uu65j48LTV2KkC5lSVHMsKt_Kj8ctHiThAEvYFKjAAU2lTHh8-T-eugmfo3oehMIbQhFwcagJae6HvZtLoi8a5AmlwIl8OAIWH',
    customerTier: 'VIP Gold',
    assetName: 'Eames Lounge Replica',
    assetId: 'FUR-1044',
    startDate: 'Oct 20, 2024',
    endDate: 'Oct 25, 2024',
    status: 'Out for Delivery',
    details: 'Welcome package and physical keys are currently en route via courier.',
    total: 1953,
    deliveryType: 'Delivery',
    insuranceType: 'Premium',
  },
];

export const SEED_CUSTOMERS: Customer[] = [
  {
    id: 'C-01',
    name: 'Eleanor Vance',
    email: 'eleanor.vance@studio.com',
    phone: '+1 (555) 294-8110',
    avatar:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuBPefIuXhWlDtj3O3uF9bfFF0xK1WfL17hLxfc2ZtoksRkNPuncfJN6H4roeX25mkeHIn-MjEQD3a5QxpMZx6HarXYE59niZz1WJ0vRZSG8KDJ2xTRXHx5h5UK2LZglGKVHC54E5Cefz0ALd6b3ip-sebzIDf2aR_nzpbRH3xMaJ1z35JZc3wuyTqvSSf87sntJ3hbYujWCKarGlwRTSCNYAYjNgEUSG3x2gu5vTSFO2ZCEznJjjHqS',
    tier: 'VIP Gold',
    dob: '1982-05-14',
  },
  {
    id: 'C-02',
    name: 'Marcus Chen',
    email: 'm.chen@logistics.com',
    phone: '+1 (555) 302-1849',
    avatar:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuAsRVzNuw1ijBhkL6fBNMw_HaQdd0nHwRMLdO2WFqA0NKggVPeKRmKA1kU7eG54hJAMt1jum1MGPhkfL8ZHDeCHdxhTntiPIXcgC4X7yXF0Oj6QYUAl35so-7e8jwrDOGp8CVX6RTiCmm4vK5nCKYMDQ70MeqKSuNyKQkpiu9AuWuTK4fBWfqsoJamSHbz0m2kltv04q98DMBS_1b_xgkcvU_GRQVDdda-fJf0RHd3D4um9MbokYbVl',
    tier: 'Standard',
    dob: '1991-11-23',
  },
  {
    id: 'C-03',
    name: 'Sarah Jenkins',
    email: 'sarah.j@residential.net',
    phone: '+1 (555) 123-4567',
    avatar:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuDDQScfmIEjDaMYloO30CD79q3eNKb0xrSY72IeRk_vHdNFMvp16v3IGKrNGcuTSe2kp_qg_TDAqUrZ_KYdcmREH_ixthta7j5f7EKaMlF5thH6kpYYMkkg4dB2aV2v9ae_GYwPaVx-9mnp8eL3dHxWamXn3LoYWA8W5gP8WyXLqktmjb93QM7O0FxgmtxFSIRB0iy-mR_ssFT2f9w11-ZYCYsTJgx7nS5XbonwkLszFdjY1GM9Np_h',
    tier: 'Premium',
    dob: '1988-08-08',
  },
];

export const SEED_MAINTENANCE_LOGS: MaintenanceLog[] = [
  {
    id: 'L-01',
    title: 'Sensor Cleaning & Calibration',
    date: 'Oct 5, 2024',
    status: 'Completed',
    technician: 'Alex Rivera',
    cost: 120.0,
    description: 'Cleaned mirror box and physical sensor path. Recalibrated visual offset metrics.',
    assetId: 'CAM-7829',
  },
  {
    id: 'L-02',
    title: 'Firmware Update v2.0',
    date: 'Aug 12, 2024',
    status: 'Completed',
    technician: 'Internal',
    cost: 0.0,
    description:
      'Updated system core firmware to v2.0 for higher video stability and better auto-focus.',
    assetId: 'CAM-7829',
  },
  {
    id: 'L-03',
    title: 'Minor Body Repair',
    date: 'Jun 15, 2024',
    status: 'Completed',
    technician: 'Alex Rivera',
    cost: 45.0,
    description: 'Handgrip rubber replacement due to natural premium wear.',
    assetId: 'CAM-7829',
  },
];

export const SEED_PAYMENTS: Payment[] = [
  {
    id: 'PAY-001',
    bookingId: 'B-2001',
    customerId: 'C-03',
    customerName: 'Sarah Jenkins',
    amount: 1250,
    status: 'Paid',
    date: 'Oct 14, 2024',
    method: 'Credit Card',
    description: 'Full payment for Sony FX3 rental (Oct 15-22)',
  },
  {
    id: 'PAY-002',
    bookingId: 'B-2002',
    customerId: 'C-02',
    customerName: 'Michael Chang',
    amount: 1700,
    status: 'Partial',
    date: 'Oct 17, 2024',
    method: 'Bank Transfer',
    description: 'Partial payment for Aputure 300d Kit rental — 50% deposit',
  },
  {
    id: 'PAY-003',
    bookingId: 'B-2003',
    customerId: 'C-01',
    customerName: 'Elena & David',
    amount: 1953,
    status: 'Pending',
    date: 'Oct 19, 2024',
    method: 'Pending',
    description: 'Awaiting payment for Eames Lounge rental',
  },
];

export const SEED_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'N-001',
    type: 'warning',
    title: 'Overdue Payment',
    message: 'Michael Chang has an outstanding payment of $1,700 for booking B-2002.',
    timestamp: new Date().toISOString(),
    read: false,
  },
  {
    id: 'N-002',
    type: 'info',
    title: 'Pickup Scheduled',
    message: 'Sarah Jenkins is scheduled for pickup today at 09:30 AM for Sony FX3 Cinema.',
    timestamp: new Date().toISOString(),
    read: false,
  },
  {
    id: 'N-003',
    type: 'success',
    title: 'Maintenance Completed',
    message: 'Sensor cleaning for CAM-7829 has been completed by Alex Rivera.',
    timestamp: new Date(Date.now() - 86400000).toISOString(),
    read: true,
  },
];
