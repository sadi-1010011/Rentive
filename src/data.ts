/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Category, Asset, Booking, MaintenanceLog, Customer } from '@/types';

export const INITIAL_CATEGORIES: Category[] = [
  {
    id: 'consoles',
    title: 'Gaming Consoles',
    description: 'Current and next-gen gaming consoles including PlayStation 5 and PS4.',
    itemCount: 24,
    image: '/ps5_console_1785199669985.png',
  },
  {
    id: 'controllers',
    title: 'Controllers & Accessories',
    description: 'DualSense, DualShock, and premium controllers for competitive gaming.',
    itemCount: 45,
    image: '/dualsense_controller_1785199680506.png',
  },
  {
    id: 'monitors',
    title: 'Gaming Monitors',
    description: 'High refresh rate, 4K, and curved displays for immersive experiences.',
    itemCount: 82,
    image: '/gaming_monitor_1785199706553.png',
  },
  {
    id: 'furniture_simulators',
    title: 'Chairs & Simulators',
    description: 'Ergonomic gaming chairs, racing wheels, and flight simulator setups.',
    itemCount: 31,
    image: '/gaming_chair_1785199692217.png',
  }
];

export const INITIAL_ASSETS: Asset[] = [
  {
    id: 'PS5-001',
    name: 'PlayStation 5 Console',
    category: 'Gaming Consoles',
    sku: 'PS5-001',
    image: '/ps5_console_1785199669985.png',
    rate: 500,
    replacementValue: 45000,
    healthScore: 98,
    status: 'Available',
    utilization: 84
  },
  {
    id: 'CHR-044',
    name: 'Premium Gaming Chair',
    category: 'Chairs & Simulators',
    sku: 'CHR-044',
    image: '/gaming_chair_1785199692217.png',
    rate: 450,
    replacementValue: 12000,
    healthScore: 92,
    status: 'Rented',
    utilization: 78
  },
  {
    id: 'SIM-921',
    name: 'Racing Steering Wheel',
    category: 'Chairs & Simulators',
    sku: 'SIM-921',
    image: '/steering_wheel_1785199732497.png',
    rate: 650,
    replacementValue: 25000,
    healthScore: 65,
    status: 'Maintenance',
    utilization: 40
  },
  {
    id: 'MON-840',
    name: 'Curved Gaming Monitor',
    category: 'Gaming Monitors',
    sku: 'MON-840',
    image: '/gaming_monitor_1785199706553.png',
    rate: 850,
    replacementValue: 18000,
    healthScore: 100,
    status: 'Available',
    utilization: 92
  },
  {
    id: 'CTR-001',
    name: 'DualSense Edge Controller',
    category: 'Controllers & Accessories',
    sku: 'CTR-001',
    image: '/dualsense_controller_1785199680506.png',
    rate: 200,
    replacementValue: 25000,
    healthScore: 92,
    status: 'Available',
    utilization: 78
  },
  {
    id: 'AUD-001',
    name: 'Wireless Gaming Headset',
    category: 'Controllers & Accessories',
    sku: 'AUD-001',
    image: '/gaming_headset_1785199742440.png',
    rate: 150,
    replacementValue: 8000,
    healthScore: 95,
    status: 'Available',
    utilization: 60
  },
  {
    id: 'PS5-002',
    name: 'PlayStation 5 Console',
    category: 'Gaming Consoles',
    sku: 'PS5-002',
    image: '/ps5_console_1785199669985.png',
    rate: 500,
    replacementValue: 45000,
    healthScore: 100,
    status: 'Available',
    utilization: 10
  },
  {
    id: 'CTR-002',
    name: 'DualSense Edge Controller',
    category: 'Controllers & Accessories',
    sku: 'CTR-002',
    image: '/dualsense_controller_1785199680506.png',
    rate: 200,
    replacementValue: 25000,
    healthScore: 98,
    status: 'Available',
    utilization: 25
  }
];

