import { 
  Monitor, 
  PanelTop,
  PartyPopper, 
  Type, 
  AlignLeft, 
  Hash, 
  User, 
  Mail, 
  Building2, 
  Globe, 
  Linkedin, 
  Circle, 
  CheckSquare, 
  ChevronDown,
  Image,
  LucideIcon
} from 'lucide-react';
import { FormElementType } from '@/hooks/useForms';

export interface ElementTypeConfig {
  type: FormElementType;
  label: string;
  icon: LucideIcon;
  category: 'layout' | 'questions';
  defaultTitle: string;
}

export const ELEMENT_TYPES: ElementTypeConfig[] = [
  // Layout
  { type: 'screen', label: 'Welcome Screen', icon: Monitor, category: 'layout', defaultTitle: 'Welcome' },
  { type: 'hang_screen', label: 'Hang Screen', icon: PanelTop, category: 'layout', defaultTitle: 'Section break' },
  { type: 'exit_screen', label: 'Exit Screen', icon: PartyPopper, category: 'layout', defaultTitle: 'Thank you!' },
  { type: 'logo_upload', label: 'Logo Upload', icon: Image, category: 'layout', defaultTitle: 'Upload your logos' },
  
  // Questions
  { type: 'short_text', label: 'Short Text', icon: Type, category: 'questions', defaultTitle: 'Short answer' },
  { type: 'long_text', label: 'Long Text', icon: AlignLeft, category: 'questions', defaultTitle: 'Long answer' },
  { type: 'number', label: 'Number', icon: Hash, category: 'questions', defaultTitle: 'Number' },
  { type: 'first_name', label: 'First Name', icon: User, category: 'questions', defaultTitle: 'What is your first name?' },
  { type: 'last_name', label: 'Last Name', icon: User, category: 'questions', defaultTitle: 'What is your last name?' },
  { type: 'email', label: 'Email', icon: Mail, category: 'questions', defaultTitle: 'What is your email?' },
  { type: 'business_name', label: 'Business Name', icon: Building2, category: 'questions', defaultTitle: 'What is your business name?' },
  { type: 'website', label: 'Website', icon: Globe, category: 'questions', defaultTitle: 'What is your website?' },
  { type: 'linkedin_profile', label: 'LinkedIn Profile', icon: Linkedin, category: 'questions', defaultTitle: 'What is your LinkedIn profile?' },
  { type: 'multiple_choice', label: 'Multiple Choice', icon: Circle, category: 'questions', defaultTitle: 'Choose one option' },
  { type: 'checkbox', label: 'Checkboxes', icon: CheckSquare, category: 'questions', defaultTitle: 'Select all that apply' },
  { type: 'dropdown', label: 'Dropdown', icon: ChevronDown, category: 'questions', defaultTitle: 'Select an option' },
];

export function getElementConfig(type: FormElementType): ElementTypeConfig | undefined {
  return ELEMENT_TYPES.find(config => config.type === type);
}
