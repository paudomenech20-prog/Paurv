import {
  Atom, Baby, BookOpen, Brain, Briefcase, Calculator, Camera, ChartLine, Code, Dna, Dumbbell, Feather,
  FlaskConical, Gavel, Globe, GraduationCap, HeartPulse, Landmark, Languages, Leaf, Library, Lightbulb,
  Map, MessagesSquare, Microscope, Music, Palette, PenTool, Scale, Sigma, Stethoscope, Telescope, Users,
  type LucideIcon,
} from 'lucide-react';
import type { EventType, Priority } from '../types';

export const SUBJECT_ICONS: Record<string, LucideIcon> = {
  book: BookOpen,
  brain: Brain,
  users: Users,
  chat: MessagesSquare,
  heart: HeartPulse,
  baby: Baby,
  stethoscope: Stethoscope,
  dna: Dna,
  microscope: Microscope,
  flask: FlaskConical,
  atom: Atom,
  leaf: Leaf,
  calculator: Calculator,
  sigma: Sigma,
  chart: ChartLine,
  code: Code,
  languages: Languages,
  feather: Feather,
  pen: PenTool,
  library: Library,
  globe: Globe,
  map: Map,
  landmark: Landmark,
  scale: Scale,
  gavel: Gavel,
  briefcase: Briefcase,
  palette: Palette,
  music: Music,
  camera: Camera,
  telescope: Telescope,
  dumbbell: Dumbbell,
  lightbulb: Lightbulb,
  grad: GraduationCap,
};

export const iconFor = (key: string): LucideIcon => SUBJECT_ICONS[key] ?? BookOpen;

export const PRESET_COLORS: { name: string; hex: string }[] = [
  { name: 'Sàlvia', hex: '#9CC097' },
  { name: 'Rosa empolsat', hex: '#E7A9B4' },
  { name: 'Lila', hex: '#B9A3E3' },
  { name: 'Blau suau', hex: '#94BCE6' },
  { name: 'Mantega', hex: '#EDCF7E' },
  { name: 'Préssec', hex: '#F2B28C' },
  { name: 'Menta', hex: '#86CDBE' },
  { name: 'Malva', hex: '#D7A1D0' },
  { name: 'Terracota', hex: '#D99A84' },
  { name: 'Pissarra', hex: '#9FAFC4' },
];

export const PRIORITY_LABEL: Record<Priority, string> = { alta: 'Alta', mitjana: 'Mitjana', baixa: 'Baixa' };
export const PRIORITY_COLOR: Record<Priority, string> = { alta: '#E58C9A', mitjana: '#E9BE63', baixa: '#9CC097' };
export const PRIORITY_RANK: Record<Priority, number> = { alta: 0, mitjana: 1, baixa: 2 };

export const EVENT_LABEL: Record<EventType, string> = {
  examen: 'Examen',
  entrega: 'Entrega',
  limit: 'Data límit',
  estudi: 'Sessió d\u2019estudi',
};

export const DEFAULT_PHASES = ['Apunts fets', 'Llegit', 'Esquema fet', 'Entès', 'Memoritzat', 'Exercicis fets', 'Repassat'];

export const NEUTRAL_COLOR = '#B8AEC2';

export const SIZE_LABEL: Record<import('../types').TaskSize, string> = { petita: 'Petita', mitjana: 'Mitjana', gran: 'Gran' };