export const INITIAL_BOOKINGS: Booking[] = [
  {
    id: 'B-2001',
    customerName: 'Sarah Jenkins',
    customerEmail: 'sarah.j@residential.net',
    customerAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDDQScfmIEjDaMYloO30CD79q3eNKb0xrSY72IeRk_vHdNFMvp16v3IGKrNGcuTSe2kp_qg_TDAqUrZ_KYdcmREH_ixthta7j5f7EKaMlF5thH6kpYYMkkg4dB2aV2v9ae_GYwPaVx-9mnp8eL3dHxWamXn3LoYWA8W5gP8WyXLqktmjb93QM7O0FxgmtxFSIRB0iy-mR_ssFT2f9w11-ZYCYsTJgx7nS5XbonwkLszFdjY1GM9Np_h',
    customerTier: 'Premium',
    assetName: 'PlayStation 5 Console',
    startDate: 'Oct 15, 2024',
    endDate: 'Oct 22, 2024',
    status: 'Ready for Pickup',
    details: 'Customer requested an extra controller. Make sure it is packed.',
    total: 12500,
    deliveryType: 'Pickup',
    insuranceType: 'Premium'
  },
  {
    id: 'B-2002',
    customerName: 'Michael Chang',
    customerEmail: 'm.chang@corporate.com',
    customerAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBr_ORzYE84s-5Yte9vUKTDr7YTmVqQY6eXUhRDh5iviGFCCIbc7XoANw_g1cgu1cnBoFC702-ycJppuRq6Y-c8nLSnDpc4TiFnNs3WNEnIw3hR3U483bGfHo9xVfCnfKQ0V8oJ7kW-zSfTGj-zRkIS_q1r4LCxoxNX9xDX6opMQlDAQk1WH9JRpehYKzfpOk-GQuT-dLX5cqtR5zx2nlMUkKqwCupZWi8uNU-2T6xynNSNDF6tZsDu',
    customerTier: 'Standard',
    assetName: 'Racing Steering Wheel',
    startDate: 'Oct 18, 2024',
    endDate: 'Nov 05, 2024',
    status: 'Overdue Payment',
    details: 'Awaiting final deposit confirmation for the racing setup.',
    total: 34000,
    deliveryType: 'Delivery',
    insuranceType: 'Basic'
  },
  {
    id: 'B-2003',
    customerName: 'Elena & David',
    customerEmail: 'elena.david@lifestyle.com',
    customerAvatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBzOisOVyXFT9TN29FAx8kiTeF5i1bWT6GyuXPsztZqAVkaFqnBZTfxuH9wCi1GY6FSYr3v9S_wqEh69C543Qgxqeo45Lp4gTPlcfOk8GXxfqNXROTN8_XFB9dSnEGot0apQSaEnofvpifRpNqG73Uu65j48LTV2KkC5lSVHMsKt_Kj8ctHiThAEvYFKjAAU2lTHh8-T-eugmfo3oehMIbQhFwcagJae6HvZtLoi8a5AmlwIl8OAIWH',
    customerTier: 'VIP Gold',
    assetName: 'Curved Gaming Monitor',
    startDate: 'Oct 20, 2024',
    endDate: 'Oct 25, 2024',
    status: 'Out for Delivery',
    details: 'Fragile delivery requested.',
    total: 19530,
    deliveryType: 'Delivery',
    insuranceType: 'Premium'
  }
];

export const INITIAL_CUSTOMERS: Customer[] = [
  {
    id: 'C-01',
    name: 'Eleanor Vance',
    email: 'eleanor.vance@studio.com',
    phone: '+1 (555) 294-8110',
    avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBPefIuXhWlDtj3O3uF9bfFF0xK1WfL17hLxfc2ZtoksRkNPuncfJN6H4roeX25mkeHIn-MjEQD3a5QxpMZx6HarXYE59niZz1WJ0vRZSG8KDJ2xTRXHx5h5UK2LZglGKVHC54E5Cefz0ALd6b3ip-sebzIDf2aR_nzpbRH3xMaJ1z35JZc3wuyTqvSSf87sntJ3hbYujWCKarGlwRTSCNYAYjNgEUSG3x2gu5vTSFO2ZCEznJjjHqS',
    tier: 'VIP Gold',
    dob: '1982-05-14'
  },
  {
    id: 'C-02',
    name: 'Marcus Chen',
    email: 'm.chen@logistics.com',
    phone: '+1 (555) 302-1849',
    avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAsRVzNuw1ijBhkL6fBNMw_HaQdd0nHwRMLdO2WFqA0NKggVPeKRmKA1kU7eG54hJAMt1jum1MGPhkfL8ZHDeCHdxhTntiPIXcgC4X7yXF0Oj6QYUAl35so-7e8jwrDOGp8CVX6RTiCmm4vK5nCKYMDQ70MeqKSuNyKQkpiu9AuWuTK4fBWfqsoJamSHbz0m2kltv04q98DMBS_1b_xgkcvU_GRQVDdda-fJf0RHd3D4um9MbokYbVl',
    tier: 'Standard',
    dob: '1991-11-23'
  },
  {
    id: 'C-03',
    name: 'Sarah Jenkins',
    email: 'sarah.j@residential.net',
    phone: '+1 (555) 123-4567',
    avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDDQScfmIEjDaMYloO30CD79q3eNKb0xrSY72IeRk_vHdNFMvp16v3IGKrNGcuTSe2kp_qg_TDAqUrZ_KYdcmREH_ixthta7j5f7EKaMlF5thH6kpYYMkkg4dB2aV2v9ae_GYwPaVx-9mnp8eL3dHxWamXn3LoYWA8W5gP8WyXLqktmjb93QM7O0FxgmtxFSIRB0iy-mR_ssFT2f9w11-ZYCYsTJgx7nS5XbonwkLszFdjY1GM9Np_h',
    tier: 'Premium',
    dob: '1988-08-08'
  }
];

export const INITIAL_LOGS: MaintenanceLog[] = [
  {
    id: 'L-01',
    title: 'Controller Analog Stick Replacement',
    date: 'Oct 5, 2024',
    status: 'Completed',
    technician: 'Alex Rivera',
    cost: 1200.00,
    description: 'Replaced both analog sticks due to stick drift.'
  },
  {
    id: 'L-02',
    title: 'Firmware Update v2.0',
    date: 'Aug 12, 2024',
    status: 'Completed',
    technician: 'Internal',
    cost: 0.00,
    description: 'Updated system core firmware to v2.0 for higher video stability.'
  },
  {
    id: 'L-03',
    title: 'Console Cleaning & Dusting',
    date: 'Jun 15, 2024',
    status: 'Completed',
    technician: 'Alex Rivera',
    cost: 450.00,
    description: 'Internal dusting and cleaning to prevent overheating.'
  }
];
