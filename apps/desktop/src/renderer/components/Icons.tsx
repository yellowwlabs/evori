import React from 'react';
import {
  Archive,
  ArrowDownCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Code2,
  Coffee,
  Columns2,
  Cpu,
  Download,
  Dumbbell,
  EyeOff,
  FileText,
  Film,
  Folder,
  Gamepad2,
  Globe,
  GraduationCap,
  Heart,
  Home,
  Info,
  KeyRound,
  Laptop,
  Leaf,
  Lightbulb,
  Lock,
  Monitor,
  MoreHorizontal,
  Music,
  Palette,
  PanelLeft,
  PanelLeftClose,
  PictureInPicture2,
  Pin,
  Plane,
  Plus,
  Puzzle,
  RotateCw,
  Search as SearchIcon,
  Settings,
  Shield,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Square,
  Terminal,
  Umbrella,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import evoriLogoUrl from '../assets/evori-logo.png';

export const EvoriLogomark: React.FC<{ width?: number; className?: string }> = ({
  width = 48,
  className,
}) => (
  <img
    src={evoriLogoUrl}
    alt="Evori"
    width={width}
    height={width}
    className={className}
    draggable={false}
    style={{
      width,
      height: width,
      objectFit: 'contain',
      display: 'block',
    }}
  />
);

export const EvoriPlateIcon: React.FC<{ size?: number }> = ({ size = 72 }) => (
  <img
    src={evoriLogoUrl}
    alt="Evori"
    width={size}
    height={size}
    draggable={false}
    style={{
      width: size,
      height: size,
      objectFit: 'contain',
      display: 'block',
      filter: 'drop-shadow(0 8px 20px rgba(0, 0, 0, 0.16))',
    }}
  />
);

export const SpaceIconGlyph: React.FC<{ name: string; size?: number }> = ({
  name,
  size = 14,
}) => {
  const props = { size, strokeWidth: 1.75 };
  switch (name) {
    case 'briefcase':
      return <Briefcase {...props} />;
    case 'building':
      return <Building2 {...props} />;
    case 'monitor':
      return <Monitor {...props} />;
    case 'laptop':
      return <Laptop {...props} />;
    case 'code':
      return <Code2 {...props} />;
    case 'terminal':
      return <Terminal {...props} />;
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'brain':
      return <Cpu {...props} />;
    case 'lightbulb':
      return <Lightbulb {...props} />;
    case 'gamepad':
      return <Gamepad2 {...props} />;
    case 'umbrella':
      return <Umbrella {...props} />;
    case 'coffee':
      return <Coffee {...props} />;
    case 'music':
      return <Music {...props} />;
    case 'film':
      return <Film {...props} />;
    case 'palette':
      return <Palette {...props} />;
    case 'camera':
      return <Camera {...props} />;
    case 'home':
      return <Home {...props} />;
    case 'book':
      return <BookOpen {...props} />;
    case 'graduation':
      return <GraduationCap {...props} />;
    case 'cart':
      return <ShoppingCart {...props} />;
    case 'plane':
      return <Plane {...props} />;
    case 'dumbbell':
      return <Dumbbell {...props} />;
    case 'leaf':
      return <Leaf {...props} />;
    case 'heart':
      return <Heart {...props} />;
    default:
      return <Globe {...props} />;
  }
};

export const UIIcons = {
  ArrowLeft,
  ArrowRight,
  Reload: RotateCw,
  Close: X,
  Plus,
  Pin,
  Folder,
  Settings,
  Clock,
  Downloads: ArrowDownCircle,
  Download,
  BookOpen,
  Key: KeyRound,
  Archive,
  Sparkles,
  PanelLeft,
  PanelLeftClose,
  SlidersHorizontal,
  Search: SearchIcon,
  Shield,
  Lock,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Columns2,
  EyeOff,
  FileText,
  PiP: PictureInPicture2,
  Puzzle,
  More: MoreHorizontal,
  Globe,
  Info,
  Square,
};
