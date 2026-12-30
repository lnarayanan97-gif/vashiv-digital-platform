export type MascotId =
  | 'emerald'
  | 'blue'
  | 'yellow'
  | 'red'
  | 'purple'
  | 'pink'
  | 'orange'
  | 'cyan';

export type BotState =
  | 'walk'
  | 'run'
  | 'jump'
  | 'land'
  | 'idle'
  | 'sit'
  | 'dance'
  | 'wave'
  | 'chase'
  | 'bump'
  | 'react';

export interface MascotDefinition {
  id: MascotId;
  name: string;
  personality: string;
  role: 'waver' | 'jumper' | 'dancer' | 'chaser' | 'climber' | 'greeter' | 'leaper' | 'explorer';
  colors: {
    highlight: string;
    primary: string;
    shadow: string;
    deep: string;
    eye: string;
    accent: string;
  };
  antennaStyle: 'twin' | 'loop' | 'bolt' | 'fin' | 'crown' | 'hearts' | 'dish' | 'halo';
  speedMultiplier: number;
  jumpPower: number;
  scale: number;
  phrases: string[];
}

export const MASCOT_ROSTER: MascotDefinition[] = [
  {
    id: 'emerald',
    name: 'Vashi',
    personality: 'Runs & waves',
    role: 'waver',
    colors: {
      highlight: '#A7F3D0',
      primary: '#10B981',
      shadow: '#059669',
      deep: '#064E3B',
      eye: '#6EE7B7',
      accent: '#34D399',
    },
    antennaStyle: 'twin',
    speedMultiplier: 1.05,
    jumpPower: 1.0,
    scale: 1.02,
    phrases: ['Welcome to Vashiv Digital!', 'Hi there!', 'Explore Our Apps!'],
  },
  {
    id: 'blue',
    name: 'Volt',
    personality: 'Frequent jumper',
    role: 'jumper',
    colors: {
      highlight: '#BFDBFE',
      primary: '#2563EB',
      shadow: '#1D4ED8',
      deep: '#1E3A8A',
      eye: '#7DD3FC',
      accent: '#60A5FA',
    },
    antennaStyle: 'bolt',
    speedMultiplier: 1.0,
    jumpPower: 1.25,
    scale: 0.96,
    phrases: ['Boing!', 'High jump!', 'Check out Android Apps!'],
  },
  {
    id: 'yellow',
    name: 'Sunny',
    personality: 'Dances & spins',
    role: 'dancer',
    colors: {
      highlight: '#FEF08A',
      primary: '#EAB308',
      shadow: '#CA8A04',
      deep: '#713F12',
      eye: '#FEF9C3',
      accent: '#FDE047',
    },
    antennaStyle: 'halo',
    speedMultiplier: 0.88,
    jumpPower: 0.95,
    scale: 0.95,
    phrases: ['Party time!', 'Groove mode!', 'Built with joy!'],
  },
  {
    id: 'red',
    name: 'Zappy',
    personality: 'Playful chaser',
    role: 'chaser',
    colors: {
      highlight: '#FECDD3',
      primary: '#E11D48',
      shadow: '#BE123C',
      deep: '#881337',
      eye: '#FDA4AF',
      accent: '#FB7185',
    },
    antennaStyle: 'fin',
    speedMultiplier: 1.28,
    jumpPower: 1.08,
    scale: 0.98,
    phrases: ['Tag, you are it!', 'Zoom!', 'Catch me if you can!'],
  },
  {
    id: 'purple',
    name: 'Pip',
    personality: 'Letter climber',
    role: 'climber',
    colors: {
      highlight: '#DDD6FE',
      primary: '#7C3AED',
      shadow: '#6D28D9',
      deep: '#4C1D95',
      eye: '#C4B5FD',
      accent: '#A78BFA',
    },
    antennaStyle: 'crown',
    speedMultiplier: 0.84,
    jumpPower: 1.18,
    scale: 0.94,
    phrases: ['Best seat in the house!', 'Love this logo!', 'On top of VASHIV!'],
  },
  {
    id: 'pink',
    name: 'Mimi',
    personality: 'Sweet waver',
    role: 'greeter',
    colors: {
      highlight: '#FBCFE8',
      primary: '#EC4899',
      shadow: '#DB2777',
      deep: '#831843',
      eye: '#F9A8D4',
      accent: '#F472B6',
    },
    antennaStyle: 'hearts',
    speedMultiplier: 0.92,
    jumpPower: 1.0,
    scale: 0.94,
    phrases: ['Hello friend!', 'So happy you visited!', 'Let us build!'],
  },
  {
    id: 'orange',
    name: 'Hopper',
    personality: 'Platform leaper',
    role: 'leaper',
    colors: {
      highlight: '#FED7AA',
      primary: '#EA580C',
      shadow: '#C2410C',
      deep: '#7C2D12',
      eye: '#FDBA74',
      accent: '#FB923C',
    },
    antennaStyle: 'dish',
    speedMultiplier: 1.12,
    jumpPower: 1.22,
    scale: 0.97,
    phrases: ['Next platform!', 'Hop hop!', 'Powered by Innovation!'],
  },
  {
    id: 'cyan',
    name: 'Cosmo',
    personality: 'Friendly explorer',
    role: 'explorer',
    colors: {
      highlight: '#A5F3FC',
      primary: '#06B6D4',
      shadow: '#0891B2',
      deep: '#164E63',
      eye: '#67E8F9',
      accent: '#22D3EE',
    },
    antennaStyle: 'loop',
    speedMultiplier: 1.15,
    jumpPower: 1.06,
    scale: 0.96,
    phrases: ['Nice to meet you!', 'Exploring Vashiv!', 'Innovation awaits!'],
  },
];

export const PLAYGROUND_STARS = [
  { id: 's1', x: 6, y: 18, size: 12, color: '#34D399', delay: '0s' },
  { id: 's2', x: 18, y: 10, size: 9, color: '#FDE047', delay: '0.7s' },
  { id: 's3', x: 34, y: 15, size: 11, color: '#60A5FA', delay: '1.2s' },
  { id: 's4', x: 52, y: 8, size: 10, color: '#F472B6', delay: '0.4s' },
  { id: 's5', x: 68, y: 16, size: 12, color: '#A78BFA', delay: '1.6s' },
  { id: 's6', x: 82, y: 10, size: 10, color: '#22D3EE', delay: '0.9s' },
  { id: 's7', x: 93, y: 22, size: 11, color: '#FB923C', delay: '1.9s' },
  { id: 's8', x: 26, y: 66, size: 8, color: '#FB7185', delay: '1.4s' },
  { id: 's9', x: 76, y: 68, size: 9, color: '#FDE047', delay: '0.2s' },
];
