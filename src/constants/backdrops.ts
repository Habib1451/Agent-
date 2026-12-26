import { BackdropTemplate } from '../types/shorts';

export const HERO_CREATOR_IMAGE = '/src/assets/images/hero_creator_frame_1798279195861.jpg';

export const BACKDROP_TEMPLATES: BackdropTemplate[] = [
  {
    id: 'dark_studio',
    nameBn: 'ডার্ক স্টুডিও',
    nameEn: 'Dark Studio',
    imageUrl: '/src/assets/images/backdrop_dark_studio_1798279194708.jpg',
    accentColor: '#DC2626',
    overlayGradient: 'linear-gradient(180deg, rgba(10,12,15,0.42) 0%, rgba(10,12,15,0.58) 55%, rgba(10,12,15,0.88) 100%)',
    scrimAlpha: 0.45,
  },
  {
    id: 'golden_horizon',
    nameBn: 'গোল্ডেন হরাইজন',
    nameEn: 'Golden Horizon',
    imageUrl: '/src/assets/images/backdrop_golden_horizon_1798279195705.jpg',
    accentColor: '#F59E0B',
    overlayGradient: 'linear-gradient(180deg, rgba(15,23,42,0.38) 0%, rgba(15,23,42,0.52) 55%, rgba(15,23,42,0.88) 100%)',
    scrimAlpha: 0.42,
  },
  {
    id: 'urban_night',
    nameBn: 'নাইট সিটি',
    nameEn: 'Urban Night',
    imageUrl: '/src/assets/images/backdrop_urban_night_1798279195010.jpg',
    accentColor: '#38BDF8',
    overlayGradient: 'linear-gradient(180deg, rgba(12,18,30,0.44) 0%, rgba(12,18,30,0.6) 55%, rgba(12,18,30,0.9) 100%)',
    scrimAlpha: 0.46,
  },
  {
    id: 'tech_minimal',
    nameBn: 'টেক মিনিমাল',
    nameEn: 'Tech Minimal',
    imageUrl: '/src/assets/images/backdrop_tech_minimal_1798279194535.jpg',
    accentColor: '#E11D48',
    overlayGradient: 'linear-gradient(180deg, rgba(9,9,11,0.46) 0%, rgba(9,9,11,0.62) 55%, rgba(9,9,11,0.92) 100%)',
    scrimAlpha: 0.48,
  },
];

export const NICHE_OPTIONS = [
  { id: 'tech', label: 'টেক ও এআই' },
  { id: 'facts', label: 'অজানা তথ্য' },
  { id: 'motivation', label: 'মোটিভেশন' },
  { id: 'business', label: 'ব্যবসা ও ইনকাম' },
  { id: 'islamic', label: 'ইতিহাস ও শিক্ষা' },
  { id: 'health', label: 'স্বাস্থ্য টিপস' },
];

export const VOICE_OPTIONS = [
  { id: 'Kore', label: 'Kore', desc: 'স্পষ্ট ও পেশাদার' },
  { id: 'Puck', label: 'Puck', desc: 'উদ্যমী ও প্রাণবন্ত' },
  { id: 'Charon', label: 'Charon', desc: 'গভীর ও গম্ভীর' },
  { id: 'Fenrir', label: 'Fenrir', desc: 'শক্তিশালী নারেটর' },
  { id: 'Zephyr', label: 'Zephyr', desc: 'নরম ও সাবলীল' },
] as const;

export const YOUTUBE_CATEGORIES = [
  { id: '22', label: 'People & Blogs' },
  { id: '28', label: 'Science & Tech' },
  { id: '27', label: 'Education' },
  { id: '24', label: 'Entertainment' },
  { id: '26', label: 'Howto & Style' },
  { id: '25', label: 'News & Politics' },
];
